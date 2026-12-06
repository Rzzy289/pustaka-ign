import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  LockKeyhole,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { getToken } from '../api';
import { useAuth } from '../auth';
import { Badge, Spinner } from './UI';
import { formatNumber } from '../utils';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

function PdfPage({ pdf, pageNumber, scale, watermark }) {
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 595, height: 842 });
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task = null;

    async function render() {
      setRendered(false);
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      setSize({ width: viewport.width, height: viewport.height });

      const context = canvas.getContext('2d', { alpha: false });
      task = page.render({
        canvasContext: context,
        viewport,
        transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null,
      });
      try {
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch (error) {
        if (error?.name !== 'RenderingCancelledException') {
          console.error(error);
        }
      }
    }

    render();
    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdf, pageNumber, scale]);

  return (
    <div
      className="pdf-page"
      style={{ width: Math.floor(size.width), height: Math.floor(size.height) }}
    >
      <canvas ref={canvasRef} />
      {!rendered ? (
        <div className="pdf-page-loading">
          <Spinner size={20} />
        </div>
      ) : null}
      <div className="pdf-watermark" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, index) => (
          <span key={index}>{watermark}</span>
        ))}
      </div>
    </div>
  );
}

export default function ReportViewer({ open, report, onClose }) {
  const { user } = useAuth();
  const [pdf, setPdf] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(() => {
    if (typeof window === 'undefined') return 1;
    const available = window.innerWidth - (window.innerWidth < 900 ? 36 : 150);
    return Math.min(1.35, Math.max(0.5, available / 595));
  });
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!open || !report) return undefined;
    let active = true;
    let loadedDoc = null;

    async function load() {
      setLoading(true);
      setError('');
      setPdf(null);
      setNumPages(0);
      setCurrentPage(1);
      setProgress(0);
      try {
        const response = await fetch(`/api/reports/${report.id}/file`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!response.ok) {
          let message = 'Gagal membuka berkas laporan.';
          try {
            const data = await response.json();
            message = data.message || message;
          } catch {
            // ignore
          }
          throw new Error(message);
        }
        const data = await response.arrayBuffer();
        const task = pdfjsLib.getDocument({ data });
        task.onProgress = ({ loaded, total }) => {
          if (total) setProgress(Math.round((loaded / total) * 100));
        };
        loadedDoc = await task.promise;
        if (!active) {
          loadedDoc.destroy();
          return;
        }
        setPdf(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        if (active) setError(err.message || 'Gagal membuka dokumen.');
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      loadedDoc?.destroy?.();
    };
  }, [open, report]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!pdf) return undefined;
    const container = document.querySelector('.viewer-scroll');
    if (!container) return undefined;
    const handleScroll = () => {
      const pages = container.querySelectorAll('.pdf-page');
      let nearest = 1;
      let minDistance = Infinity;
      pages.forEach((page, index) => {
        const distance = Math.abs(page.getBoundingClientRect().top - 110);
        if (distance < minDistance) {
          minDistance = distance;
          nearest = index + 1;
        }
      });
      setCurrentPage(nearest);
    };
    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [pdf]);

  function scrollToPage(pageNumber) {
    const container = document.querySelector('.viewer-scroll');
    const page = container?.querySelectorAll('.pdf-page')[(pageNumber || 1) - 1];
    page?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (!open || !report) return null;

  const watermark = `${user.identity_number} · ${user.full_name} · SMK IGN`;
  const zoomStep = 0.15;

  return createPortal(
    <div
      className="viewer-overlay"
      onContextMenu={(event) => event.preventDefault()}
      onCopy={(event) => event.preventDefault()}
    >
      <header className="viewer-topbar">
        <div className="viewer-title">
          <span className="viewer-icon"><FileText size={20} /></span>
          <div>
            <strong>{report.title}</strong>
            <span>{report.author_name} · {report.major} · {report.company_name}</span>
          </div>
        </div>

        <div className="viewer-controls">
          <div className="viewer-pager">
            <button type="button" onClick={() => scrollToPage(Math.max(1, currentPage - 1))} aria-label="Halaman sebelumnya">
              <ChevronLeft size={17} />
            </button>
            <span>{currentPage} / {numPages || '—'}</span>
            <button type="button" onClick={() => scrollToPage(Math.min(numPages || 1, currentPage + 1))} aria-label="Halaman berikutnya">
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="viewer-zoom">
            <button type="button" onClick={() => setScale((value) => Math.max(0.4, value - zoomStep))} aria-label="Perkecil">
              <Minus size={16} />
            </button>
            <span>{Math.round(scale * 100)}%</span>
            <button type="button" onClick={() => setScale((value) => Math.min(2.6, value + zoomStep))} aria-label="Perbesar">
              <Plus size={16} />
            </button>
          </div>
          <Badge tone="amber" className="viewer-protect">
            <LockKeyhole size={13} /> Terproteksi
          </Badge>
          <button type="button" className="viewer-close" onClick={onClose} aria-label="Tutup pembaca">
            <X size={20} />
          </button>
        </div>
      </header>

      <div className="viewer-meta-bar">
        <span>Dokumen ini dilindungi. Watermark identitas <strong>{user.full_name}</strong> ({user.identity_number}) ditampilkan pada setiap halaman.</span>
        <span>{formatNumber(report.views)} kali dibaca</span>
      </div>

      <div className="viewer-scroll" onContextMenu={(event) => event.preventDefault()}>
        {loading ? (
          <div className="viewer-loading">
            <Spinner size={28} />
            <strong>Menyiapkan dokumen…</strong>
            <span>{progress ? `${progress}%` : 'Menghubungkan ke repositori'}</span>
          </div>
        ) : error ? (
          <div className="viewer-error">
            <LockKeyhole size={28} />
            <strong>Tidak dapat membuka dokumen</strong>
            <span>{error}</span>
          </div>
        ) : pdf ? (
          <div className="pdf-pages">
            {Array.from({ length: numPages }).map((_, index) => (
              <PdfPage
                key={`${report.id}-${index + 1}-${scale}`}
                pdf={pdf}
                pageNumber={index + 1}
                scale={scale}
                watermark={watermark}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
