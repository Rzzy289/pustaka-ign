import { useEffect, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api } from '../api';
import BookCover from './BookCover';
import { Btn, Field, Modal, useToast } from './UI';

const categories = ['Buku Pelajaran', 'Kejuruan IT', 'Fiksi', 'Referensi', 'Umum'];

function emptyForm() {
  return {
    book_code: '',
    isbn: '',
    title: '',
    author: '',
    publisher: '',
    publish_year: '',
    category: 'Kejuruan IT',
    shelf_location: '',
    total_stock: '1',
    description: '',
  };
}

export default function BookFormModal({ open, book, onClose, onSaved }) {
  const { push } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [coverFile, setCoverFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      book
        ? {
            book_code: book.book_code || '',
            isbn: book.isbn || '',
            title: book.title || '',
            author: book.author || '',
            publisher: book.publisher || '',
            publish_year: book.publish_year || '',
            category: book.category || 'Kejuruan IT',
            shelf_location: book.shelf_location || '',
            total_stock: String(book.total_stock ?? 1),
            description: book.description || '',
          }
        : emptyForm(),
    );
    setCoverFile(null);
    setPreview('');
    setError('');
  }, [open, book]);

  useEffect(() => {
    if (!coverFile) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(coverFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  if (!open) return null;

  const categoryOptions = categories.includes(form.category)
    ? categories
    : [...categories, form.category].filter(Boolean);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!form.book_code.trim() || !form.title.trim() || !form.author.trim()) {
      setError('Kode buku, judul, dan penulis wajib diisi.');
      return;
    }
    if (Number(form.total_stock) < 0) {
      setError('Stok total tidak valid.');
      return;
    }

    setSaving(true);
    try {
      const body = new FormData();
      for (const [key, value] of Object.entries(form)) {
        body.append(key, value ?? '');
      }
      if (coverFile) body.append('cover', coverFile);

      const result = await api(book ? `/books/${book.id}` : '/books', {
        method: book ? 'PUT' : 'POST',
        body,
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
      title={book ? 'Edit Data Buku' : 'Tambah Buku Baru'}
      subtitle={book ? `Memperbarui ${book.book_code}` : 'Lengkapi metadata koleksi perpustakaan'}
      size="lg"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>
            Batal
          </Btn>
          <Btn type="submit" form="book-form" loading={saving}>
            {book ? 'Simpan Perubahan' : 'Tambahkan Buku'}
          </Btn>
        </>
      }
    >
      <form id="book-form" onSubmit={handleSubmit} className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}

        <div className="form-grid">
          <Field label="Kode Buku" htmlFor="book-code" required>
            <input
              id="book-code"
              className="input"
              value={form.book_code}
              onChange={(event) => update('book_code', event.target.value.toUpperCase())}
              placeholder="BK-018"
            />
          </Field>
          <Field label="ISBN" htmlFor="book-isbn">
            <input
              id="book-isbn"
              className="input"
              value={form.isbn}
              onChange={(event) => update('isbn', event.target.value)}
              placeholder="978-602-…"
            />
          </Field>

          <Field label="Judul Buku" htmlFor="book-title" required className="span-2">
            <input
              id="book-title"
              className="input"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              placeholder="Judul lengkap koleksi"
            />
          </Field>

          <Field label="Penulis" htmlFor="book-author" required>
            <input
              id="book-author"
              className="input"
              value={form.author}
              onChange={(event) => update('author', event.target.value)}
              placeholder="Nama penulis"
            />
          </Field>
          <Field label="Penerbit" htmlFor="book-publisher">
            <input
              id="book-publisher"
              className="input"
              value={form.publisher}
              onChange={(event) => update('publisher', event.target.value)}
              placeholder="Nama penerbit"
            />
          </Field>

          <Field label="Tahun Terbit" htmlFor="book-year">
            <input
              id="book-year"
              className="input"
              type="number"
              min="1900"
              max="2100"
              value={form.publish_year}
              onChange={(event) => update('publish_year', event.target.value)}
              placeholder="2024"
            />
          </Field>
          <Field label="Kategori" htmlFor="book-category" required>
            <select
              id="book-category"
              className="input"
              value={form.category}
              onChange={(event) => update('category', event.target.value)}
            >
              {categoryOptions.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </Field>

          <Field label="Lokasi Rak" htmlFor="book-shelf">
            <input
              id="book-shelf"
              className="input"
              value={form.shelf_location}
              onChange={(event) => update('shelf_location', event.target.value)}
              placeholder="R-01"
            />
          </Field>
          <Field
            label="Stok Total"
            htmlFor="book-stock"
            required
            hint={
              book
                ? `Saat ini ${book.available_stock} tersedia dari ${book.total_stock} eksemplar.`
                : 'Stok tersedia akan mengikuti stok total.'
            }
          >
            <input
              id="book-stock"
              className="input"
              type="number"
              min="0"
              max="9999"
              value={form.total_stock}
              onChange={(event) => update('total_stock', event.target.value)}
            />
          </Field>

          <Field label="Deskripsi / Sinopsis" htmlFor="book-description" className="span-2">
            <textarea
              id="book-description"
              className="input textarea"
              rows="4"
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
              placeholder="Ringkasan singkat isi buku…"
            />
          </Field>

          <Field label="Gambar Sampul" className="span-2" hint="Format JPG, PNG, atau WEBP. Maksimal 2 MB.">
            <div className="cover-uploader">
              <div className="cover-preview">
                {preview ? (
                  <img src={preview} alt="Pratinjau sampul" />
                ) : book ? (
                  <BookCover book={book} className="cover-upload-preview" />
                ) : (
                  <div className="cover-placeholder">
                    <ImagePlus size={26} />
                    <span>Belum ada sampul</span>
                  </div>
                )}
              </div>
              <div className="cover-upload-actions">
                <label className="btn btn-secondary btn-sm file-btn">
                  <ImagePlus size={15} />
                  {coverFile || book?.cover_path ? 'Ganti Sampul' : 'Pilih Sampul'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => setCoverFile(event.target.files?.[0] || null)}
                    hidden
                  />
                </label>
                {coverFile ? (
                  <Btn variant="ghost" size="sm" icon={Trash2} onClick={() => setCoverFile(null)}>
                    Hapus pilihan
                  </Btn>
                ) : null}
                {coverFile ? <span className="file-name">{coverFile.name}</span> : null}
              </div>
            </div>
          </Field>
        </div>
      </form>
    </Modal>
  );
}
