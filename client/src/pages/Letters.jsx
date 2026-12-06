import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Copy,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import {
  Avatar,
  Badge,
  Btn,
  EmptyState,
  Field,
  LoadingBlock,
  Modal,
  PageHeader,
  SectionCard,
  useToast,
} from '../components/UI';
import { formatDate, formatDateTime, roleShort } from '../utils';

const purposes = [
  'Pengambilan ijazah',
  'Pengambilan rapor',
  'Kelulusan sekolah',
  'Pindah sekolah',
  'Keperluan administrasi',
];

function IssueModal({ open, onClose, onIssued }) {
  const { push } = useToast();
  const [purpose, setPurpose] = useState(purposes[0]);
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setPurpose(purposes[0]);
    setCustom('');
    setError('');
    setResult(null);
  }, [open]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    const finalPurpose = purpose === 'Lainnya' ? custom.trim() : purpose;
    if (!finalPurpose) return setError('Tuliskan keperluan surat.');
    setSaving(true);
    setError('');
    try {
      const data = await api('/letters', { method: 'POST', body: { purpose: finalPurpose } });
      setResult(data);
      push(data.message, 'success');
      onIssued?.();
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
      title={result ? 'Surat Berhasil Diterbitkan' : 'Ajukan Surat Bebas Pustaka'}
      subtitle={result ? 'Simpan nomor surat dan kode verifikasi berikut.' : 'Pastikan tidak ada pinjaman aktif atau denda tertunggak.'}
      size="md"
      footer={
        result ? (
          <>
            <Btn variant="ghost" onClick={onClose}>Tutup</Btn>
            <Link to={`/surat/${result.id}/cetak`} className="btn btn-primary btn-md" onClick={onClose}>
              <Printer size={16} /> Buka & Cetak Surat
            </Link>
          </>
        ) : (
          <>
            <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
            <Btn type="submit" form="letter-form" loading={saving} icon={BadgeCheck}>Terbitkan Surat</Btn>
          </>
        )
      }
    >
      {result ? (
        <div className="letter-result">
          <span className="letter-result-icon"><CheckCircle2 size={30} /></span>
          <div className="letter-result-lines">
            <div>
              <span>Nomor surat</span>
              <strong>{result.letter_number}</strong>
            </div>
            <div>
              <span>Kode verifikasi</span>
              <strong className="mono">{result.verification_code}</strong>
            </div>
          </div>
          <p>Kode ini dapat digunakan pihak lain untuk memverifikasi keaslian surat melalui halaman verifikasi publik.</p>
        </div>
      ) : (
        <form id="letter-form" onSubmit={handleSubmit} className="form-stack">
          {error ? <div className="form-alert">{error}</div> : null}
          <Field label="Keperluan Surat" htmlFor="letter-purpose" required>
            <select id="letter-purpose" className="input" value={purpose} onChange={(event) => setPurpose(event.target.value)}>
              {purposes.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
              <option value="Lainnya">Lainnya…</option>
            </select>
          </Field>
          {purpose === 'Lainnya' ? (
            <Field label="Tulis Keperluan" htmlFor="letter-custom" required>
              <input
                id="letter-custom"
                className="input"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
                placeholder="Contoh: Pendaftaran perguruan tinggi"
              />
            </Field>
          ) : null}
          <div className="info-banner">
            <ShieldCheck size={17} />
            <div>
              <strong>Dokumen sah & terverifikasi</strong>
              <span>Surat dilengkapi kode unik yang dapat dicek keasliannya secara online.</span>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

function UserLetters() {
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [issueOpen, setIssueOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api('/letters/eligibility'));
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [push]);

  const refresh = useCallback(async () => {
    try {
      setData(await api('/letters/eligibility'));
    } catch (error) {
      push(error.message, 'error');
    }
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingBlock label="Memeriksa status bebas pustaka…" />;
  if (!data) return <EmptyState title="Data tidak tersedia" description="Muat ulang halaman untuk mencoba lagi." />;

  return (
    <>
      <PageHeader
        eyebrow="Layanan Administrasi"
        title="Surat Bebas Pustaka"
        description="Ajukan surat keterangan bebas pustaka untuk keperluan ijazah atau administrasi sekolah."
        actions={
          data.canIssue ? (
            <Btn icon={BadgeCheck} onClick={() => setIssueOpen(true)}>Ajukan Surat</Btn>
          ) : null
        }
      />

      <div className={data.canIssue ? 'letter-status ok' : 'letter-status blocked'}>
        <span className="letter-status-icon">
          {data.canIssue ? <CheckCircle2 size={30} /> : <AlertTriangle size={30} />}
        </span>
        <div className="letter-status-copy">
          <span className="eyebrow">{data.canIssue ? 'Status: Bebas Pustaka' : 'Status: Belum Bebas Pustaka'}</span>
          <h2>{data.canIssue ? 'Kamu berhak mendapatkan surat' : 'Selesaikan kewajiban terlebih dahulu'}</h2>
          <p>
            {data.canIssue
              ? 'Tidak ada pinjaman aktif, keterlambatan, atau denda yang tercatat. Surat dapat langsung diterbitkan.'
              : data.reasons.join(' ')}
          </p>
        </div>
        <div className="letter-status-stats">
          <div><span>Pinjaman aktif</span><strong>{data.eligibility.activeLoans}</strong></div>
          <div><span>Terlambat</span><strong>{data.eligibility.overdue}</strong></div>
          <div><span>Denda</span><strong>Rp{Number(data.eligibility.unpaidFine).toLocaleString('id-ID')}</strong></div>
        </div>
      </div>

      <div className="identity-strip">
        <Avatar name={data.user.full_name} />
        <div>
          <strong>{data.user.full_name}</strong>
          <span>{data.user.identity_number} · {data.user.class_major || roleShort(data.user.role)}</span>
        </div>
        <Badge tone="gray">{roleShort(data.user.role)}</Badge>
      </div>

      <SectionCard title="Riwayat Surat" subtitle="Surat yang pernah diterbitkan untuk akunmu">
        {data.letters.length ? (
          <div className="letter-list">
            {data.letters.map((letter) => (
              <div className="letter-row" key={letter.id}>
                <span className="letter-row-icon"><FileText size={19} /></span>
                <div className="row-main">
                  <strong>{letter.letter_number}</strong>
                  <span>{letter.purpose} · {formatDate(letter.issued_at)}</span>
                </div>
                <div className="letter-row-code">
                  <span>Kode verifikasi</span>
                  <strong className="mono">{letter.verification_code}</strong>
                </div>
                <Link to={`/surat/${letter.id}/cetak`} className="btn btn-secondary btn-sm">
                  <Printer size={14} /> Cetak
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="Belum ada surat"
            description={data.canIssue ? 'Ajukan surat bebas pustaka menggunakan tombol di atas.' : 'Selesaikan kewajiban perpustakaan untuk dapat mengajukan surat.'}
          />
        )}
      </SectionCard>

      <SectionCard title="Cara Kerja" subtitle="Alur penerbitan surat bebas pustaka">
        <ol className="steps-list">
          <li>
            <span>1</span>
            <div><strong>Sistem memeriksa kewajiban</strong><p>Pinjaman aktif, keterlambatan, dan denda diperiksa otomatis.</p></div>
          </li>
          <li>
            <span>2</span>
            <div><strong>Surat diterbitkan</strong><p>Nomor surat dan kode verifikasi unik dibuat oleh sistem.</p></div>
          </li>
          <li>
            <span>3</span>
            <div><strong>Cetak & serahkan</strong><p>Cetak surat, tanda tangani, lalu gunakan kode untuk verifikasi.</p></div>
          </li>
        </ol>
      </SectionCard>

      <IssueModal open={issueOpen} onClose={() => setIssueOpen(false)} onIssued={refresh} />
    </>
  );
}

function AdminLetters() {
  const { push } = useToast();
  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api('/letters');
      setLetters(result.letters);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  function copyCode(code) {
    navigator.clipboard?.writeText(code).then(
      () => push('Kode verifikasi disalin.', 'success'),
      () => push('Gagal menyalin kode.', 'error'),
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Administrasi Surat"
        title="Surat Bebas Pustaka"
        description="Daftar surat keterangan bebas pustaka yang telah diterbitkan sistem."
        actions={<Badge tone="green" dot>{letters.length} surat</Badge>}
      />

      <SectionCard title="Arsip Surat" subtitle="Semua surat yang diterbitkan, terbaru di atas" flush>
        {loading ? (
          <LoadingBlock label="Memuat arsip surat…" />
        ) : letters.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nomor Surat</th>
                  <th>Anggota</th>
                  <th>Keperluan</th>
                  <th>Kode Verifikasi</th>
                  <th>Tanggal</th>
                  <th className="align-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {letters.map((letter) => (
                  <tr key={letter.id}>
                    <td><strong className="mono">{letter.letter_number}</strong></td>
                    <td>
                      <div className="person-cell">
                        <Avatar name={letter.full_name} size="sm" />
                        <div>
                          <strong>{letter.full_name}</strong>
                          <span>{letter.identity_number} · {letter.class_major || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td>{letter.purpose}</td>
                    <td>
                      <button type="button" className="code-copy" onClick={() => copyCode(letter.verification_code)}>
                        {letter.verification_code}
                        <Copy size={13} />
                      </button>
                    </td>
                    <td>
                      <span className="date-inline"><CalendarDays size={13} /> {formatDate(letter.issued_at)}</span>
                    </td>
                    <td className="align-right">
                      <Link to={`/surat/${letter.id}/cetak`} className="btn btn-secondary btn-sm">
                        <Printer size={14} /> Cetak
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="Belum ada surat diterbitkan"
            description="Surat akan muncul di sini setelah anggota mengajukan bebas pustaka."
          />
        )}
      </SectionCard>
    </>
  );
}

export default function Letters() {
  const { user } = useAuth();
  return user.role === 'admin' ? <AdminLetters /> : <UserLetters />;
}
