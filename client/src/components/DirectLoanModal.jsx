import { useEffect, useState } from 'react';
import { BookOpen, Check, IdCard, Search, Wallet, X } from 'lucide-react';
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
import { classNames, formatRupiah, roleShort, useDebounce } from '../utils';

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

  async function handleSubmit() {
    if (!selectedUser || !selectedBook) return;
    setSaving(true);
    setError('');
    try {
      const result = await api('/borrowings', {
        method: 'POST',
        body: { user_id: selectedUser.id, book_id: selectedBook.id },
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
            Jatuh tempo dihitung otomatis sesuai pengaturan perpustakaan.
          </span>
          <div className="modal-actions-right">
            <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
            <Btn
              onClick={handleSubmit}
              loading={saving}
              disabled={!selectedUser || !selectedBook}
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
