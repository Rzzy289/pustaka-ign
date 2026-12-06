import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Info,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { classNames, initials, statusMeta } from '../utils';

export function Btn({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  className,
  children,
  loading = false,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={classNames('btn', `btn-${variant}`, `btn-${size}`, className)}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}

export function Badge({ tone = 'gray', children, dot = false, className }) {
  return (
    <span className={classNames('badge', `badge-${tone}`, className)}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const meta = statusMeta(status);
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

export function Avatar({ name, size = 'md', tone = 'green' }) {
  return (
    <span className={classNames('avatar', `avatar-${size}`, `avatar-${tone}`)}>
      {initials(name)}
    </span>
  );
}

export function Spinner({ size = 20 }) {
  return <Loader2 size={size} className="spin" aria-label="Memuat" />;
}

export function LoadingBlock({ label = 'Memuat data…', compact = false }) {
  return (
    <div className={classNames('loading-block', compact && 'loading-block-compact')}>
      <Spinner size={22} />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = BookOpen, title, description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="page-header">
      <div className="page-header-copy">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

const toneMap = {
  green: 'stat-green',
  amber: 'stat-amber',
  blue: 'stat-blue',
  red: 'stat-red',
  ink: 'stat-ink',
};

export function StatCard({ icon: Icon, label, value, hint, tone = 'green', onClick }) {
  return (
    <div
      className={classNames('stat-card', toneMap[tone] || 'stat-green', onClick && 'is-clickable')}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (event) => event.key === 'Enter' && onClick(event) : undefined}
    >
      <div className="stat-icon">{Icon ? <Icon size={20} /> : null}</div>
      <div className="stat-copy">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint ? <span className="stat-hint">{hint}</span> : null}
      </div>
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
  flush = false,
}) {
  return (
    <section className={classNames('section-card', className)}>
      {title || action ? (
        <header className="section-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {action ? <div className="section-action">{action}</div> : null}
        </header>
      ) : null}
      <div className={classNames('section-body', flush && 'section-body-flush', bodyClassName)}>
        {children}
      </div>
    </section>
  );
}

export function Field({ label, hint, htmlFor, required, children, className }) {
  return (
    <div className={classNames('field', className)}>
      {label ? (
        <label htmlFor={htmlFor}>
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = 'Cari…', className, onClear }) {
  return (
    <div className={classNames('search-field', className)}>
      <Search size={17} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          className="search-clear"
          aria-label="Hapus pencarian"
          onClick={() => (onClear ? onClear() : onChange(''))}
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  className,
  closeOnBackdrop = true,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    const timer = setTimeout(() => {
      const focusable = panelRef.current?.querySelector(
        'input, select, textarea, button:not(.modal-close)',
      );
      focusable?.focus?.();
    }, 80);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', handleKey);
      clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={panelRef}
        className={classNames('modal-panel', `modal-${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {title ? (
          <header className="modal-head">
            <div>
              <h2>{title}</h2>
              {subtitle ? <p>{subtitle}</p> : null}
            </div>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
              <X size={18} />
            </button>
          </header>
        ) : (
          <button type="button" className="modal-close modal-close-floating" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        )}
        <div className="modal-body">{children}</div>
        {footer ? <footer className="modal-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Konfirmasi',
  message,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  danger = false,
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Btn>
          <Btn variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Btn>
        </>
      }
    >
      <p className="confirm-message">{message}</p>
    </Modal>
  );
}

export function ProgressBar({ value, max = 100, tone = 'green', label }) {
  const percentage = Math.min(100, Math.round((Number(value) / Math.max(1, Number(max))) * 100));
  return (
    <div className="progress-wrap">
      {label ? (
        <div className="progress-label">
          <span>{label}</span>
          <span>{percentage}%</span>
        </div>
      ) : null}
      <div className="progress-track">
        <div className={classNames('progress-fill', `progress-${tone}`)} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

const ToastContext = createContext(null);

const toastIcons = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
  warning: AlertTriangle,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (message, tone = 'success', title) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((current) => [...current.slice(-3), { id, message, tone, title }]);
      const timer = setTimeout(() => dismiss(id), tone === 'error' ? 6500 : 4200);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss],
  );

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer);
  }, []);

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => {
          const Icon = toastIcons[toast.tone] || Info;
          return (
            <div key={toast.id} className={classNames('toast', `toast-${toast.tone}`)}>
              <Icon size={19} className="toast-icon" />
              <div className="toast-copy">
                {toast.title ? <strong>{toast.title}</strong> : null}
                <span>{toast.message}</span>
              </div>
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Tutup notifikasi">
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast harus dipakai di dalam ToastProvider');
  return context;
}
