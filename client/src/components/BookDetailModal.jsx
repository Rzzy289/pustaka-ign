import { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  CalendarClock,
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
import { formatDate, formatNumber } from '../utils';

export default function BookDetailModal({ open, bookId, onClose, onChanged, onEdit, onDelete }) {
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');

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
  }, [open, bookId, load]);

  async function handleBorrow() {
    setBusy('borrow');
    try {
      const result = await api('/borrowings/booking', {
        method: 'POST',
        body: { book_id: bookId },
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
    setBusy('queue');
    try {
      const result = await api('/queues', {
        method: 'POST',
        body: { book_id: bookId },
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
              <Btn onClick={handleBorrow} loading={busy === 'borrow'}>Ajukan Peminjaman</Btn>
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
              <Btn variant="amber" icon={ListOrdered} onClick={handleJoinQueue} loading={busy === 'queue'}>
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
