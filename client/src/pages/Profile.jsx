import { useEffect, useState } from 'react';
import { KeyRound, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, Badge, Btn, Field, PageHeader, SectionCard, useToast } from '../components/UI';
import { formatDate, roleLabel } from '../utils';

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [eligibility, setEligibility] = useState(null);

  useEffect(() => {
    setFullName(user?.full_name || '');
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'admin') return;
    api('/letters/eligibility')
      .then((data) => setEligibility(data.eligibility))
      .catch(() => {});
  }, [user]);

  async function handleSaveName(event) {
    event.preventDefault();
    if (fullName.trim().length < 2) return push('Nama minimal 2 karakter.', 'error');
    setSavingName(true);
    try {
      await updateProfile(fullName.trim());
      push('Profil berhasil diperbarui.', 'success');
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 6) return setPasswordError('Kata sandi baru minimal 6 karakter.');
    if (newPassword !== confirmPassword) return setPasswordError('Konfirmasi kata sandi tidak cocok.');
    setSavingPassword(true);
    try {
      const result = await api('/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      push(result.message, 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setSavingPassword(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <PageHeader
        eyebrow="Akun Saya"
        title="Profil & Keamanan"
        description="Kelola data profil dan kata sandi akun perpustakaanmu."
        actions={<Btn variant="danger-ghost" icon={LogOut} onClick={handleLogout}>Keluar Akun</Btn>}
      />

      <div className="profile-grid">
        <div className="profile-side">
          <div className="profile-card">
            <Avatar name={user.full_name} size="xl" />
            <h2>{user.full_name}</h2>
            <span>{user.identity_number}</span>
            <Badge tone={user.role === 'admin' ? 'amber' : 'green'}>{roleLabel(user.role)}</Badge>
            <div className="profile-meta">
              <div><span>Kelas / Jurusan</span><strong>{user.class_major || '—'}</strong></div>
              <div><span>Status akun</span><strong className="text-green">Aktif</strong></div>
              {user.created_at ? <div><span>Terdaftar</span><strong>{formatDate(user.created_at)}</strong></div> : null}
            </div>
          </div>

          {eligibility ? (
            <div className="profile-elig">
              <h3><ShieldCheck size={17} /> Status Perpustakaan</h3>
              <div><span>Pinjaman aktif</span><strong>{eligibility.activeLoans}</strong></div>
              <div><span>Keterlambatan</span><strong>{eligibility.overdue}</strong></div>
              <div><span>Denda belum lunas</span><strong>Rp{Number(eligibility.unpaidFine).toLocaleString('id-ID')}</strong></div>
            </div>
          ) : null}
        </div>

        <div className="profile-main">
          <SectionCard title="Data Profil" subtitle="Nama yang ditampilkan di seluruh sistem">
            <form onSubmit={handleSaveName} className="form-stack">
              <Field label="Nama Lengkap" htmlFor="profile-name" required>
                <div className="input-icon">
                  <UserRound size={17} />
                  <input
                    id="profile-name"
                    className="input"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                  />
                </div>
              </Field>
              <div className="form-grid">
                <Field label="NIS / NIP">
                  <input className="input" value={user.identity_number} disabled />
                </Field>
                <Field label="Role">
                  <input className="input" value={roleLabel(user.role)} disabled />
                </Field>
              </div>
              <div className="form-actions">
                <Btn type="submit" icon={Save} loading={savingName}>Simpan Profil</Btn>
              </div>
            </form>
          </SectionCard>

          <SectionCard title="Ganti Kata Sandi" subtitle="Gunakan kata sandi yang kuat dan mudah kamu ingat">
            <form onSubmit={handleChangePassword} className="form-stack">
              {passwordError ? <div className="form-alert">{passwordError}</div> : null}
              <Field label="Kata Sandi Saat Ini" htmlFor="current-password" required>
                <div className="input-icon">
                  <KeyRound size={17} />
                  <input
                    id="current-password"
                    className="input"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    autoComplete="current-password"
                  />
                </div>
              </Field>
              <div className="form-grid">
                <Field label="Kata Sandi Baru" htmlFor="new-password" required hint="Minimal 6 karakter.">
                  <input
                    id="new-password"
                    className="input"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Konfirmasi Kata Sandi" htmlFor="confirm-password" required>
                  <input
                    id="confirm-password"
                    className="input"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
              <div className="form-actions">
                <Btn type="submit" variant="secondary" icon={KeyRound} loading={savingPassword}>
                  Perbarui Kata Sandi
                </Btn>
              </div>
            </form>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
