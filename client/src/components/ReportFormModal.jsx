import { useEffect, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';

import { api } from '../api';
import { Btn, Field, Modal, useToast } from './UI';

const majors = ['RPL', 'TKJ', 'MM', 'AKL', 'OTKP', 'BDP'];

function emptyForm() {
  return {
    title: '',
    author_name: '',
    graduation_year: String(new Date().getFullYear()),
    major: 'RPL',
    company_name: '',
    company_field: '',
    supervisor_name: '',
    abstract: '',
  };
}

export default function ReportFormModal({ open, report, onClose, onSaved }) {
  const { push } = useToast();
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      report
        ? {
            title: report.title || '',
            author_name: report.author_name || '',
            graduation_year: String(report.graduation_year || new Date().getFullYear()),
            major: report.major || 'RPL',
            company_name: report.company_name || '',
            company_field: report.company_field || '',
            supervisor_name: report.supervisor_name || '',
            abstract: report.abstract || '',
          }
        : emptyForm(),
    );
    setFile(null);
    setError('');
  }, [open, report]);

  if (!open) return null;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (form.title.trim().length < 5) return setError('Judul laporan minimal 5 karakter.');
    if (!form.author_name.trim()) return setError('Nama penyusun wajib diisi.');
    if (!form.company_name.trim()) return setError('Nama perusahaan/instansi wajib diisi.');
    if (form.abstract.trim().length < 20) return setError('Abstrak minimal 20 karakter.');
    if (!report && !file) return setError('Berkas PDF laporan wajib diunggah.');

    setSaving(true);
    try {
      const body = new FormData();
      for (const [key, value] of Object.entries(form)) body.append(key, value ?? '');
      if (file) body.append('file', file);

      const result = await api(report ? `/reports/${report.id}` : '/reports', {
        method: report ? 'PUT' : 'POST',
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
      title={report ? 'Edit Laporan PKL' : 'Unggah Laporan PKL'}
      subtitle="Metadata akan memudahkan adik kelas menemukan referensi yang relevan."
      size="lg"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
          <Btn type="submit" form="report-form" loading={saving}>
            {report ? 'Simpan Perubahan' : 'Unggah Laporan'}
          </Btn>
        </>
      }
    >
      <form id="report-form" onSubmit={handleSubmit} className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}

        <div className="form-grid">
          <Field label="Judul Laporan" htmlFor="report-title" required className="span-2">
            <input
              id="report-title"
              className="input"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              placeholder="Contoh: Rancang Bangun Sistem Informasi Perpustakaan Berbasis Web"
            />
          </Field>

          <Field label="Nama Penyusun" htmlFor="report-author" required>
            <input
              id="report-author"
              className="input"
              value={form.author_name}
              onChange={(event) => update('author_name', event.target.value)}
              placeholder="Nama lengkap siswa"
            />
          </Field>
          <Field label="Tahun Angkatan" htmlFor="report-year" required>
            <input
              id="report-year"
              className="input"
              type="number"
              min="2000"
              max="2100"
              value={form.graduation_year}
              onChange={(event) => update('graduation_year', event.target.value)}
            />
          </Field>

          <Field label="Kompetensi Keahlian" htmlFor="report-major" required>
            <select
              id="report-major"
              className="input"
              value={form.major}
              onChange={(event) => update('major', event.target.value)}
            >
              {(majors.includes(form.major) ? majors : [...majors, form.major]).map((major) => (
                <option key={major} value={major}>{major}</option>
              ))}
            </select>
          </Field>
          <Field label="Bidang Perusahaan" htmlFor="report-field">
            <input
              id="report-field"
              className="input"
              value={form.company_field}
              onChange={(event) => update('company_field', event.target.value)}
              placeholder="Contoh: Teknologi Informasi"
            />
          </Field>

          <Field label="Nama Perusahaan / Instansi" htmlFor="report-company" required className="span-2">
            <input
              id="report-company"
              className="input"
              value={form.company_name}
              onChange={(event) => update('company_name', event.target.value)}
              placeholder="Contoh: PT Nusantara Digital"
            />
          </Field>

          <Field label="Pembimbing Lapangan" htmlFor="report-supervisor" className="span-2">
            <input
              id="report-supervisor"
              className="input"
              value={form.supervisor_name}
              onChange={(event) => update('supervisor_name', event.target.value)}
              placeholder="Nama pembimbing dari instansi"
            />
          </Field>

          <Field label="Abstrak" htmlFor="report-abstract" required className="span-2" hint="Minimal 20 karakter. Ringkas tujuan, metode, dan hasil PKL.">
            <textarea
              id="report-abstract"
              className="input textarea"
              rows="5"
              value={form.abstract}
              onChange={(event) => update('abstract', event.target.value)}
              placeholder="Tuliskan ringkasan laporan PKL…"
            />
          </Field>

          <Field
            label={report ? 'Ganti Berkas PDF' : 'Berkas PDF Laporan'}
            className="span-2"
            hint={report ? 'Biarkan kosong jika tidak ingin mengganti berkas.' : 'Format PDF, maksimal 15 MB.'}
          >
            <div className="file-drop">
              <span className="file-drop-icon"><FileUp size={22} /></span>
              <div className="file-drop-copy">
                <strong>{file ? file.name : report ? 'Berkas saat ini tetap dipakai' : 'Pilih berkas PDF'}</strong>
                <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'Klik tombol untuk memilih dari perangkat'}</span>
              </div>
              <label className="btn btn-secondary btn-sm file-btn">
                <FileUp size={15} />
                {file ? 'Ganti' : 'Pilih File'}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                  hidden
                />
              </label>
              {file ? (
                <button type="button" className="icon-btn" onClick={() => setFile(null)} aria-label="Hapus file">
                  <Trash2 size={15} />
                </button>
              ) : null}
            </div>
          </Field>
        </div>
      </form>
    </Modal>
  );
}
