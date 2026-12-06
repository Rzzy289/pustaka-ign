import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Menu,
  Settings,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../auth';
import { Avatar, Badge } from './UI';
import { classNames, formatDateLong, roleLabel } from '../utils';

const mainNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/katalog', label: 'Katalog Buku', icon: LibraryBig },
  { to: '/sirkulasi', label: 'Sirkulasi', icon: ArrowLeftRight },
  { to: '/laporan-pkl', label: 'Laporan PKL', icon: FileText },
  { to: '/surat-bebas', label: 'Surat Bebas', icon: BadgeCheck },
];

const adminNav = [
  { to: '/pengguna', label: 'Manajemen Pengguna', icon: UsersRound },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

const labels = {
  '/': 'Dashboard',
  '/katalog': 'Katalog Buku',
  '/sirkulasi': 'Sirkulasi',
  '/laporan-pkl': 'Rujukan Laporan PKL',
  '/surat-bebas': 'Surat Bebas Pustaka',
  '/pengguna': 'Manajemen Pengguna',
  '/pengaturan': 'Pengaturan',
  '/profil': 'Profil Saya',
};

function NavItem({ item, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) => classNames('side-link', isActive && 'active')}
    >
      <Icon size={19} strokeWidth={1.9} />
      <span>{item.label}</span>
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  const label =
    labels[location.pathname] ||
    (location.pathname.startsWith('/surat/') ? 'Surat Bebas Pustaka' : 'Pustaka');

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <div
        className={classNames('sidebar-scrim', open && 'show')}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside className={classNames('sidebar', open && 'open')}>
        <div className="brand">
          <span className="brand-mark">
            <BookOpen size={23} />
          </span>
          <div className="brand-copy">
            <strong>Pustaka</strong>
            <span>SMK IGN</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-scroll">
          <span className="side-label">Menu Utama</span>
          <nav className="side-nav">
            {mainNav.map((item) => (
              <NavItem key={item.to} item={item} />
            ))}
          </nav>

          {isAdmin ? (
            <>
              <span className="side-label">Administrasi</span>
              <nav className="side-nav">
                {adminNav.map((item) => (
                  <NavItem key={item.to} item={item} />
                ))}
              </nav>
            </>
          ) : null}

          <div className="sidebar-quote">
            <span className="quote-mark">“</span>
            <p>Buku adalah jendela dunia, laporan adalah jejak perjalananmu.</p>
            <span className="quote-tag">Repositori PKL IGN</span>
          </div>
        </div>

        <div className="side-user">
          <NavLink to="/profil" className="side-user-link">
            <Avatar name={user?.full_name} size="sm" />
            <div>
              <strong>{user?.full_name}</strong>
              <span>{roleLabel(user?.role)}</span>
            </div>
          </NavLink>
          <button type="button" className="logout-btn" onClick={handleLogout} title="Keluar">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-button"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={21} />
            </button>
            <span className="topbar-crumb">
              <BookOpen size={15} />
              Pustaka IGN
              <span className="crumb-sep">/</span>
              <strong>{label}</strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              <CalendarDays size={16} />
              {formatDateLong(new Date())}
            </span>
            <Badge tone={isAdmin ? 'green' : 'amber'}>{roleLabel(user?.role)}</Badge>
            <NavLink to="/profil" className="topbar-avatar" aria-label="Profil">
              <Avatar name={user?.full_name} size="xs" />
            </NavLink>
          </div>
        </header>
        <main className="page-wrap">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
