import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { api } from '../api';
import { EmptyState, LoadingBlock } from '../components/UI';
import { formatDateLong } from '../utils';

export default function LetterPrint() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`/letters/${id}`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <LoadingBlock label="Menyiapkan surat…" />;
  if (error || !data) {
    return (
      <EmptyState
        title="Surat tidak dapat dibuka"
        description={error || 'Surat tidak ditemukan.'}
        action={<Link to="/surat-bebas" className="btn btn-primary btn-sm">Kembali</Link>}
      />
    );
  }

  const { letter, settings } = data;

  return (
    <div className="print-shell">
      <div className="print-toolbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} /> Kembali
        </button>
        <div className="print-toolbar-info">
          <strong>{letter.letter_number}</strong>
          <span>Pratinjau surat siap cetak</span>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
          <Printer size={15} /> Cetak / Simpan PDF
        </button>
      </div>

      <article className="letter-paper">
        <header className="letter-kop">
          <div className="letter-logo">IGN</div>
          <div className="letter-kop-copy">
            <strong>{settings.school_name || 'SMK Informatika Global Nusantara'}</strong>
            <span>{settings.school_address || 'Jl. Pendidikan No. 1, Kota Bandung'}</span>
            <span>
              {settings.school_phone ? `Telp. ${settings.school_phone}` : 'Telp. (022) 1234567'} · Perpustakaan Sekolah
            </span>
          </div>
        </header>
        <div className="letter-rule" />

        <div className="letter-title">
          <h1>SURAT KETERANGAN BEBAS PERPUSTAKAAN</h1>
          <span>Nomor: {letter.letter_number}</span>
        </div>

        <div className="letter-body">
          <p>Yang bertanda tangan di bawah ini, Kepala Perpustakaan {settings.school_name || 'SMK Informatika Global Nusantara'}, dengan ini menerangkan bahwa:</p>

          <table className="letter-identity">
            <tbody>
              <tr><td>Nama</td><td>:</td><td><strong>{letter.full_name}</strong></td></tr>
              <tr><td>NIS / NIP</td><td>:</td><td>{letter.identity_number}</td></tr>
              <tr><td>Kelas / Jurusan</td><td>:</td><td>{letter.class_major || '—'}</td></tr>
            </tbody>
          </table>

          <p>
            Berdasarkan catatan perpustakaan, yang bersangkutan <strong>tidak memiliki tanggungan peminjaman buku,
            keterlambatan pengembalian, maupun denda</strong> yang belum diselesaikan. Dengan demikian, yang bersangkutan
            dinyatakan <strong>BEBAS PERPUSTAKAAN</strong>.
          </p>

          <p>
            Surat keterangan ini dibuat untuk keperluan <strong>{letter.purpose}</strong> dan dapat dipergunakan
            sebagaimana mestinya.
          </p>

          <p>
            Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.
          </p>
        </div>

        <div className="letter-sign">
          <div className="letter-sign-place">
            <span>{settings.school_city || 'Bandung'}, {formatDateLong(letter.issued_at)}</span>
            <span>Kepala Perpustakaan,</span>
            <div className="letter-sign-space" />
            <strong>{settings.librarian_name || 'Rina Kusumawati, S.Pd.'}</strong>
            <span>NIP. {settings.librarian_nip || '198501012010011001'}</span>
          </div>
        </div>

        <footer className="letter-foot">
          <div className="letter-verify">
            <span>Kode Verifikasi</span>
            <strong className="mono">{letter.verification_code}</strong>
            <small>Verifikasi keaslian: /verifikasi · masukkan kode di atas</small>
          </div>
          <div className="letter-qr" aria-hidden="true">
            {Array.from({ length: 49 }).map((_, index) => {
              const seed = letter.verification_code.charCodeAt(index % letter.verification_code.length);
              const filled = (seed + index * 7) % 3 !== 0;
              return <span key={index} className={filled ? 'on' : 'off'} />;
            })}
          </div>
        </footer>
      </article>

      <p className="print-note">
        Surat ini diterbitkan secara elektronik oleh Pustaka IGN. Gunakan kode verifikasi untuk memastikan keaslian dokumen.
      </p>
    </div>
  );
}
