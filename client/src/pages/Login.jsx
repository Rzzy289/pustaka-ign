import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Eye,
  EyeOff,
  FileText,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Btn, Field } from '../components/UI';

const demoAccounts = [
  { label: 'Admin', identity: '198501012010011001', password: 'admin123' },
  { label: 'Guru', identity: '198203152008012004', password: 'guru123' },
  { label: 'Siswa', identity: '2024001', password: 'siswa123' },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [schoolName, setSchoolName] = useState('SMK Informatika Global Nusantara');

  useEffect(() => {
    api('/settings/public')
      .then((data) => {
        if (data.config?.school_name) setSchoolName(data.config.school_name);
      })
      .catch(() => {});
  }, []);

  if (user) {
    return <Navigate to={location.state?.from || '/'} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!identity.trim() || !password) {
      setError('Isi NIS/NIP dan kata sandi terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      await login(identity.trim(), password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal masuk. Periksa kembali data Anda.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account) {
    setIdentity(account.identity);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand-top">
          <span className="brand-mark brand-mark-light">
            <BookOpen size={23} />
          </span>
          <div>
            <strong>Pustaka</strong>
            <span>SMK Informatika Global Nusantara</span>
          </div>
        </div>

        <div className="login-hero">
          <span className="eyebrow eyebrow-light">Perpustakaan & Repositori Digital</span>
          <h1>
            Ruang baca,
            <br />
            <em>ruang berkarya.</em>
          </h1>
          <p>
            Temukan koleksi buku, kelola peminjaman, dan pelajari laporan PKL kakak kelas
            dalam satu tempat yang rapi dan mudah diakses.
          </p>

          <div className="login-features">
            <div>
              <span><BookMarked size={18} /></span>
              <strong>Katalog terpadu</strong>
              <p>Stok buku real-time dan peminjaman mandiri.</p>
            </div>
            <div>
              <span><FileText size={18} /></span>
              <strong>Rujukan PKL</strong>
              <p>Laporan terkurasi per jurusan dan instansi.</p>
            </div>
            <div>
              <span><ShieldCheck size={18} /></span>
              <strong>Akses aman</strong>
              <p>Hak akses berbeda untuk admin dan anggota.</p>
            </div>
          </div>
        </div>

        <div className="login-books" aria-hidden="true">
          <div className="floating-book book-one">
            <span>KEJURUAN IT</span>
            <strong>Pemrograman Web Modern</strong>
            <em>Rizky Pratama</em>
          </div>
          <div className="floating-book book-two">
            <span>RUJUKAN PKL</span>
            <strong>Sistem Informasi Perpustakaan</strong>
            <em>Fikri Ramadhan · RPL</em>
          </div>
          <div className="floating-book book-three">
            <span>FIKSI</span>
            <strong>Laskar Pelangi</strong>
            <em>Andrea Hirata</em>
          </div>
        </div>

        <div className="login-brand-foot">
          <span>{schoolName}</span>
          <span>© {new Date().getFullYear()} Perpustakaan Sekolah</span>
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-brand">
            <span className="brand-mark">
              <BookOpen size={20} />
            </span>
            <div>
              <strong>Pustaka IGN</strong>
              <span>{schoolName}</span>
            </div>
          </div>

          <span className="eyebrow">Selamat datang kembali</span>
          <h2>Masuk ke akun Anda</h2>
          <p className="login-sub">
            Gunakan <strong>NIS</strong> untuk siswa atau <strong>NIP</strong> untuk guru dan
            admin perpustakaan.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <Field
              label={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <UserRound size={15} />
                  <span>NIS / NIP</span>
                </span>
              }
              htmlFor="identity"
            >
              <input
                id="identity"
                className="input"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                placeholder="Contoh: 2024001"
                value={identity}
                onChange={(event) => setIdentity(event.target.value)}
              />
            </Field>

            <Field
              label={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <LockKeyhole size={15} />
                  <span>Kata sandi</span>
                </span>
              }
              htmlFor="password"
            >
              <div className="input-icon">
                <input
                  id="password"
                  className="input"
                  style={{ paddingLeft: 13, paddingRight: 42 }}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            {error ? <div className="form-alert">{error}</div> : null}

            <Btn type="submit" size="lg" className="btn-block" loading={loading}>
              Masuk ke Pustaka
              {!loading ? <ArrowRight size={17} /> : null}
            </Btn>
          </form>

          <div className="demo-box">
            <div className="demo-title">
              <span>Akun demo untuk mencoba</span>
              <span className="demo-line" />
            </div>
            <div className="demo-grid">
              {demoAccounts.map((account) => (
                <button
                  type="button"
                  key={account.label}
                  className="demo-account"
                  onClick={() => fillDemo(account)}
                >
                  <strong>{account.label}</strong>
                  <span>{account.identity}</span>
                  <em>{account.password}</em>
                </button>
              ))}
            </div>
          </div>

          <div className="login-links">
            <Link to="/verifikasi">
              <ShieldCheck size={15} />
              Verifikasi surat bebas pustaka
            </Link>
            <span>Butuh bantuan? Hubungi petugas perpustakaan.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
