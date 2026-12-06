import { useCallback, useEffect, useState } from 'react';
import { BookOpen, LibraryBig, Pencil, Plus, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import BookCover from '../components/BookCover';
import BookDetailModal from '../components/BookDetailModal';
import BookFormModal from '../components/BookFormModal';
import {
  Badge,
  Btn,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SearchField,
  useToast,
} from '../components/UI';
import { classNames, formatNumber, useDebounce } from '../utils';

function CatalogSkeleton() {
  return (
    <div className="book-grid">
      {Array.from({ length: 8 }).map((_, index) => (
        <div className="book-skeleton" key={index}>
          <div className="skeleton-cover shimmer" />
          <div className="skeleton-line shimmer" />
          <div className="skeleton-line short shimmer" />
          <div className="skeleton-line tiny shimmer" />
        </div>
      ))}
    </div>
  );
}

export default function Catalog() {
  const { user } = useAuth();
  const { push } = useToast();
  const isAdmin = user.role === 'admin';

  const [books, setBooks] = useState([]);
  const [meta, setMeta] = useState({ categories: [], stats: {} });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');

  const [detailId, setDetailId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const result = await api('/books/meta');
      setMeta(result);
    } catch {
      // metadata is non-critical
    }
  }, []);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category) params.set('category', category);
      if (availability) params.set('availability', availability);
      const result = await api(`/books?${params.toString()}`);
      setBooks(result.books);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, availability, push]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const hasFilters = Boolean(search || category || availability);

  function clearFilters() {
    setSearch('');
    setCategory('');
    setAvailability('');
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await api(`/books/${deleteTarget.id}`, { method: 'DELETE' });
      push(result.message, 'success');
      if (detailId === deleteTarget.id) setDetailId(null);
      setDeleteTarget(null);
      await Promise.all([loadBooks(), loadMeta()]);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function refreshAfterChange() {
    loadBooks();
    loadMeta();
  }

  function openAdd() {
    setEditingBook(null);
    setFormOpen(true);
  }

  function openEdit(book) {
    setEditingBook(book);
    setDetailId(null);
    setFormOpen(true);
  }

  return (
    <>
      <PageHeader
        eyebrow="Inventaris Perpustakaan"
        title="Katalog Buku"
        description={
          meta.stats?.titles
            ? `${formatNumber(meta.stats.titles)} judul · ${formatNumber(meta.stats.total_stock)} eksemplar dalam koleksi sekolah.`
            : 'Telusuri koleksi buku perpustakaan sekolah.'
        }
        actions={
          isAdmin ? (
            <Btn icon={Plus} onClick={openAdd}>
              Tambah Buku
            </Btn>
          ) : (
            <Badge tone="green" dot>{formatNumber(meta.stats?.available_stock || 0)} eksemplar tersedia</Badge>
          )
        }
      />

      <div className="catalog-toolbar">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Cari judul, penulis, ISBN, atau kode buku…"
          className="catalog-search"
        />
        <div className="toolbar-select">
          <SlidersHorizontal size={16} />
          <select value={availability} onChange={(event) => setAvailability(event.target.value)}>
            <option value="">Semua ketersediaan</option>
            <option value="available">Tersedia</option>
            <option value="empty">Stok habis</option>
          </select>
        </div>
        {hasFilters ? (
          <Btn variant="ghost" size="sm" icon={X} onClick={clearFilters}>
            Reset
          </Btn>
        ) : null}
      </div>

      <div className="category-chips">
        <button
          type="button"
          className={classNames('chip', !category && 'active')}
          onClick={() => setCategory('')}
        >
          Semua Koleksi
          <span>{meta.stats?.titles || 0}</span>
        </button>
        {meta.categories.map((item) => (
          <button
            type="button"
            key={item.name}
            className={classNames('chip', category === item.name && 'active')}
            onClick={() => setCategory(category === item.name ? '' : item.name)}
          >
            {item.name}
            <span>{item.titles}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <CatalogSkeleton />
      ) : books.length ? (
        <>
          <div className="result-line">
            <span>Menampilkan <strong>{books.length}</strong> judul buku</span>
            {debouncedSearch ? <span>Hasil pencarian “{debouncedSearch}”</span> : null}
          </div>
          <div className="book-grid">
            {books.map((book) => {
              const available = Number(book.available_stock) > 0;
              return (
                <article className="book-card" key={book.id}>
                  <button
                    type="button"
                    className="book-card-cover"
                    onClick={() => setDetailId(book.id)}
                    aria-label={`Lihat detail ${book.title}`}
                  >
                    <BookCover book={book} />
                    <span className={classNames('stock-ribbon', available ? 'ok' : 'empty')}>
                      {available ? `${book.available_stock} tersedia` : 'Stok habis'}
                    </span>
                    {book.queue_count > 0 ? (
                      <span className="queue-ribbon">{book.queue_count} antre</span>
                    ) : null}
                  </button>
                  <div className="book-card-body">
                    <div className="book-card-tags">
                      <Badge tone="amber">{book.category}</Badge>
                      <span>{book.shelf_location || 'Tanpa rak'}</span>
                    </div>
                    <h3>
                      <button type="button" onClick={() => setDetailId(book.id)}>
                        {book.title}
                      </button>
                    </h3>
                    <p className="book-card-author">{book.author}</p>
                    <div className="book-card-foot">
                      <span className="stock-copy">
                        <BookOpen size={14} />
                        {book.available_stock}/{book.total_stock} eksemplar
                      </span>
                      <div className="book-card-actions">
                        {isAdmin ? (
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit buku"
                            onClick={() => openEdit(book)}
                          >
                            <Pencil size={15} />
                          </button>
                        ) : null}
                        <Btn variant="secondary" size="sm" onClick={() => setDetailId(book.id)}>
                          Detail
                        </Btn>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <EmptyState
          icon={LibraryBig}
          title="Buku tidak ditemukan"
          description={
            hasFilters
              ? 'Coba ubah kata kunci, kategori, atau filter ketersediaan.'
              : 'Koleksi perpustakaan belum tersedia.'
          }
          action={
            hasFilters ? (
              <Btn variant="secondary" onClick={clearFilters}>Hapus Filter</Btn>
            ) : isAdmin ? (
              <Btn icon={Plus} onClick={openAdd}>Tambah Buku Pertama</Btn>
            ) : null
          }
        />
      )}

      <BookDetailModal
        open={Boolean(detailId)}
        bookId={detailId}
        onClose={() => setDetailId(null)}
        onChanged={refreshAfterChange}
        onEdit={openEdit}
        onDelete={(book) => {
          setDetailId(null);
          setDeleteTarget(book);
        }}
      />

      <BookFormModal
        open={formOpen}
        book={editingBook}
        onClose={() => setFormOpen(false)}
        onSaved={refreshAfterChange}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        danger
        title="Hapus buku dari katalog?"
        message={
          deleteTarget
            ? `“${deleteTarget.title}” akan dihapus permanen. Buku yang sudah memiliki riwayat peminjaman tidak dapat dihapus.`
            : ''
        }
        confirmLabel="Hapus Buku"
      />
    </>
  );
}
