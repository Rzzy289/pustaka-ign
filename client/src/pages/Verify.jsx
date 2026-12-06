import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { api } from '../api';
import { Badge, Btn, Field, Spinner } from '../components/UI';
import { formatDateLong } from '../utils';

export default function Verify() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const value = code.trim();
    if (!value) return setError('Masukkan kode verifikasi yang tertera pada surat.');
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await api(`/letters/verify/${encodeURIComponent(value)}`);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Kode verifikasi tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="verify-page">
      <div className="verify-shell">
        <Link to="/login" className="verify-back">
          <ArrowLeft size={15} /> Kembali ke halaman masuk
        </Link>

        <div className="verify-head">
          <span className="brand-mark brand-mark-light">
            <BookOpen size={22} />
          </span>
          <span className="eyebrow eyebrow-light">Pustaka IGN · Verifikasi Dokumen</span>
          <h1>Cek Keaslian Surat Bebas Pustaka</h1>
          <p>Masukkan kode verifikasi yang tercantum pada surat untuk memastikan dokumen tersebut sah.</p>
        </div>

        <form className="verify-form" onSubmit={handleSubmit}>
          <div className="verify-input">
            <ScanLine size={20} />
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="BBP-IGN-XXXXXX"
              aria-label="Kode verifikasi"
              spellCheck={false}
            />
            <Btn type="submit" loading={loading}>Verifikasi</Btn>
          </div>
          {error ? <div className="verify-error"><ShieldAlert size={16} /> {error}</div> : null}
        </form>

        <div className="verify-results">
          {loading ? (
            <div className="verify-loading"><Spinner size={22} /> Memeriksa basis data surat…</div>
          ) : result ? (
            <div className="verify-card valid">
              <div className="verify-card-head">
                <span className="verify-seal"><BadgeCheck size={30} /></span>
                <div>
                  <Badge tone="green" dot>Dokumen Sah</Badge>
                  <h2>{result.message}</h2>
                </div>
              </div>
              <div className="verify-details">
                <div><span>Nomor Surat</span><strong className="mono">{result.letter.letter_number}</strong></div>
                <div><span>Nama</span><strong><UserRound size={14} /> {result.letter.full_name}</strong></div>
                <div><span>NIS / NIP</span><strong>{result.letter.identity_number}</strong></div>
                <div><span>Kelas / Jurusan</span><strong>{result.letter.class_major || '—'}</strong></div>
                <div><span>Keperluan</span><strong>{result.letter.purpose}</strong></div>
                <div><span>Tanggal Terbit</span><strong><CalendarDays size={14} /> {formatDateLong(result.letter.issued_at)}</strong></div>
              </div>
              <div className="verify-foot">
                <ShieldCheck size={16} />
                Surat tercatat pada repositori resmi perpustakaan sekolah.
              </div>
            </div>
          ) : (
            <div className="verify-placeholder">
              <Search size={26} />
              <span>Hasil verifikasi akan muncul di sini.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
