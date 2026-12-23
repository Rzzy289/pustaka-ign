import { useEffect, useState } from 'react';
import { BookOpen, Check, Clock3, IdCard, Search, Wallet, X } from 'lucide-react';
import { api } from '../api';
import {
  Avatar,
  Badge,
  Btn,
  Field,
  LoadingBlock,
  Modal,
  useToast,
} from './UI';
import { classNames, formatDate, formatRupiah, roleShort, useDebounce } from '../utils';

const DURATION_PRESETS = [3, 5, 7, 14];

function dueDatePreview(days) {
  const count = Number.parseInt(days, 10);
  if (!Number.isFinite(count) || count < 1) return null;
  const date = new Date();
  date.setDate(date.getDate() + count);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return formatDate(`${y}-${m}-${d}`);
}

export default function DirectLoanModal({ open, onClose, onSaved }) {
  const { push } = useToast();
  const [userQuery, setUserQuery] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const debouncedUser = useDebounce(userQuery);
  const debouncedBook = useDebounce(bookQuery);
  const [users, setUsers] = useState([]);
  const [books, setBooks] = useState([]);
  const [userLoading, setUserLoading] = useState(false);
  const [bookLoading, setBookLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const [loanDays, setLoanDays] = useState('7');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedUser(null);
    setSelectedBook(null);
    setUserQuery('');
    setBookQuery('');
    setError('');
    setSaving(false);
    api('/settings/public')
      .then((res) => setLoanDays(String(Number(res.config?.loan_days || 7))))
      .catch(() => setLoanDays('7'));
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setUserLoading(true);
    api(`/users?search=${encodeURIComponent(debouncedUser)}&status=active`)
      .then((data) => {
        if (active) setUsers(data.users.slice(0, 12));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setUserLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, debouncedUser]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setBookLoading(true);
    api(`/books?search=${encodeURIComponent(debouncedBook)}`)
      .then((data) => {
        if (active) setBooks(data.books.slice(0, 12));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setBookLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, debouncedBook]);

  const parsedDays = Number(loanDays);
  const validDays = Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90;

  async function handleSubmit() {
    if (!selectedUser || !selectedBook) return;
    if (!validDays) {
      setError('Lama peminjaman harus antara 1 dan 90 hari.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await api('/borrowings', {
        method: 'POST',
        body: { user_id: selectedUser.id, book_id: selectedBook.id, loan_days: parsedDays },
      });
      push(result.message, 'success');
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Peminjaman Langsung"
      subtitle="Pilih anggota lalu buku yang diserahkan di meja perpustakaan."
      size="lg"
      footer={
        <>
          <span className="modal-foot-note">
            Lama pinjam diisi sesuai permintaan peminjam (1–90 hari); jatuh tempo dihitung otomatis.
          </span>
          <div className="modal-actions-right">
            <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
            <Btn
              onClick={handleSubmit}
              loading={saving}
              disabled={!selectedUser || !selectedBook || !validDays}
            >
              Proses Peminjaman
            </Btn>
          </div>
        </>
      }
    >
      <div className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}

        <div className="loan-picker">
          <Field label="1. Pilih Anggota" required>
            <div className="picker-search">
              <Search size={16} />
              <input
                className="input"
                value={userQuery}
                onChange={(event) => setUserQuery(event.target.value)}
                placeholder="Cari nama, NIS, atau NIP…"
              />
            </div>
          </Field>

          {selectedUser ? (
            <div className="picked-card">
              <Avatar name={selectedUser.full_name} />
              <div>
                <strong>{selectedUser.full_name}</strong>
                <span>{selectedUser.identity_number} · {selectedUser.class_major || roleShort(selectedUser.role)}</span>
              </div>
              <div className="picked-meta">
                <Badge tone={selectedUser.unpaid_fine > 0 ? 'red' : selectedUser.active_loans >= 2 ? 'amber' : 'green'}>
                  {selectedUser.active_loans} pinjaman aktif
                </Badge>
                {selectedUser.unpaid_fine > 0 ? (
                  <span className="picked-fine"><Wallet size={13} /> {formatRupiah(selectedUser.unpaid_fine)}</span>
                ) : null}
              </div>
              <button type="button" className="icon-btn" onClick={() => setSelectedUser(null)} aria-label="Ganti anggota">
                <X size={15} />
              </button>
            </div>
          ) : (
            <div className="picker-results">
              {userLoading ? (
                <LoadingBlock label="Mencari anggota…" compact />
              ) : users.length ? (
                users.map((member) => (
                  <button
                    type="button"
                    key={member.id}
                    className={classNames('picker-row', member.unpaid_fine > 0 && 'is-warning')}
                    onClick={() => setSelectedUser(member)}
                  >
                    <Avatar name={member.full_name} size="sm" />
                    <div className="row-main">
                      <strong>{member.full_name}</strong>
                      <span>{member.identity_number} · {member.class_major || roleShort(member.role)}</span>
                    </div>
                    <div className="picker-row-end">
                      <Badge tone="gray">{roleShort(member.role)}</Badge>
                      <span>{member.active_loans} aktif</span>
                      {member.unpaid_fine > 0 ? <Badge tone="red">Denda</Badge> : null}
                    </div>
                  </button>
                ))
              ) : (
                <span className="picker-empty">Anggota tidak ditemukan.</span>
              )}
            </div>
          )}
        </div>

        <div className="loan-picker">
          <Field label="2. Pilih Buku" required>
            <div className="picker-search">
              <Search size={16} />
              <input
                className="input"
                value={bookQuery}
                onChange={(event) => setBookQuery(event.target.value)}
                placeholder="Cari judul, kode buku, atau penulis…"
              />
            </div>
          </Field>

          {selectedBook ? (
            <div className="picked-card">
              <span className="picked-book-icon"><BookOpen size={19} /></span>
              <div>
                <strong>{selectedBook.title}</strong>
                <span>{selectedBook.book_code} · {selectedBook.author}</span>
              </div>
              <div className="picked-meta">
                <Badge tone={selectedBook.available_stock > 0 ? 'green' : 'red'}>
                  {selectedBook.available_stock} tersedia
                </Badge>
              </div>
              <button type="button" className="icon-btn" onClick={() => setSelectedBook(null)} aria-label="Ganti buku">
                <X size={15} />
              </button>
            </div>
          ) : (
            <div className="picker-results">
              {bookLoading ? (
                <LoadingBlock label="Mencari buku…" compact />
              ) : books.length ? (
                books.map((book) => (
                  <button
                    type="button"
                    key={book.id}
                    className={classNames('picker-row', Number(book.available_stock) <= 0 && 'is-disabled')}
                    onClick={() => Number(book.available_stock) > 0 && setSelectedBook(book)}
                    disabled={Number(book.available_stock) <= 0}
                  >
                    <span className="picked-book-icon"><BookOpen size={18} /></span>
                    <div className="row-main">
                      <strong>{book.title}</strong>
                      <span>{book.book_code} · {book.author}</span>
                    </div>
                    <div className="picker-row-end">
                      <Badge tone={book.available_stock > 0 ? 'green' : 'red'}>
                        {book.available_stock}/{book.total_stock}
                      </Badge>
                      {book.available_stock > 0 ? <Check size={15} className="pick-check" /> : null}
                    </div>
                  </button>
                ))
              ) : (
                <span className="picker-empty">Buku tidak ditemukan.</span>
              )}
            </div>
          )}
        </div>

        <div className="loan-duration-box">
          <div className="loan-duration-head">
            <div>
              <strong><Clock3 size={15} /> 3. Lama Pinjam Pilihan Peminjam</strong>
              <span>Catat jumlah hari sesuai permintaan peminjam (1–90 hari).</span>
            </div>
            {validDays ? <Badge tone="green">{parsedDays} hari</Badge> : <Badge tone="red">1–90 hari</Badge>}
          </div>
          <div className="loan-duration-controls">
            <div className="duration-presets">
              {DURATION_PRESETS.map((days) => (
                <button
                  key={days}
                  type="button"
                  className={classNames('duration-chip', parsedDays === days && 'active')}
                  onClick={() => setLoanDays(String(days))}
                >
                  {days} hari
                </button>
              ))}
            </div>
            <label className="duration-input-wrap" htmlFor="direct-loan-days">
              <span>Lainnya:</span>
              <input
                id="direct-loan-days"
                type="number"
                min="1"
                max="90"
                step="1"
                className="input duration-input"
                value={loanDays}
                onChange={(event) => setLoanDays(event.target.value)}
              />
              <span>hari</span>
            </label>
          </div>
          <p className={classNames('duration-preview', !validDays && 'text-red')}>
            {validDays
              ? `Jatuh tempo: ${dueDatePreview(parsedDays)}.`
              : 'Masukkan angka bulat antara 1 sampai 90 hari.'}
          </p>
        </div>

        <div className="info-banner">
          <IdCard size={17} />
          <div>
            <strong>Validasi otomatis</strong>
            <span>Kuota pinjam, stok, keterlambatan, dan tunggakan denda diperiksa saat proses disimpan.</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
