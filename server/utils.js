import fs from 'node:fs';
import { get, getSettings, getSetting } from './db.js';

export function formatDateLocal(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayStr() {
  return formatDateLocal(new Date());
}

export function addDays(dateStr, days) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + Number(days));
  return formatDateLocal(date);
}

export function diffDays(fromDate, toDate) {
  const from = new Date(`${fromDate}T00:00:00`);
  const to = new Date(`${toDate}T00:00:00`);
  return Math.round((to - from) / 86_400_000);
}

export function cleanString(value, maxLength = 500) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\u0000/g, '').trim().slice(0, maxLength);
}

export function toInt(value, fallback = 0) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : fallback;
}

export function toPositiveInt(value, fallback = 0) {
  const number = toInt(value, fallback);
  return number > 0 ? number : fallback;
}

export function isValidDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(`${value}T00:00:00`));
}

export function majorFromClass(classMajor) {
  const text = String(classMajor || '').toUpperCase();
  const known = [
    'RPL',
    'TKJ',
    'DKV',
    'AKL',
    'OTKP',
    'BDP',
    'MM',
    'TBSM',
    'TKRO',
    'TPM',
    'TITL',
    'TKI',
  ];
  return known.find((major) => new RegExp(`\\b${major}\\b`).test(text)) || '';
}

export function getEligibility(userId) {
  const settings = getSettings();
  const maxLoans = toPositiveInt(settings.max_loans, 2);
  const activeRow = get(
    `SELECT COUNT(*) AS total
       FROM borrowings
      WHERE user_id = ?
        AND status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')`,
    userId,
  );
  const overdueRow = get(
    `SELECT COUNT(*) AS total
       FROM borrowings
      WHERE user_id = ? AND status = 'Terlambat'`,
    userId,
  );
  const fineRow = get(
    `SELECT COALESCE(SUM(fine_amount), 0) AS total
       FROM borrowings
      WHERE user_id = ?
        AND status = 'Dikembalikan'
        AND fine_amount > 0
        AND fine_paid = 0`,
    userId,
  );

  const activeLoans = Number(activeRow?.total || 0);
  const overdue = Number(overdueRow?.total || 0);
  const unpaidFine = Number(fineRow?.total || 0);
  const reasons = [];

  if (activeLoans >= maxLoans) {
    reasons.push(`Kuota pinjam aktif sudah penuh (${activeLoans}/${maxLoans} buku).`);
  }
  if (overdue > 0) {
    reasons.push('Masih ada buku yang melewati jatuh tempo.');
  }
  if (unpaidFine > 0) {
    reasons.push('Masih ada denda yang belum dilunasi.');
  }

  return {
    activeLoans,
    maxLoans,
    overdue,
    unpaidFine,
    canBorrow: reasons.length === 0,
    reasons,
  };
}

export function ensureOverdueQueueCleanup() {
  // Placeholder for future queue expiry rules; kept intentionally simple for demo.
}

export function validateUploadedFile(file, kind) {
  if (!file) return { ok: false, message: 'File wajib diunggah.' };
  const buffer = Buffer.alloc(16);
  const fd = fs.openSync(file.path, 'r');
  try {
    fs.readSync(fd, buffer, 0, 16, 0);
  } finally {
    fs.closeSync(fd);
  }

  if (kind === 'pdf') {
    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return { ok: false, message: 'Berkas bukan PDF yang valid.' };
    }
    return { ok: true };
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, message: 'Sampul harus berupa JPG, PNG, atau WEBP yang valid.' };
  }
  return { ok: true };
}

export function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(headers, rows) {
  const lines = [headers.map(csvEscape).join(';')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(';'));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function fineRate() {
  return toPositiveInt(getSetting('fine_per_day', 1000), 1000);
}

export function loanPeriodDays() {
  return toPositiveInt(getSetting('loan_days', 7), 7);
}

export function parseRequestedLoanDays(value) {
  const defaultDays = loanPeriodDays();
  if (value === undefined || value === null || value === '') {
    return { days: defaultDays };
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 90) {
    return { error: 'Lama peminjaman harus antara 1 dan 90 hari.' };
  }
  return { days: num };
}
