import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Upload,
  UserPlus,
  UserRound,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import {
  Avatar,
  Badge,
  Btn,
  ConfirmDialog,
  EmptyState,
  Field,
  LoadingBlock,
  Modal,
  PageHeader,
  SearchField,
  StatCard,
  useToast,
} from '../components/UI';
import { classNames, roleShort, useDebounce } from '../utils';

const roleOptions = [
  { value: 'siswa', label: 'Siswa' },
  { value: 'guru', label: 'Guru' },
  { value: 'admin', label: 'Admin / Pustakawan' },
];

const emptyUser = { identity_number: '', full_name: '', role: 'siswa', class_major: '', password: '', is_active: true };

function UserFormModal({ open, user, onClose, onSaved }) {
  const { push } = useToast();
  const [form, setForm] = useState(emptyUser);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      user
        ? {
            identity_number: user.identity_number || '',
            full_name: user.full_name || '',
            role: user.role || 'siswa',
            class_major: user.class_major || '',
            password: '',
            is_active: user.is_active,
          }
        : emptyUser,
    );
    setError('');
  }, [open, user]);

  if (!open) return null;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.identity_number.trim().length < 3) return setError('NIS/NIP minimal 3 karakter.');
    if (form.full_name.trim().length < 2) return setError('Nama lengkap minimal 2 karakter.');
    if (!user && form.password.length < 6) return setError('Kata sandi minimal 6 karakter.');

    setSaving(true);
    setError('');
    try {
      const body = {
        identity_number: form.identity_number.trim(),
        full_name: form.full_name.trim(),
        role: form.role,
        class_major: form.class_major.trim(),
        is_active: form.is_active,
      };
      if (!user) body.password = form.password;

      const result = await api(user ? `/users/${user.id}` : '/users', {
        method: user ? 'PUT' : 'POST',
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
      title={user ? 'Edit Data Anggota' : 'Tambah Anggota Baru'}
      subtitle={user ? `Memperbarui akun ${user.full_name}` : 'Buat akun akses perpustakaan'}
      size="md"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
          <Btn type="submit" form="user-form" loading={saving}>
            {user ? 'Simpan Perubahan' : 'Buat Akun'}
          </Btn>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}
        <div className="form-grid">
          <Field label="NIS / NIP" htmlFor="user-identity" required>
            <input
              id="user-identity"
              className="input"
              value={form.identity_number}
              onChange={(event) => update('identity_number', event.target.value.replace(/\s+/g, ''))}
              placeholder="2024001"
            />
          </Field>
          <Field label="Role" htmlFor="user-role" required>
            <select id="user-role" className="input" value={form.role} onChange={(event) => update('role', event.target.value)}>
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Nama Lengkap" htmlFor="user-name" required className="span-2">
            <input
              id="user-name"
              className="input"
              value={form.full_name}
              onChange={(event) => update('full_name', event.target.value)}
              placeholder="Nama lengkap anggota"
            />
          </Field>

          <Field label="Kelas / Jurusan" htmlFor="user-class" className="span-2" hint="Contoh: XII RPL 1 atau Guru Mata Pelajaran.">
            <input
              id="user-class"
              className="input"
              value={form.class_major}
              onChange={(event) => update('class_major', event.target.value)}
              placeholder="XII RPL 1"
            />
          </Field>

          {!user ? (
            <Field label="Kata Sandi Awal" htmlFor="user-password" required className="span-2" hint="Minimal 6 karakter. Anggota dapat menggantinya nanti.">
              <input
                id="user-password"
                className="input"
                type="text"
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                placeholder="Kata sandi awal"
              />
            </Field>
          ) : (
            <Field label="Status Akun" className="span-2">
              <label className="switch-row">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => update('is_active', event.target.checked)}
                />
                <span className="switch" />
                <span>{form.is_active ? 'Aktif — dapat masuk dan meminjam' : 'Nonaktif — akses ditutup'}</span>
              </label>
            </Field>
          )}
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ open, user, onClose, onSaved }) {
  const { push } = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setError('');
  }, [open]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (password.length < 6) return setError('Kata sandi minimal 6 karakter.');
    setSaving(true);
    try {
      const result = await api(`/users/${user.id}/reset-password`, {
        method: 'POST',
        body: { new_password: password },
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
      title="Reset Kata Sandi"
      subtitle={user ? `${user.full_name} · ${user.identity_number}` : ''}
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>Batal</Btn>
          <Btn type="submit" form="reset-form" loading={saving}>Simpan Kata Sandi</Btn>
        </>
      }
    >
      <form id="reset-form" onSubmit={handleSubmit} className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}
        <Field label="Kata Sandi Baru" htmlFor="reset-password" required>
          <input
            id="reset-password"
            className="input"
            type="text"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimal 6 karakter"
          />
        </Field>
        <div className="info-banner amber">
          <KeyRound size={17} />
          <div>
            <strong>Sampaikan kata sandi baru</strong>
            <span>Minta anggota segera mengganti kata sandi setelah berhasil masuk.</span>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ImportModal({ open, onClose, onSaved }) {
  const { push } = useToast();
  const [csv, setCsv] = useState('');
  const [defaultPassword, setDefaultPassword] = useState('smkign2026');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCsv('');
    setDefaultPassword('smkign2026');
    setError('');
    setResult(null);
  }, [open]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!csv.trim()) return setError('Tempelkan data CSV terlebih dahulu.');
    if (defaultPassword.length < 6) return setError('Kata sandi bawaan minimal 6 karakter.');
    setSaving(true);
    setError('');
    try {
      const data = await api('/users/import', {
        method: 'POST',
        body: { csv, default_password: defaultPassword },
      });
      setResult(data);
      push(data.message, 'success');
      onSaved?.();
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
      title="Impor Anggota dari CSV"
      subtitle="Satu baris satu anggota: NIS/NIP, Nama, Role, Kelas/Jurusan."
      size="lg"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>{result ? 'Tutup' : 'Batal'}</Btn>
          {!result ? (
            <Btn type="submit" form="import-form" loading={saving} icon={Upload}>Mulai Impor</Btn>
          ) : null}
        </>
      }
    >
      <form id="import-form" onSubmit={handleSubmit} className="form-stack">
        {error ? <div className="form-alert">{error}</div> : null}

        {result ? (
          <div className="import-result">
            <CheckCircle2 size={22} />
            <div>
              <strong>{result.created} akun berhasil dibuat</strong>
              <span>{result.skipped} baris dilewati · kata sandi bawaan <code>{result.default_password}</code></span>
            </div>
          </div>
        ) : null}

        <Field label="Data CSV" htmlFor="import-csv" required hint="Pemisah koma, titik koma, atau tab. Baris judul otomatis dilewati.">
          <textarea
            id="import-csv"
            className="input textarea mono"
            rows="9"
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            placeholder={'2024002;Ayu Lestari;siswa;X RPL 1\n2024003;Bima Saputra;siswa;X TKJ 2\n198704052011011005;Dewi Anggraini;guru;Guru Matematika'}
          />
        </Field>

        <Field label="Kata Sandi Bawaan" htmlFor="import-password" required hint="Dibagikan ke anggota agar bisa masuk pertama kali.">
          <input
            id="import-password"
            className="input"
            value={defaultPassword}
            onChange={(event) => setDefaultPassword(event.target.value)}
          />
        </Field>

        {result?.skipped_rows?.length ? (
          <div className="import-skipped">
            <strong>Baris yang dilewati</strong>
            <ul>
              {result.skipped_rows.slice(0, 8).map((row, index) => (
                <li key={index}>Baris {row.line}: {row.reason} — <code>{row.data}</code></li>
              ))}
            </ul>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}

export default function Users() {
  const { push } = useToast();
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (role) params.set('role', role);
      if (status) params.set('status', status);
      const result = await api(`/users?${params.toString()}`);
      setUsers(result.users);
      setStats(result.stats);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, role, status, push]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const result = await api(`/users/${toggleTarget.id}/status`, {
        method: 'PATCH',
        body: { is_active: !toggleTarget.is_active },
      });
      push(result.message, 'success');
      setToggleTarget(null);
      load();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setToggling(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Administrasi Akun"
        title="Manajemen Pengguna"
        description="Kelola akun siswa, guru, dan pustakawan yang dapat mengakses perpustakaan."
        actions={
          <>
            <Btn variant="secondary" icon={Upload} onClick={() => setImportOpen(true)}>Impor CSV</Btn>
            <Btn icon={UserPlus} onClick={() => { setEditingUser(null); setFormOpen(true); }}>Tambah Anggota</Btn>
          </>
        }
      />

      <div className="stat-grid">
        <StatCard icon={UsersRound} label="Total Anggota" value={stats?.total ?? '—'} hint={`${stats?.active || 0} akun aktif`} tone="green" />
        <StatCard icon={UserRound} label="Siswa" value={stats?.students ?? '—'} hint="Akun siswa terdaftar" tone="blue" />
        <StatCard icon={ShieldCheck} label="Guru" value={stats?.teachers ?? '—'} hint="Akun guru terdaftar" tone="amber" />
        <StatCard icon={KeyRound} label="Admin" value={stats?.admins ?? '—'} hint="Pengelola perpustakaan" tone="ink" />
      </div>

      <div className="table-panel">
        <div className="table-head">
          <div className="tabs">
            {[
              { id: '', label: 'Semua' },
              { id: 'siswa', label: 'Siswa' },
              { id: 'guru', label: 'Guru' },
              { id: 'admin', label: 'Admin' },
            ].map((item) => (
              <button
                type="button"
                key={item.id}
                className={classNames('tab-btn', role === item.id && 'active')}
                onClick={() => setRole(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Cari nama, NIS/NIP, atau kelas…"
            className="table-search"
          />
        </div>

        <div className="table-subhead">
          <div className="status-tabs">
            {[
              { id: '', label: 'Semua status' },
              { id: 'active', label: 'Aktif' },
              { id: 'inactive', label: 'Nonaktif' },
            ].map((item) => (
              <button
                type="button"
                key={item.id}
                className={classNames('status-pill', status === item.id && 'active')}
                onClick={() => setStatus(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="muted">{users.length} akun ditampilkan</span>
        </div>

        {loading ? (
          <LoadingBlock label="Memuat daftar anggota…" />
        ) : users.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Anggota</th>
                  <th>Role</th>
                  <th>Kelas / Jurusan</th>
                  <th>Pinjaman</th>
                  <th>Status</th>
                  <th className="align-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar name={member.full_name} size="sm" tone={member.role === 'admin' ? 'amber' : 'green'} />
                        <div>
                          <strong>{member.full_name}</strong>
                          <span>{member.identity_number}</span>
                        </div>
                      </div>
                    </td>
                    <td><Badge tone={member.role === 'admin' ? 'amber' : member.role === 'guru' ? 'blue' : 'gray'}>{roleShort(member.role)}</Badge></td>
                    <td>{member.class_major || <span className="muted">—</span>}</td>
                    <td>
                      <div className="fine-cell">
                        <span>{member.active_loans} aktif</span>
                        {member.unpaid_fine > 0 ? <Badge tone="red">Denda</Badge> : null}
                      </div>
                    </td>
                    <td>
                      <Badge tone={member.is_active ? 'green' : 'gray'} dot>
                        {member.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit anggota"
                          onClick={() => { setEditingUser(member); setFormOpen(true); }}
                        >
                          <UserRound size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Reset kata sandi"
                          onClick={() => setResetUser(member)}
                        >
                          <KeyRound size={15} />
                        </button>
                        <button
                          type="button"
                          className={classNames('icon-btn', member.is_active ? 'danger' : 'success')}
                          title={member.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          onClick={() => setToggleTarget(member)}
                        >
                          {member.is_active ? <XCircle size={15} /> : <CheckCircle2 size={15} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={UsersRound}
            title="Tidak ada anggota"
            description={search ? 'Tidak ada akun yang cocok dengan pencarian dan filter.' : 'Belum ada akun anggota terdaftar.'}
          />
        )}
      </div>

      <UserFormModal
        open={formOpen}
        user={editingUser}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />

      <ResetPasswordModal
        open={Boolean(resetUser)}
        user={resetUser}
        onClose={() => setResetUser(null)}
      />

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onSaved={load} />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggle}
        loading={toggling}
        danger={toggleTarget?.is_active}
        title={toggleTarget?.is_active ? 'Nonaktifkan akun?' : 'Aktifkan akun?'}
        message={
          toggleTarget
            ? toggleTarget.is_active
              ? `${toggleTarget.full_name} tidak akan bisa masuk sampai akun diaktifkan kembali.`
              : `${toggleTarget.full_name} akan bisa kembali masuk dan meminjam buku.`
            : ''
        }
        confirmLabel={toggleTarget?.is_active ? 'Nonaktifkan' : 'Aktifkan'}
      />
    </>
  );
}
