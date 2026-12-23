import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  BookMarked,
  BookOpen,
  CalendarClock,
  Clock3,
  Eye,
  FileText,
  LibraryBig,
  ListOrdered,
  Plus,
  TrendingUp,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import BookCover from '../components/BookCover';
import {
  Badge,
  Btn,
  EmptyState,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
  useToast,
} from '../components/UI';
import {
  classNames,
  formatDate,
  formatDateLong,
  formatNumber,
  formatRupiah,
  greeting,
  humanDays,
} from '../utils';

function AdminDashboard({ data, user }) {
  const maxTrend = Math.max(1, ...data.trend.map((item) => item.total));
  const totalCopies = data.categories.reduce((sum, item) => sum + Number(item.copies), 0);
  const firstName = user.full_name.split(' ')[0];

  return (
    <>
      <PageHeader
        eyebrow={formatDateLong(data.today)}
        title={`${greeting()}, ${firstName}`}
        description="Berikut ringkasan aktivitas perpustakaan dan repositori laporan PKL hari ini."
        actions={
          <>
            <Link to="/katalog" className="btn btn-secondary btn-md">
              <BookOpen size={16} /> Kelola Katalog
            </Link>
            <Link to="/sirkulasi?action=loan" className="btn btn-primary btn-md">
              <Plus size={16} /> Catat Peminjaman
            </Link>
          </>
        }
      />

      <div className="stat-grid">
        <StatCard
          icon={LibraryBig}
          label="Total Judul Buku"
          value={formatNumber(data.metrics.titles)}
          hint={`${formatNumber(data.metrics.copies)} eksemplar terdaftar`}
          tone="green"
        />
        <StatCard
          icon={BookMarked}
          label="Sedang Dipinjam"
          value={formatNumber(data.metrics.borrowed)}
          hint={`${formatNumber(data.metrics.available)} eksemplar tersedia`}
          tone="blue"
        />
        <StatCard
          icon={CalendarClock}
          label="Jatuh Tempo Hari Ini"
          value={formatNumber(data.metrics.dueToday)}
          hint={data.metrics.overdue ? `${data.metrics.overdue} pinjaman terlambat` : 'Tidak ada keterlambatan'}
          tone={data.metrics.overdue ? 'red' : 'amber'}
        />
        <StatCard
          icon={Wallet}
          label="Denda Tertunggak"
          value={formatRupiah(data.metrics.unpaidFine)}
          hint="Belum dilunasi anggota"
          tone="amber"
        />
      </div>

      <div className="metric-strip">
        <Link to="/sirkulasi?tab=waiting">
          <Clock3 size={17} />
          <span>Menunggu pengambilan</span>
          <strong>{data.metrics.waiting}</strong>
        </Link>
        <Link to="/sirkulasi?tab=overdue">
          <AlertTriangle size={17} />
          <span>Terlambat</span>
          <strong>{data.metrics.overdue}</strong>
        </Link>
        <Link to="/pengguna">
          <UsersRound size={17} />
          <span>Anggota aktif</span>
          <strong>{data.metrics.activeUsers}</strong>
        </Link>
        <Link to="/laporan-pkl">
          <FileText size={17} />
          <span>Laporan PKL</span>
          <strong>{data.metrics.reports}</strong>
        </Link>
      </div>

      <div className="dash-grid dash-grid-main">
        <SectionCard
          title="Tren Peminjaman"
          subtitle="Jumlah transaksi enam bulan terakhir"
          action={<Badge tone="green" dot>Live data</Badge>}
          className="chart-card"
        >
          <div className="bar-chart">
            {data.trend.map((item, index) => (
              <div
                className={classNames('bar-col', index === data.trend.length - 1 && 'is-current')}
                key={item.key}
              >
                <span className="bar-value">{item.total}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ height: `${Math.max(item.total ? 8 : 2, (item.total / maxTrend) * 100)}%` }}
                  />
                </div>
                <span className="bar-label">{item.label}</span>
              </div>
            ))}
          </div>
          <div className="chart-foot">
            <span><TrendingUp size={15} /> Total {data.trend.reduce((sum, item) => sum + item.total, 0)} transaksi</span>
            <span>Termasuk booking & peminjaman</span>
          </div>
        </SectionCard>

        <SectionCard title="Komposisi Koleksi" subtitle={`${formatNumber(totalCopies)} eksemplar`}>
          <div className="category-list">
            {data.categories.map((category, index) => {
              const percentage = totalCopies ? Math.round((category.copies / totalCopies) * 100) : 0;
              return (
                <div className="category-row" key={category.name}>
                  <div className="category-label">
                    <span className={`category-dot cat-${index % 5}`} />
                    <span>{category.name}</span>
                    <strong>{category.copies}</strong>
                  </div>
                  <div className="category-track">
                    <div className={`category-fill cat-${index % 5}`} style={{ width: `${percentage}%` }} />
                  </div>
                  <span className="category-percent">{percentage}%</span>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      <div className="dash-grid dash-grid-two">
        <SectionCard
          title="Jatuh Tempo Hari Ini"
          subtitle="Pinjaman yang perlu ditindaklanjuti"
          action={<Link to="/sirkulasi?tab=active" className="text-link">Lihat semua <ArrowUpRight size={14} /></Link>}
        >
          {data.dueToday.length ? (
            <div className="plain-list">
              {data.dueToday.map((item) => (
                <div className="plain-row" key={item.id}>
                  <span className="row-icon amber"><CalendarClock size={17} /></span>
                  <div className="row-main">
                    <strong>{item.full_name}</strong>
                    <span>{item.title}</span>
                  </div>
                  <div className="row-end">
                    <StatusBadge status={item.status} />
                    <span>{item.class_major}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BadgeCheck}
              title="Semua terkendali"
              description="Tidak ada pinjaman yang jatuh tempo hari ini."
            />
          )}
        </SectionCard>

        <SectionCard
          title="Aktivitas Terbaru"
          subtitle="Pergerakan sirkulasi terakhir"
          action={<Link to="/sirkulasi?tab=history" className="text-link">Riwayat <ArrowUpRight size={14} /></Link>}
        >
          <div className="activity-list">
            {data.recent.map((item) => (
              <div className="activity-row" key={item.id}>
                <span className={classNames('activity-dot', `tone-${item.status === 'Terlambat' ? 'red' : item.status === 'Dikembalikan' ? 'green' : 'blue'}`)} />
                <div className="row-main">
                  <strong>{item.full_name}</strong>
                  <span>{item.title}</span>
                </div>
                <div className="row-end">
                  <StatusBadge status={item.status} />
                  <span>{formatDate(item.borrow_date || item.requested_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="dash-grid dash-grid-two">
        <SectionCard title="Buku Terpopuler" subtitle="Paling sering dipinjam">
          <div className="rank-list">
            {data.topBooks.map((book, index) => (
              <div className="rank-row" key={book.book_code}>
                <span className="rank-number">{String(index + 1).padStart(2, '0')}</span>
                <BookCover book={book} className="cover-tiny" />
                <div className="row-main">
                  <strong>{book.title}</strong>
                  <span>{book.author}</span>
                </div>
                <Badge tone="green">{book.total}×</Badge>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Laporan PKL Terpopuler"
          subtitle="Paling banyak dibaca"
          action={<Link to="/laporan-pkl" className="text-link">Repositori <ArrowUpRight size={14} /></Link>}
        >
          <div className="report-mini-list">
            {data.popularReports.map((report) => (
              <Link to={`/laporan-pkl?open=${report.id}`} className="report-mini" key={report.id}>
                <span className="report-mini-icon"><FileText size={17} /></span>
                <div className="row-main">
                  <strong>{report.title}</strong>
                  <span>{report.author_name} · {report.company_name}</span>
                </div>
                <div className="report-mini-end">
                  <Badge tone="amber">{report.major}</Badge>
                  <span><Eye size={13} /> {report.views}</span>
                </div>
              </Link>
            ))}
          </div>
        </SectionCard>
      </div>
    </>
  );
}

function UserDashboard({ data, user }) {
  const firstName = user.full_name.split(' ')[0];

  return (
    <>
      <div className="user-hero">
        <div className="user-hero-copy">
          <span className="eyebrow eyebrow-light">{formatDateLong(data.today)}</span>
          <h1>{greeting()}, {firstName}!</h1>
          <p>
            {user.class_major} · NIS {user.identity_number}
          </p>
          <div className="user-hero-actions">
            <Link to="/katalog" className="btn btn-accent btn-md">
              <BookOpen size={16} /> Jelajahi Katalog
            </Link>
            <Link to="/laporan-pkl" className="btn btn-ghost-light btn-md">
              <FileText size={16} /> Cari Rujukan PKL
            </Link>
          </div>
        </div>
        <div className="user-hero-card">
          <span className="hero-card-icon">
            {data.metrics.canRequestLetter ? <BadgeCheck size={24} /> : <AlertTriangle size={24} />}
          </span>
          <div>
            <span>Status bebas pustaka</span>
            <strong>{data.metrics.canRequestLetter ? 'Siap diterbitkan' : 'Perlu diselesaikan'}</strong>
            <p>
              {data.metrics.canRequestLetter
                ? 'Tidak ada pinjaman aktif atau denda.'
                : 'Selesaikan pinjaman dan denda terlebih dahulu.'}
            </p>
          </div>
          <Link to="/surat-bebas" className="hero-card-link">
            {data.metrics.canRequestLetter ? 'Buat surat' : 'Cek status'} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard icon={BookMarked} label="Pinjaman Aktif" value={data.metrics.active} hint={`Maksimal ${data.eligibility.maxLoans} buku`} tone="green" />
        <StatCard icon={Clock3} label="Menunggu Diambil" value={data.metrics.waiting} hint="Booking di meja perpustakaan" tone="amber" />
        <StatCard icon={ListOrdered} label="Antrean Buku" value={data.metrics.queues} hint="Menunggu stok tersedia" tone="blue" />
        <StatCard icon={Wallet} label="Denda Belum Lunas" value={formatRupiah(data.metrics.unpaidFine)} hint={data.metrics.unpaidFine ? 'Lunasi ke petugas' : 'Tidak ada tunggakan'} tone={data.metrics.unpaidFine ? 'red' : 'ink'} />
      </div>

      <div className="dash-grid dash-grid-user">
        <SectionCard
          title="Pinjaman Aktif"
          subtitle="Buku yang sedang kamu pegang atau booking"
          action={<Link to="/sirkulasi" className="text-link">Kelola <ArrowUpRight size={14} /></Link>}
        >
          {data.activeLoans.length ? (
            <div className="loan-list">
              {data.activeLoans.map((loan) => (
                <div className="loan-card" key={loan.id}>
                  <BookCover book={loan} className="cover-small" />
                  <div className="loan-body">
                    <div className="loan-top">
                      <StatusBadge status={loan.status} />
                      <span className="loan-code">{loan.book_code}</span>
                    </div>
                    <strong>{loan.title}</strong>
                    <span className="loan-author">{loan.author}</span>
                    <div className="loan-due">
                      {loan.status === 'Menunggu Pengambilan' ? (
                        <>
                          {loan.loan_days ? `Pilihan ${loan.loan_days} hari · ` : ''}
                          Silakan ambil di meja perpustakaan.
                        </>
                      ) : (
                        <>
                          Jatuh tempo {formatDate(loan.due_date)} · {humanDays(loan.days_left)}
                          {loan.loan_days ? ` (${loan.loan_days} hari)` : ''}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="Belum ada pinjaman aktif"
              description="Cari buku favoritmu di katalog dan ajukan peminjaman dalam beberapa klik."
              action={<Link to="/katalog" className="btn btn-primary btn-sm">Cari Buku</Link>}
            />
          )}
        </SectionCard>

        <SectionCard
          title="Antrean Saya"
          subtitle="Kamu akan diprioritaskan saat buku tersedia"
          action={<Link to="/katalog" className="text-link">Katalog <ArrowUpRight size={14} /></Link>}
        >
          {data.queues.length ? (
            <div className="queue-list">
              {data.queues.map((queue) => (
                <div className="queue-row" key={queue.id}>
                  <span className="queue-position">#{queue.position}</span>
                  <div className="row-main">
                    <strong>{queue.title}</strong>
                    <span>{queue.author} · {formatDate(queue.created_at)}</span>
                  </div>
                  <Badge tone="amber">Menunggu</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ListOrdered}
              title="Tidak ada antrean"
              description="Jika stok buku habis, kamu bisa masuk daftar antrean dari halaman katalog."
            />
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Rekomendasi Laporan PKL"
        subtitle={data.major ? `Disarankan untuk jurusan ${data.major}` : 'Laporan pilihan dari repositori sekolah'}
        action={<Link to="/laporan-pkl" className="text-link">Lihat semua <ArrowUpRight size={14} /></Link>}
      >
        <div className="report-reco-grid">
          {data.recommendedReports.map((report) => (
            <Link to={`/laporan-pkl?open=${report.id}`} className="report-reco" key={report.id}>
              <div className="report-reco-top">
                <Badge tone="amber">{report.major}</Badge>
                <span className="report-year">{report.graduation_year}</span>
              </div>
              <strong>{report.title}</strong>
              <span className="report-reco-meta">{report.author_name} · {report.company_name}</span>
              <div className="report-reco-foot">
                <span><Eye size={14} /> {report.views} dibaca</span>
                <span className="text-link">Baca <ArrowUpRight size={14} /></span>
              </div>
            </Link>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Koleksi Terbaru"
        subtitle="Tambahan koleksi perpustakaan"
        action={<Link to="/katalog" className="text-link">Katalog <ArrowUpRight size={14} /></Link>}
      >
        <div className="new-book-grid">
          {data.newestBooks.map((book) => (
            <Link to="/katalog" className="new-book" key={book.id}>
              <BookCover book={book} className="cover-compact" />
              <div>
                <strong>{book.title}</strong>
                <span>{book.author}</span>
                <Badge tone={book.available_stock > 0 ? 'green' : 'red'}>
                  {book.available_stock > 0 ? 'Tersedia' : 'Habis'}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      </SectionCard>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api('/dashboard')
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => {
        if (active) push(error.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [push]);

  if (loading) return <LoadingBlock label="Menyusun ringkasan dashboard…" />;
  if (!data) return <EmptyState title="Dashboard tidak tersedia" description="Silakan muat ulang halaman." />;

  return data.role === 'admin' ? (
    <AdminDashboard data={data} user={user} />
  ) : (
    <UserDashboard data={data} user={user} />
  );
}
