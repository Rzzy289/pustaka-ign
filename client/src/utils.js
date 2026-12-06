import { useEffect, useState } from 'react';

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}

export function parseDate(value) {
  if (!value) return null;
  const raw = String(value).replace(' ', 'T');
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, { month = 'short', year = true } = {}) {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month,
    ...(year ? { year: 'numeric' } : {}),
  });
}

export function formatDateLong(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString('id-ID')}`;
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('id-ID');
}

export function humanDays(days) {
  if (days === null || days === undefined) return '—';
  if (days === 0) return 'Hari ini';
  if (days > 0) return `${days} hari lagi`;
  return `${Math.abs(days)} hari terlambat`;
}

export const STATUS_META = {
  'Menunggu Pengambilan': { tone: 'amber', label: 'Menunggu Pengambilan' },
  Dipinjam: { tone: 'blue', label: 'Dipinjam' },
  Terlambat: { tone: 'red', label: 'Terlambat' },
  Dikembalikan: { tone: 'green', label: 'Dikembalikan' },
  Dibatalkan: { tone: 'gray', label: 'Dibatalkan' },
  Menunggu: { tone: 'amber', label: 'Menunggu' },
  Tersedia: { tone: 'green', label: 'Tersedia' },
  Habis: { tone: 'red', label: 'Habis' },
};

export function statusMeta(status) {
  return STATUS_META[status] || { tone: 'gray', label: status || '—' };
}

export function roleLabel(role) {
  if (role === 'admin') return 'Admin / Pustakawan';
  if (role === 'guru') return 'Guru';
  return 'Siswa';
}

export function roleShort(role) {
  if (role === 'admin') return 'Admin';
  if (role === 'guru') return 'Guru';
  return 'Siswa';
}

export function initials(name) {
  const parts = String(name || '?')
    .replace(/[^\p{L}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function useDebounce(value, delay = 320) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function coverTone(category) {
  const tones = {
    'Kejuruan IT': 'emerald',
    'Buku Pelajaran': 'navy',
    Fiksi: 'wine',
    Referensi: 'umber',
    Umum: 'slate',
  };
  return tones[category] || 'emerald';
}
