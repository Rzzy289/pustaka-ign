import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Eye,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import ReportViewer from '../components/ReportViewer';
import ReportFormModal from '../components/ReportFormModal';
import {
  Badge,
  Btn,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  PageHeader,
  SearchField,
  useToast,
} from '../components/UI';
import { classNames, formatNumber, useDebounce } from '../utils';

export default function Reports() {
  const { user } = useAuth();
  const { push } = useToast();
  const isAdmin = user.role === 'admin';
  const [searchParams, setSearchParams] = useSearchParams();

  const [meta, setMeta] = useState({ majors: [], companies: [], fields: [], years: [], stats: {} });
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [major, setMajor] = useState('');
  const [company, setCompany] = useState('');
  const [field, setField] = useState('');
  const [year, setYear] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [viewerReport, setViewerReport] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      setMeta(await api('/reports/meta'));
    } catch {
      // non-critical
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (major) params.set('major', major);
      if (company) params.set('company', company);
      if (field) params.set('field', field);
      if (year) params.set('year', year);
      const result = await api(`/reports?${params.toString()}`);
      setReports(result.reports);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, major, company, field, year, push]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    const openId = Number(searchParams.get('open'));
    if (openId) {
      api(`/reports`)
        .then((result) => {
          const found = result.reports.find((item) => item.id === openId);
          if (found) setViewerReport(found);
        })
        .catch(() => {});
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await api(`/reports/${deleteTarget.id}`, { method: 'DELETE' });
      push(result.message, 'success');
      setDeleteTarget(null);
      await Promise.all([loadReports(), loadMeta()]);
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function refresh() {
    loadReports();
    loadMeta();
  }

  function openCreate() {
    setEditingReport(null);
    setFormOpen(true);
  }

  function openEdit(report) {
    setViewerReport(null);
    setEditingReport(report);
    setFormOpen(true);
  }

  function clearFilters() {
    setSearch('');
    setMajor('');
    setCompany('');
    setField('');
    setYear('');
  }

  const hasFilters = Boolean(search || major || company || field || year);
  const activeFilterCount = [major, company, field, year].filter(Boolean).length;

  function handleOpen(report) {
    setViewerReport(report);
    setReports((current) =>
      current.map((item) => (item.id === report.id ? { ...item, views: item.views + 1 } : item)),
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Repositori Sekolah"
        title="Rujukan Laporan PKL"
        description={
          meta.stats?.reports
            ? `${formatNumber(meta.stats.reports)} laporan dari ${meta.stats.companies} instansi · ${formatNumber(meta.stats.views)} kali dibaca.`
            : 'Kumpulan laporan Praktik Kerja Lapangan siswa sebagai referensi.'
        }
        actions={
          isAdmin ? (
            <Btn icon={Plus} onClick={openCreate}>Unggah Laporan</Btn>
          ) : (
            <Badge tone="amber" dot>{meta.stats?.majors || 0} jurusan</Badge>
          )
        }
      />

      <div className="catalog-toolbar">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Cari judul, penulis, perusahaan, atau abstrak…"
          className="catalog-search"
        />
        <Btn
          variant={showFilters ? 'primary' : 'secondary'}
          icon={SlidersHorizontal}
          onClick={() => setShowFilters((value) => !value)}
        >
          Filter
          {activeFilterCount ? <span className="filter-count">{activeFilterCount}</span> : null}
        </Btn>
        {hasFilters ? (
          <Btn variant="ghost" size="sm" icon={X} onClick={clearFilters}>Reset</Btn>
        ) : null}
      </div>

      {showFilters ? (
        <div className="filter-panel">
          <div className="filter-grid">
            <label className="filter-field">
              <span>Jurusan</span>
              <select value={major} onChange={(event) => setMajor(event.target.value)}>
                <option value="">Semua jurusan</option>
                {meta.majors.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              <span>Instansi</span>
              <select value={company} onChange={(event) => setCompany(event.target.value)}>
                <option value="">Semua instansi</option>
                {meta.companies.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              <span>Bidang</span>
              <select value={field} onChange={(event) => setField(event.target.value)}>
                <option value="">Semua bidang</option>
                {meta.fields.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="filter-field">
              <span>Tahun</span>
              <select value={year} onChange={(event) => setYear(event.target.value)}>
                <option value="">Semua tahun</option>
                {meta.years.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ) : null}

      <div className="category-chips">
        <button
          type="button"
          className={classNames('chip', !major && 'active')}
          onClick={() => setMajor('')}
        >
          Semua Jurusan
          <span>{meta.stats?.reports || 0}</span>
        </button>
        {meta.majors.map((item) => (
          <button
            type="button"
            key={item}
            className={classNames('chip', major === item && 'active')}
            onClick={() => setMajor(major === item ? '' : item)}
          >
            {item}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock label="Menelusuri repositori laporan…" />
      ) : reports.length ? (
        <>
          <div className="result-line">
            <span>Menampilkan <strong>{reports.length}</strong> laporan</span>
            {debouncedSearch ? <span>Hasil pencarian “{debouncedSearch}”</span> : null}
          </div>
          <div className="report-grid">
            {reports.map((report) => (
              <article className="report-card" key={report.id}>
                <div className="report-card-top">
                  <span className="report-doc"><FileText size={22} /></span>
                  <div className="report-tags">
                    <Badge tone="amber">{report.major}</Badge>
                    <Badge tone="gray">{report.graduation_year}</Badge>
                  </div>
                </div>
                <h3>
                  <button type="button" onClick={() => handleOpen(report)}>{report.title}</button>
                </h3>
                <p className="report-author">
                  <GraduationCap size={14} /> {report.author_name}
                </p>
                <p className="report-abstract">{report.abstract}</p>
                <div className="report-meta">
                  <span><Building2 size={14} /> {report.company_name}</span>
                  {report.company_field ? <span className="muted">{report.company_field}</span> : null}
                </div>
                <div className="report-card-foot">
                  <span className="report-views"><Eye size={14} /> {formatNumber(report.views)} dibaca</span>
                  <div className="report-actions">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit laporan"
                          onClick={() => openEdit(report)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Hapus laporan"
                          onClick={() => setDeleteTarget(report)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    ) : null}
                    <Btn size="sm" onClick={() => handleOpen(report)}>
                      <FileText size={14} /> Baca PDF
                    </Btn>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          icon={Search}
          title="Laporan tidak ditemukan"
          description={
            hasFilters
              ? 'Coba ubah kata kunci atau kombinasi filter pencarian.'
              : 'Repositori laporan PKL belum memiliki dokumen.'
          }
          action={hasFilters ? <Btn variant="secondary" onClick={clearFilters}>Hapus Filter</Btn> : null}
        />
      )}

      <ReportViewer open={Boolean(viewerReport)} report={viewerReport} onClose={() => setViewerReport(null)} />

      <ReportFormModal
        open={formOpen}
        report={editingReport}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        danger
        title="Hapus laporan PKL?"
        message={deleteTarget ? `“${deleteTarget.title}” beserta berkas PDF-nya akan dihapus permanen.` : ''}
        confirmLabel="Hapus Laporan"
      />
    </>
  );
}
