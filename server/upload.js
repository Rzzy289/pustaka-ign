import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { COVER_DIR, REPORT_DIR, UPLOAD_DIR } from './db.js';

const coverMime = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    if (file.fieldname === 'cover') return cb(null, COVER_DIR);
    return cb(null, REPORT_DIR);
  },
  filename(req, file, cb) {
    const extension =
      file.fieldname === 'file' ? '.pdf' : coverMime.get(file.mimetype) || path.extname(file.originalname);
    cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
  },
});

function fileFilter(req, file, cb) {
  if (file.fieldname === 'file') {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Berkas laporan harus berupa PDF.'));
    }
    return cb(null, true);
  }
  if (file.fieldname === 'cover') {
    if (!coverMime.has(file.mimetype)) {
      return cb(new Error('Sampul harus berupa JPG, PNG, atau WEBP.'));
    }
    return cb(null, true);
  }
  return cb(new Error('Jenis unggahan tidak dikenali.'));
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 },
});

export function removeFileQuietly(filePath) {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch {
    // File may already be gone; ignore.
  }
}

export function removeUploadByRelativePath(relativePath) {
  if (!relativePath) return;
  const absolute = path.resolve(UPLOAD_DIR, relativePath);
  if (!absolute.startsWith(`${UPLOAD_DIR}${path.sep}`)) return;
  removeFileQuietly(absolute);
}
