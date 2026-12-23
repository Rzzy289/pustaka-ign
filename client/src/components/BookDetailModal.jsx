import { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  CalendarClock,
  Clock3,
  ListOrdered,
  MapPin,
  Pencil,
  Trash2,
  UserRound,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import BookCover from './BookCover';
import {
  Badge,
  Btn,
  EmptyState,
  LoadingBlock,
  Modal,
  StatusBadge,
  useToast,
} from './UI';
import { classNames, formatDate, formatNumber } from '../utils';

const DURATION_PRESETS = [3, 5, 7, 14];

function addDaysPreview(days) {
  const count = Number.parseInt(days, 10);
  if (!Number.isFinite(count) || count < 1) return null;
  const date = new Date();
  date.setDate(date.getDate() + count);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return formatDate(`${y}-${m}-${d}`);
}

export default function BookDetailModal({ open, bookId, onClose, onChanged, onEdit, onDelete }) {
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [loanDays, setLoanDays] = useState('7');
  const [defaultLoanDays, setDefaultLoanDays] = useState(7);

  const load = useCallback(async () => {
    if (!bookId) return;
    setLoading(true);
    try {
      const result = await api(`/books/${bookId}`);
      setData(result);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [bookId, push]);

  useEffect(() => {
    if (!open || !bookId) {
      setData(null);
      return;
    }
    load();
    api('/settings/public')
      .then((res) => {
        const def = Number(res.config?.loan_days || 7);
        setDefaultLoanDays(def);
        setLoanDays(String(def));
      })
      .catch(() => {
        setLoanDays(String(defaultLoanDays));
      });
  }, [open, bookId, load]); // eslint-disable-line react-hooks/exhaustive-deps

  const parsedDays = Number(loanDays);
  const validDays = Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 90;

  async function handleBorrow() {
    if (!validDays) {
      push('Pilih lama peminjaman antara 1 hingga 90 hari.', 'error');
      return;
    }
    setBusy('borrow');
    try {
      const result = await api('/borrowings/booking', {
        method: 'POST',
        body: { book_id: bookId, loan_days: parsedDays },
      });
      push(result.message, 'success');
      await load();
      onChanged?.();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy('');
    }
  }

  async function handleJoinQueue() {
    if (!validDays) {
      push('Pilih lama peminjaman antara 1 hingga 90 hari.', 'error');
      return;
    }
    setBusy('queue');
    try {
      const result = await api('/queues', {
        method: 'POST',
        body: { book_id: bookId, loan_days: parsedDays },
      });
      push(result.message, 'success');
      await load();
      onChanged?.();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy('');
    }
  }

  async function handleLeaveQueue() {
    if (!data?.book?.my_queue_id) return;
    setBusy('leave');
    try {
      const result = await api(`/queues/${data.book.my_queue_id}`, { method: 'DELETE' });
      push(result.message, 'success');
      await load();
      onChanged?.();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy('');
    }
  }

  const book = data?.book;
  const isAdmin = user.role === 'admin';
  const available = Number(book?.available_stock || 0);

  let footer = null;
  if (book) {
    footer = (
      <div className="modal-actions-split">
        {isAdmin ? (
          <>
            <Btn variant="danger-ghost" icon={Trash2} onClick={() => onDelete?.(book)}>
              Hapus
            </Btn>
            <div className="modal-actions-right">
              <Btn variant="ghost" onClick={onClose}>Tutup</Btn>
              <Btn icon={Pencil} onClick={() => onEdit?.(book)}>Edit Buku</Btn>
            </div>
          </>
        ) : available > 0 ? (
          <>
            <span className="modal-foot-note">
              <BookMarked size={15} /> {available} dari {book.total_stock} eksemplar tersedia
            </span>
            <div className="modal-actions-right">
              <Btn variant="ghost" onClick={onClose}>Tutup</Btn>
              <Btn onClick={handleBorrow} loading={busy === 'borrow'} disabled={!validDays}>
                Ajukan Peminjaman
              </Btn>
            </div>
          </>
        ) : book.is_queued ? (
          <>
            <span className="modal-foot-note">
              <ListOrdered size={15} /> Posisi antrean #{data.my_queue_position}
            </span>
            <div className="modal-actions-right">
              <Btn variant="ghost" onClick={onClose}>Tutup</Btn>
              <Btn variant="secondary" onClick={handleLeaveQueue} loading={busy === 'leave'}>
                Batalkan Antrean
              </Btn>
            </div>
          </>
        ) : (
          <>
            <span className="modal-foot-note">Stok habis, masuk antrean untuk diprioritaskan.</span>
            <div className="modal-actions-right">
              <Btn variant="ghost" onClick={onClose}>Tutup</Btn>
              <Btn variant="amber" icon={ListOrdered} onClick={handleJoinQueue} loading={busy === 'queue'} disabled={!validDays}>
                Masuk Antrean
              </Btn>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Detail Koleksi"
      subtitle={book?.book_code || 'Memuat informasi buku…'}
      size="lg"
      footer={footer}
    >
      {loading || !book ? (
        <LoadingBlock label="Membuka detail buku…" />
      ) : (
        <div className="book-detail">
          <div className="book-detail-side">
            <BookCover book={book} className="cover-detail" />
            <div className="stock-panel">
              <div>
                <span>Stok tersedia</span>
                <strong>{available} <em>/ {book.total_stock}</em></strong>
              </div>
              <Badge tone={available > 0 ? 'green' : 'red'} dot>
                {available > 0 ? 'Tersedia' : 'Stok habis'}
              </Badge>
            </div>
            {book.queue_count > 0 ? (
              <div className="queue-note">
                <ListOrdered size={15} />
                {book.queue_count} orang dalam antrean
              </div>
            ) : null}
          </div>

          <div className="book-detail-main">
            <div className="book-detail-badges">
              <Badge tone="amber">{book.category}</Badge>
              <Badge tone="gray">{book.shelf_location || 'Tanpa rak'}</Badge>
            </div>
            <h2>{book.title}</h2>
            <p className="book-detail-author"><UserRound size={15} /> {book.author}</p>
            <p className="book-detail-desc">
              {book.description || 'Belum ada deskripsi untuk koleksi ini.'}
            </p>

            <div className="meta-grid">
              <div><span>ISBN</span><strong>{book.isbn || '—'}</strong></div>
              <div><span>Penerbit</span><strong>{book.publisher || '—'}</strong></div>
              <div><span>Tahun terbit</span><strong>{book.publish_year || '—'}</strong></div>
              <div><span>Lokasi rak</span><strong><MapPin size={13} /> {book.shelf_location || '—'}</strong></div>
              <div><span>Total eksemplar</span><strong>{formatNumber(book.total_stock)}</strong></div>
              <div><span>Sedang dipinjam</span><strong>{formatNumber(book.active_loans)}</strong></div>
            </div>

            {isAdmin ? (
              <div className="admin-queue-box">
                <div className="admin-queue-head">
                  <h4><ListOrdered size={16} /> Daftar Antrean</h4>
                  <Badge tone="amber">{book.queue_count} orang</Badge>
                </div>
                {data.queue.length ? (
                  <div className="admin-queue-list">
                    {data.queue.map((entry, index) => (
                      <div className="admin-queue-row" key={entry.id}>
                        <span className="queue-position">#{index + 1}</span>
                        <div>
                          <strong>{entry.full_name}</strong>
                          <span>{entry.identity_number} · {entry.class_major || '—'}</span>
                        </div>
                        <span className="queue-date">
                          <CalendarClock size={13} /> {formatDate(entry.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="Tidak ada antrean" description="Semua permintaan buku ini sudah terlayani." />
                )}
              </div>
            ) : null}

            {!isAdmin && (available > 0 || !book.is_queued) ? (
              <div className="loan-duration-box">
                <div className="loan-duration-head">
                  <div>
                    <strong><Clock3 size={15} /> Pilih Lama Peminjaman</strong>
                    <span>Tentukan sendiri berapa hari kamu ingin meminjam buku ini (1–90 hari).</span>
                  </div>
                  {validDays ? (
                    <Badge tone="green">{parsedDays} hari</Badge>
                  ) : (
                    <Badge tone="red">1–90 hari</Badge>
                  )}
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
                  <label className="duration-input-wrap" htmlFor="borrow-loan-days">
                    <span>Atau isi:</span>
                    <input
                      id="borrow-loan-days"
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
                  {!validDays
                    ? 'Masukkan angka bulat antara 1 sampai 90 hari.'
                    : available > 0
                      ? `Jika diambil hari ini, estimasi jatuh tempo: ${addDaysPreview(parsedDays)}.`
                      : `Durasi ${parsedDays} hari akan otomatis dipakai saat buku tersedia dari antrean.`}
                </p>
              </div>
            ) : null}

            {!isAdmin && book.is_queued ? (
              <div className="info-banner amber">
                <ListOrdered size={17} />
                <div>
                  <strong>Kamu berada di antrean posisi #{data.my_queue_position}</strong>
                  <span>Kami akan memprioritaskanmu ketika buku dikembalikan.</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
