import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  Check,
  Clock3,
  ListOrdered,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { api, downloadFile } from '../api';
import { useAuth } from '../auth';
import BookCover from '../components/BookCover';
import DirectLoanModal from '../components/DirectLoanModal';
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
  SectionCard,
  SearchField,
  StatCard,
  StatusBadge,
  useToast,
} from '../components/UI';
import {
  classNames,
  formatDate,
  formatDateTime,
  formatRupiah,
  humanDays,
  useDebounce,
} from '../utils';

const adminTabs = [
  { id: 'waiting', label: 'Menunggu Pengambilan' },
  { id: 'active', label: 'Sedang Dipinjam' },
  { id: 'overdue', label: 'Terlambat' },
  { id: 'history', label: 'Riwayat' },
  { id: 'queue', label: 'Antrean' },
];

function localDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function ExportModal({ open, onClose }) {
  const { push } = useToast();
  const today = new Date();
  const [from, setFrom] = useState(localDateString(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(localDateString(today));
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFrom(localDateString(new Date(today.getFullYear(), today.getMonth(), 1)));
    setTo(localDateString(new Date()));
    setStatus('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleExport() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (status) params.set('status', status);
      await downloadFile(`/borrowings/export?${params.toString()}`, `rekap-sirkulasi-${to}.csv`);
      push('Rekap sirkulasi berhasil diunduh.', 'success');
      onClose?.();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Unduh Rekap Sirkulasi"
      subtitle="Ekspor data peminjaman per periode dalam format CSV/Excel."
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={loading}>Batal</Btn>
          <Btn icon={ArrowDownToLine} onClick={handleExport} loading={loading}>
            Unduh CSV
          </Btn>
        </>
      }
    >
      <div className="form-stack">
        <div className="form-grid">
          <Field label="Dari Tanggal" htmlFor="export-from">
            <input id="export-from" type="date" className="input" value={from} onChange={(event) => setFrom(event.target.value)} />
          </Field>
          <Field label="Sampai Tanggal" htmlFor="export-to">
            <input id="export-to" type="date" className="input" value={to} onChange={(event) => setTo(event.target.value)} />
          </Field>
        </div>
        <Field label="Status Transaksi" htmlFor="export-status">
          <select id="export-status" className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Semua status</option>
            <option value="waiting">Menunggu pengambilan</option>
            <option value="active">Sedang dipinjam</option>
            <option value="overdue">Terlambat</option>
            <option value="returned">Dikembalikan</option>
          </select>
        </Field>
        <div className="info-banner">
          <ArrowDownToLine size={17} />
          <div>
            <strong>Format ramah Excel</strong>
            <span>File CSV memakai pemisah titik koma dan BOM UTF-8 agar langsung rapi di Excel.</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function AdminCirculation() {
  const { push } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = adminTabs.some((tab) => tab.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'waiting';
  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loanOpen, setLoanOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      const result = await api('/borrowings/summary');
      setSummary(result.summary);
    } catch (error) {
      push(error.message, 'error');
    }
  }, [push]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'queue') {
        const result = await api(`/queues?search=${encodeURIComponent(debouncedSearch)}`);
        setQueues(result.queues);
      } else {
        const statusParam =
          tab === 'history' ? 'returned' : tab === 'waiting' ? 'waiting' : tab;
        const query = new URLSearchParams({ status: statusParam });
        if (debouncedSearch) query.set('search', debouncedSearch);
        const result = await api(`/borrowings?${query.toString()}`);
        setRows(result.borrowings);
      }
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedSearch, push]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('action') === 'loan') {
      setLoanOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function refreshAll() {
    loadSummary();
    loadData();
  }

  async function executeAction() {
    if (!confirmAction) return;
    const { type, item } = confirmAction;
    setBusy(`${type}-${item.id}`);
    try {
      let result;
      if (type === 'queue') {
        result = await api(`/queues/${item.id}`, { method: 'DELETE' });
      } else {
        const endpoint =
          type === 'pickup'
            ? 'pickup'
            : type === 'return'
              ? 'return'
              : type === 'pay'
                ? 'pay-fine'
                : 'cancel';
        result = await api(`/borrowings/${item.id}/${endpoint}`, { method: 'POST' });
        if (result.promoted && result.promoted_to) {
          push(`Buku dialihkan otomatis ke antrean berikutnya: ${result.promoted_to}.`, 'info');
        }
      }
      push(result.message, 'success');
      setConfirmAction(null);
      refreshAll();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy('');
    }
  }

  const confirmCopy = useMemo(() => {
    if (!confirmAction) return { title: '', message: '' };
    const { type, item } = confirmAction;
    if (type === 'pickup') {
      const days = item.loan_days || 7;
      return {
        title: 'Serahkan buku ke anggota?',
        message: `Buku “${item.title}” akan diserahkan kepada ${item.full_name} selama ${days} hari (pilihan peminjam). Jatuh tempo dihitung sejak hari ini.`,
        confirmLabel: 'Proses Pengambilan',
      };
    }
    if (type === 'return') {
      return {
        title: 'Proses pengembalian?',
        message: `Pengembalian “${item.title}” oleh ${item.full_name} akan dicatat. Denda dihitung otomatis jika melewati jatuh tempo.`,
        confirmLabel: 'Proses Pengembalian',
      };
    }
    if (type === 'pay') {
      return {
        title: 'Tandai denda lunas?',
        message: `Denda ${formatRupiah(item.fine_amount)} untuk ${item.full_name} akan ditandai lunas.`,
        confirmLabel: 'Lunasi Denda',
      };
    }
    if (type === 'queue') {
      return {
        title: 'Hapus anggota dari antrean?',
        message: `${item.full_name} akan dihapus dari antrean “${item.title}”.`,
        confirmLabel: 'Hapus Antrean',
      };
    }
    return {
      title: 'Batalkan booking?',
      message: `Booking “${item.title}” oleh ${item.full_name} akan dibatalkan dan stok dikembalikan.`,
      confirmLabel: 'Batalkan Booking',
    };
  }, [confirmAction]);

  const tabCounts = {
    waiting: summary?.waiting ?? 0,
    active: summary?.borrowed ?? 0,
    overdue: summary?.overdue ?? 0,
    history: summary?.returned ?? 0,
    queue: summary?.queues ?? 0,
  };

  return (
    <>
      <PageHeader
        eyebrow="Layanan Sirkulasi"
        title="Peminjaman & Pengembalian"
        description="Kelola booking, peminjaman langsung, pengembalian, denda, dan daftar antrean anggota."
        actions={
          <>
            <Btn variant="secondary" icon={ArrowDownToLine} onClick={() => setExportOpen(true)}>
              Ekspor Rekap
            </Btn>
            <Btn icon={Plus} onClick={() => setLoanOpen(true)}>
              Catat Peminjaman
            </Btn>
          </>
        }
      />

      <div className="stat-grid">
        <StatCard icon={Clock3} label="Menunggu Pengambilan" value={summary?.waiting ?? '—'} hint="Booking siap diambil" tone="amber" />
        <StatCard icon={ArrowLeftRight} label="Sedang Dipinjam" value={summary?.borrowed ?? '—'} hint={`${summary?.due_today ?? 0} jatuh tempo hari ini`} tone="blue" />
        <StatCard icon={CalendarClock} label="Terlambat" value={summary?.overdue ?? '—'} hint="Perlu ditindaklanjuti" tone="red" />
        <StatCard icon={Wallet} label="Denda Belum Lunas" value={formatRupiah(summary?.unpaid_fine_total ?? 0)} hint={`${summary?.unpaid_fine_count ?? 0} transaksi`} tone="amber" />
      </div>

      <div className="table-panel">
        <div className="table-head">
          <div className="tabs">
            {adminTabs.map((item) => (
              <button
                type="button"
                key={item.id}
                className={classNames('tab-btn', tab === item.id && 'active')}
                onClick={() => setTab(item.id)}
              >
                {item.label}
                <span>{tabCounts[item.id]}</span>
              </button>
            ))}
          </div>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder={tab === 'queue' ? 'Cari anggota atau buku…' : 'Cari nama, NIS, atau judul…'}
            className="table-search"
          />
        </div>

        {loading ? (
          <LoadingBlock label="Memuat transaksi sirkulasi…" />
        ) : tab === 'queue' ? (
          queues.length ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Posisi</th>
                    <th>Anggota</th>
                    <th>Buku</th>
                    <th>Tanggal Antre</th>
                    <th className="align-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {queues.map((entry) => (
                    <tr key={entry.id}>
                      <td><span className="queue-position">#{entry.position}</span></td>
                      <td>
                        <div className="person-cell">
                          <Avatar name={entry.full_name} size="sm" />
                          <div>
                            <strong>{entry.full_name}</strong>
                            <span>{entry.identity_number} · {entry.class_major || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="book-cell">
                          <strong>{entry.title}</strong>
                          <span>{entry.book_code} · stok {entry.available_stock}</span>
                        </div>
                      </td>
                      <td>
                        {formatDate(entry.created_at)}
                        {entry.loan_days ? <div className="muted">{entry.loan_days} hari</div> : null}
                      </td>
                      <td className="align-right">
                        <Btn
                          variant="danger-ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={() => setConfirmAction({ type: 'queue', item: entry })}
                        >
                          Hapus
                        </Btn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={ListOrdered} title="Antrean kosong" description="Tidak ada anggota yang sedang menunggu buku." />
          )
        ) : rows.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Anggota</th>
                  <th>Buku</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th>Denda</th>
                  <th className="align-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const actionKey = `${tab}-${row.id}`;
                  return (
                    <tr key={row.id} className={row.status === 'Terlambat' ? 'row-alert' : undefined}>
                      <td>
                        <div className="person-cell">
                          <Avatar name={row.full_name} size="sm" />
                          <div>
                            <strong>{row.full_name}</strong>
                            <span>{row.identity_number} · {row.class_major || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="book-cell">
                          <strong>{row.title}</strong>
                          <span>{row.book_code} · {row.author}</span>
                        </div>
                      </td>
                      <td>
                        {row.status === 'Menunggu Pengambilan' ? (
                          <div className="date-cell">
                            <span>Diajukan</span>
                            <strong>{formatDateTime(row.requested_at)}</strong>
                            {row.loan_days ? <em>Pilihan {row.loan_days} hari</em> : null}
                          </div>
                        ) : row.status === 'Dikembalikan' ? (
                          <div className="date-cell">
                            <span>Kembali</span>
                            <strong>{formatDate(row.return_date)}</strong>
                            {row.loan_days ? <em>Durasi {row.loan_days} hari</em> : null}
                          </div>
                        ) : (
                          <div className="date-cell">
                            <span>Jatuh tempo</span>
                            <strong className={row.is_overdue ? 'text-red' : ''}>
                              {formatDate(row.due_date)}
                            </strong>
                            {row.is_overdue ? (
                              <em>{humanDays(-row.days_late)}</em>
                            ) : row.loan_days ? (
                              <em>Durasi {row.loan_days} hari</em>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td><StatusBadge status={row.status} /></td>
                      <td>
                        {Number(row.fine_amount) > 0 ? (
                          <div className="fine-cell">
                            <strong>{formatRupiah(row.fine_amount)}</strong>
                            <Badge tone={row.fine_paid ? 'green' : 'red'}>
                              {row.fine_paid ? 'Lunas' : 'Belum lunas'}
                            </Badge>
                          </div>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="align-right">
                        <div className="row-actions">
                          {row.status === 'Menunggu Pengambilan' ? (
                            <>
                              <Btn
                                size="sm"
                                icon={Check}
                                loading={busy === `pickup-${row.id}`}
                                onClick={() => setConfirmAction({ type: 'pickup', item: row })}
                              >
                                Ambil
                              </Btn>
                              <Btn
                                size="sm"
                                variant="ghost"
                                icon={X}
                                onClick={() => setConfirmAction({ type: 'cancel', item: row })}
                              >
                                Batal
                              </Btn>
                            </>
                          ) : null}
                          {['Dipinjam', 'Terlambat'].includes(row.status) ? (
                            <Btn
                              size="sm"
                              variant="secondary"
                              icon={RotateCcw}
                              loading={busy === `return-${row.id}`}
                              onClick={() => setConfirmAction({ type: 'return', item: row })}
                            >
                              Kembalikan
                            </Btn>
                          ) : null}
                          {row.status === 'Dikembalikan' && Number(row.fine_amount) > 0 && !row.fine_paid ? (
                            <Btn
                              size="sm"
                              variant="amber"
                              icon={Wallet}
                              onClick={() => setConfirmAction({ type: 'pay', item: row })}
                            >
                              Lunasi
                            </Btn>
                          ) : null}
                          {!['Menunggu Pengambilan', 'Dipinjam', 'Terlambat'].includes(row.status) &&
                          !(row.status === 'Dikembalikan' && Number(row.fine_amount) > 0 && !row.fine_paid) ? (
                            <span className="muted">Selesai</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={ArrowLeftRight}
            title="Tidak ada transaksi"
            description={
              search
                ? 'Tidak ada transaksi yang cocok dengan pencarian.'
                : tab === 'waiting'
                  ? 'Belum ada booking yang menunggu pengambilan.'
                  : tab === 'overdue'
                    ? 'Tidak ada peminjaman terlambat. Kerja bagus!'
                    : 'Belum ada data pada kategori ini.'
            }
          />
        )}
      </div>

      <DirectLoanModal open={loanOpen} onClose={() => setLoanOpen(false)} onSaved={refreshAll} />
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeAction}
        title={confirmCopy.title}
        message={confirmCopy.message}
        confirmLabel={confirmCopy.confirmLabel}
        danger={confirmAction?.type === 'cancel' || confirmAction?.type === 'queue'}
        loading={Boolean(busy)}
      />
    </>
  );
}

function UserCirculation() {
  const { push } = useToast();
  const [summary, setSummary] = useState(null);
  const [borrowings, setBorrowings] = useState([]);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [loanResult, summaryResult, queueResult] = await Promise.all([
        api('/borrowings'),
        api('/borrowings/summary'),
        api('/queues/mine'),
      ]);
      setBorrowings(loanResult.borrowings);
      setSummary(summaryResult.summary);
      setQueues(queueResult.queues);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  async function executeAction() {
    if (!confirmAction) return;
    const { type, item } = confirmAction;
    setBusy(`${type}-${item.id}`);
    try {
      const result =
        type === 'queue'
          ? await api(`/queues/${item.id}`, { method: 'DELETE' })
          : await api(`/borrowings/${item.id}/cancel`, { method: 'POST' });
      push(result.message, 'success');
      setConfirmAction(null);
      load();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setBusy('');
    }
  }

  const activeLoans = borrowings.filter((row) =>
    ['Menunggu Pengambilan', 'Dipinjam', 'Terlambat'].includes(row.status),
  );
  const history = borrowings.filter((row) => ['Dikembalikan', 'Dibatalkan'].includes(row.status));
  const blocked = (summary?.overdue || 0) > 0 || (summary?.unpaid_fine_total || 0) > 0;

  const confirmCopy = confirmAction
    ? confirmAction.type === 'queue'
      ? {
          title: 'Batalkan antrean?',
          message: `Kamu akan keluar dari antrean “${confirmAction.item.title}” dan kehilangan posisi saat ini.`,
          confirmLabel: 'Keluar Antrean',
        }
      : {
          title: 'Batalkan booking?',
          message: `Booking “${confirmAction.item.title}” akan dibatalkan dan stok dikembalikan ke perpustakaan.`,
          confirmLabel: 'Batalkan Booking',
        }
    : { title: '', message: '', confirmLabel: '' };

  if (loading) return <LoadingBlock label="Memuat sirkulasi kamu…" />;

  return (
    <>
      <PageHeader
        eyebrow="Sirkulasi Saya"
        title="Pinjaman & Riwayat"
        description="Pantau jatuh tempo, booking, antrean, dan riwayat peminjamanmu."
        actions={
          <Link to="/katalog" className="btn btn-primary btn-md">
            <BookOpen size={16} /> Cari Buku
          </Link>
        }
      />

      <div className="stat-grid">
        <StatCard icon={BookOpen} label="Pinjaman Aktif" value={summary?.borrowed ?? 0} hint={`${summary?.waiting ?? 0} menunggu diambil`} tone="green" />
        <StatCard icon={CalendarClock} label="Terlambat" value={summary?.overdue ?? 0} hint="Segera kembalikan" tone={summary?.overdue ? 'red' : 'ink'} />
        <StatCard icon={ListOrdered} label="Antrean Buku" value={summary?.queues ?? 0} hint="Menunggu stok" tone="amber" />
        <StatCard icon={Wallet} label="Denda" value={formatRupiah(summary?.unpaid_fine_total ?? 0)} hint="Belum lunas" tone={summary?.unpaid_fine_total ? 'red' : 'ink'} />
      </div>

      {blocked ? (
        <div className="info-banner red">
          <Wallet size={18} />
          <div>
            <strong>Peminjaman baru sedang diblokir</strong>
            <span>
              {summary?.overdue ? 'Masih ada buku yang terlambat. ' : ''}
              {summary?.unpaid_fine_total ? `Tunggakan denda ${formatRupiah(summary.unpaid_fine_total)}. ` : ''}
              Selesaikan ke petugas perpustakaan agar bisa meminjam kembali.
            </span>
          </div>
        </div>
      ) : null}

      <SectionCard
        title="Pinjaman Aktif"
        subtitle="Booking dan buku yang sedang kamu pegang"
        action={<Badge tone="green">{activeLoans.length} transaksi</Badge>}
      >
        {activeLoans.length ? (
          <div className="user-loan-grid">
            {activeLoans.map((loan) => (
              <div className="user-loan-card" key={loan.id}>
                <BookCover book={loan} className="cover-small" />
                <div className="user-loan-body">
                  <div className="user-loan-top">
                    <StatusBadge status={loan.status} />
                    <span className="loan-code">{loan.book_code}</span>
                  </div>
                  <strong>{loan.title}</strong>
                  <span className="loan-author">{loan.author}</span>
                  <div className={classNames('loan-date', loan.is_overdue && 'text-red')}>
                    <CalendarClock size={14} />
                    {loan.status === 'Menunggu Pengambilan'
                      ? `${loan.loan_days ? `Pilihan ${loan.loan_days} hari · ` : ''}Menunggu diambil di meja perpustakaan`
                      : `Jatuh tempo ${formatDate(loan.due_date)} · ${humanDays(loan.days_left)}${loan.loan_days ? ` (${loan.loan_days} hari)` : ''}`}
                  </div>
                  <div className="user-loan-actions">
                    {loan.status === 'Menunggu Pengambilan' ? (
                      <Btn
                        variant="ghost"
                        size="sm"
                        icon={X}
                        onClick={() => setConfirmAction({ type: 'booking', item: loan })}
                      >
                        Batalkan Booking
                      </Btn>
                    ) : (
                      <Link to="/katalog" className="btn btn-ghost btn-sm">
                        <BookOpen size={14} /> Lihat Koleksi
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="Tidak ada pinjaman aktif"
            description="Jelajahi katalog dan ajukan peminjaman buku yang kamu butuhkan."
            action={<Link to="/katalog" className="btn btn-primary btn-sm">Cari Buku</Link>}
          />
        )}
      </SectionCard>

      <div className="dash-grid dash-grid-two">
        <SectionCard
          title="Antrean Saya"
          subtitle="Menunggu buku dikembalikan"
          action={<Badge tone="amber">{queues.length} antrean</Badge>}
        >
          {queues.length ? (
            <div className="queue-list">
              {queues.map((entry) => (
                <div className="queue-row" key={entry.id}>
                  <span className="queue-position">#{entry.position}</span>
                  <div className="row-main">
                    <strong>{entry.title}</strong>
                    <span>
                      {entry.book_code} · sejak {formatDate(entry.created_at)}
                      {entry.loan_days ? ` · ${entry.loan_days} hari` : ''}
                    </span>
                  </div>
                  <Btn
                    variant="ghost"
                    size="xs"
                    icon={X}
                    onClick={() => setConfirmAction({ type: 'queue', item: entry })}
                  >
                    Batal
                  </Btn>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ListOrdered}
              title="Tidak ada antrean"
              description="Saat stok buku habis, kamu bisa masuk daftar antrean dari halaman detail buku."
            />
          )}
        </SectionCard>

        <SectionCard
          title="Riwayat Peminjaman"
          subtitle="Transaksi yang telah selesai"
          action={<Badge tone="gray">{history.length} transaksi</Badge>}
        >
          {history.length ? (
            <div className="history-list">
              {history.slice(0, 6).map((row) => (
                <div className="history-row" key={row.id}>
                  <span className={classNames('activity-dot', row.status === 'Dikembalikan' ? 'tone-green' : 'tone-gray')} />
                  <div className="row-main">
                    <strong>{row.title}</strong>
                    <span>
                      {row.status === 'Dikembalikan'
                        ? `Kembali ${formatDate(row.return_date)}`
                        : `Dibatalkan ${formatDate(row.requested_at)}`}
                    </span>
                  </div>
                  <div className="row-end">
                    {Number(row.fine_amount) > 0 ? (
                      <span className={row.fine_paid ? 'text-green' : 'text-red'}>
                        {formatRupiah(row.fine_amount)} {row.fine_paid ? '· lunas' : '· belum lunas'}
                      </span>
                    ) : null}
                    <StatusBadge status={row.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={RotateCcw}
              title="Belum ada riwayat"
              description="Riwayat pengembalian buku akan muncul di sini."
            />
          )}
        </SectionCard>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeAction}
        title={confirmCopy.title}
        message={confirmCopy.message}
        confirmLabel={confirmCopy.confirmLabel}
        danger
        loading={Boolean(busy)}
      />
    </>
  );
}

export default function Circulation() {
  const { user } = useAuth();
  return user.role === 'admin' ? <AdminCirculation /> : <UserCirculation />;
}
