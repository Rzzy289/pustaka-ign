import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Database,
  DownloadCloud,
  HardDrive,
  Landmark,
  RotateCw,
  Save,
  UsersRound,
  BookOpen,
  FileText,
} from 'lucide-react';
import { api } from '../api';
import {
  Badge,
  Btn,
  Field,
  LoadingBlock,
  PageHeader,
  SectionCard,
  useToast,
} from '../components/UI';
import { formatDateTime, formatNumber } from '../utils';

export default function SettingsPage() {
  const { push } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api('/settings');
      setData(result);
      setForm(result.settings);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !form) return <LoadingBlock label="Memuat pengaturan perpustakaan…" />;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await api('/settings', { method: 'PUT', body: form });
      push(result.message, 'success');
      load();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleBackup() {
    setBackingUp(true);
    try {
      const result = await api('/settings/backup', { method: 'POST' });
      push(result.message, 'success');
      load();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBackingUp(false);
    }
  }

  const counts = data.info?.counts || {};
  const dbSizeKb = Math.max(1, Math.round(Number(data.info?.db_size || 0) / 1024));

  return (
    <>
      <PageHeader
        eyebrow="Konfigurasi Sistem"
        title="Pengaturan Perpustakaan"
        description="Atur kebijakan sirkulasi, identitas sekolah, dan kelola cadangan basis data."
        actions={
          <Btn type="submit" form="settings-form" icon={Save} loading={saving}>
            Simpan Pengaturan
          </Btn>
        }
      />

      <form id="settings-form" onSubmit={handleSave} className="settings-grid">
        <div className="settings-main">
          <SectionCard title="Kebijakan Sirkulasi" subtitle="Berlaku untuk seluruh transaksi peminjaman">
            <div className="form-grid">
              <Field label="Durasi Pinjam Bawaan (hari)" htmlFor="loan-days" hint="Nilai awal yang disarankan; peminjam bebas memilih 1–90 hari saat meminjam.">
                <input
                  id="loan-days"
                  className="input"
                  type="number"
                  min="1"
                  max="90"
                  value={form.loan_days}
                  onChange={(event) => update('loan_days', event.target.value)}
                />
              </Field>
              <Field label="Kuota Pinjam per Anggota" htmlFor="max-loans" hint="Maksimal buku aktif yang boleh dipegang.">
                <input
                  id="max-loans"
                  className="input"
                  type="number"
                  min="1"
                  max="10"
                  value={form.max_loans}
                  onChange={(event) => update('max_loans', event.target.value)}
                />
              </Field>
              <Field label="Tarif Denda per Hari (Rp)" htmlFor="fine-per-day" hint="Dikenakan pada pengembalian yang melewati jatuh tempo.">
                <input
                  id="fine-per-day"
                  className="input"
                  type="number"
                  min="100"
                  max="100000"
                  step="100"
                  value={form.fine_per_day}
                  onChange={(event) => update('fine_per_day', event.target.value)}
                />
              </Field>
            </div>
            <div className="info-banner">
              <RotateCw size={17} />
              <div>
                <strong>Validasi sirkulasi</strong>
                <span>Anggota dengan buku terlambat atau denda belum lunas otomatis diblokir dari peminjaman baru.</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Identitas Sekolah" subtitle="Dipakai pada surat bebas pustaka dan halaman publik">
            <div className="form-grid">
              <Field label="Nama Sekolah" htmlFor="school-name" className="span-2">
                <div className="input-icon">
                  <Building2 size={17} />
                  <input
                    id="school-name"
                    className="input"
                    value={form.school_name}
                    onChange={(event) => update('school_name', event.target.value)}
                  />
                </div>
              </Field>
              <Field label="Alamat Sekolah" htmlFor="school-address" className="span-2">
                <input
                  id="school-address"
                  className="input"
                  value={form.school_address}
                  onChange={(event) => update('school_address', event.target.value)}
                />
              </Field>
              <Field label="Kota" htmlFor="school-city">
                <input
                  id="school-city"
                  className="input"
                  value={form.school_city}
                  onChange={(event) => update('school_city', event.target.value)}
                />
              </Field>
              <Field label="Telepon" htmlFor="school-phone">
                <input
                  id="school-phone"
                  className="input"
                  value={form.school_phone}
                  onChange={(event) => update('school_phone', event.target.value)}
                />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="Penandatangan Surat" subtitle="Nama dan NIP yang tercantum pada surat bebas pustaka">
            <div className="form-grid">
              <Field label="Nama Kepala Perpustakaan" htmlFor="librarian-name">
                <input
                  id="librarian-name"
                  className="input"
                  value={form.librarian_name}
                  onChange={(event) => update('librarian_name', event.target.value)}
                />
              </Field>
              <Field label="NIP Kepala Perpustakaan" htmlFor="librarian-nip">
                <input
                  id="librarian-nip"
                  className="input"
                  value={form.librarian_nip}
                  onChange={(event) => update('librarian_nip', event.target.value)}
                />
              </Field>
              <Field label="Nama Kepala Sekolah" htmlFor="headmaster-name">
                <input
                  id="headmaster-name"
                  className="input"
                  value={form.headmaster_name}
                  onChange={(event) => update('headmaster_name', event.target.value)}
                />
              </Field>
              <Field label="NIP Kepala Sekolah" htmlFor="headmaster-nip">
                <input
                  id="headmaster-nip"
                  className="input"
                  value={form.headmaster_nip}
                  onChange={(event) => update('headmaster_nip', event.target.value)}
                />
              </Field>
            </div>
          </SectionCard>
        </div>

        <div className="settings-side">
          <SectionCard title="Ringkasan Data" subtitle="Basis data SQLite">
            <div className="data-stats">
              <div><span className="data-stat-icon green"><UsersRound size={17} /></span><span>Pengguna</span><strong>{formatNumber(counts.users)}</strong></div>
              <div><span className="data-stat-icon blue"><BookOpen size={17} /></span><span>Buku</span><strong>{formatNumber(counts.books)}</strong></div>
              <div><span className="data-stat-icon amber"><FileText size={17} /></span><span>Laporan PKL</span><strong>{formatNumber(counts.reports)}</strong></div>
              <div><span className="data-stat-icon ink"><HardDrive size={17} /></span><span>Transaksi</span><strong>{formatNumber(counts.borrowings)}</strong></div>
            </div>
            <div className="db-path">
              <span>Ukuran database</span>
              <strong>{dbSizeKb} KB</strong>
            </div>
          </SectionCard>

          <SectionCard title="Cadangan Database" subtitle="Salin data secara aman">
            <p className="side-note">
              Sistem membuat cadangan otomatis setiap dini hari. Kamu juga dapat membuat cadangan manual kapan saja.
            </p>
            <Btn variant="secondary" className="btn-block" icon={DownloadCloud} onClick={handleBackup} loading={backingUp}>
              Buat Backup Sekarang
            </Btn>
            <div className="backup-list">
              {data.info?.backups?.length ? (
                data.info.backups.map((backup) => (
                  <div className="backup-row" key={backup.filename}>
                    <Database size={15} />
                    <div>
                      <strong>{backup.filename}</strong>
                      <span>{formatDateTime(backup.created_at)} · {Math.max(1, Math.round(backup.size / 1024))} KB</span>
                    </div>
                  </div>
                ))
              ) : (
                <span className="muted">Belum ada cadangan tersimpan.</span>
              )}
            </div>
          </SectionCard>

          <SectionCard title="Informasi Sistem" subtitle="Pustaka IGN v1.0">
            <div className="system-info">
              <div><Landmark size={16} /><span>Perpustakaan Sekolah</span></div>
              <div><Database size={16} /><span>SQLite (WAL mode)</span></div>
              <div><Badge tone="green" dot>Node.js aktif</Badge></div>
            </div>
          </SectionCard>
        </div>
      </form>
    </>
  );
}
