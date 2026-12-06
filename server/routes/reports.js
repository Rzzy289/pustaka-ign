import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { all, get, run, UPLOAD_DIR } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { removeFileQuietly, upload } from '../upload.js';
import { cleanString, toInt, validateUploadedFile } from '../utils.js';

const router = express.Router();
router.use(authRequired);

function parseReport(body, existing = null) {
  const title = cleanString(body.title ?? existing?.title, 240);
  const authorName = cleanString(body.author_name ?? existing?.author_name, 120);
  const graduationYear = toInt(body.graduation_year ?? existing?.graduation_year, 0);
  const major = cleanString(body.major ?? existing?.major, 30).toUpperCase();
  const companyName = cleanString(body.company_name ?? existing?.company_name, 160);
  const companyField = cleanString(body.company_field ?? existing?.company_field, 100);
  const supervisorName = cleanString(body.supervisor_name ?? existing?.supervisor_name, 120);
  const abstract = cleanString(body.abstract ?? existing?.abstract, 4000);

  if (title.length < 5) return { error: 'Judul laporan minimal 5 karakter.' };
  if (authorName.length < 2) return { error: 'Nama penyusun minimal 2 karakter.' };
  if (graduationYear < 2000 || graduationYear > 2100) {
    return { error: 'Tahun angkatan tidak valid.' };
  }
  if (!major) return { error: 'Kompetensi keahlian wajib diisi.' };
  if (companyName.length < 2) return { error: 'Nama perusahaan/instansi wajib diisi.' };
  if (abstract.length < 20) return { error: 'Abstrak minimal 20 karakter.' };

  return {
    data: {
      title,
      authorName,
      graduationYear,
      major,
      companyName,
      companyField,
      supervisorName,
      abstract,
    },
  };
}

function absoluteReportPath(relativePath) {
  const absolute = path.resolve(UPLOAD_DIR, relativePath);
  if (!absolute.startsWith(`${path.resolve(UPLOAD_DIR)}${path.sep}`)) return null;
  return absolute;
}

router.get('/meta', (req, res) => {
  const majors = all('SELECT DISTINCT major FROM pkl_reports ORDER BY major').map((r) => r.major);
  const companies = all(
    'SELECT DISTINCT company_name FROM pkl_reports ORDER BY company_name',
  ).map((r) => r.company_name);
  const fields = all(
    "SELECT DISTINCT company_field FROM pkl_reports WHERE company_field IS NOT NULL AND company_field <> '' ORDER BY company_field",
  ).map((r) => r.company_field);
  const years = all(
    'SELECT DISTINCT graduation_year FROM pkl_reports ORDER BY graduation_year DESC',
  ).map((r) => r.graduation_year);
  const totals = get(
    'SELECT COUNT(*) AS reports, COALESCE(SUM(views), 0) AS views FROM pkl_reports',
  );
  res.json({
    majors,
    companies,
    fields,
    years,
    stats: {
      reports: Number(totals.reports || 0),
      views: Number(totals.views || 0),
      majors: majors.length,
      companies: companies.length,
    },
  });
});

router.get('/', (req, res) => {
  const search = cleanString(req.query.search, 120);
  const major = cleanString(req.query.major, 30);
  const company = cleanString(req.query.company, 160);
  const field = cleanString(req.query.field, 100);
  const year = toInt(req.query.year, 0);

  const conditions = [];
  const params = [];
  if (search) {
    conditions.push(
      '(r.title LIKE ? OR r.author_name LIKE ? OR r.abstract LIKE ? OR r.company_name LIKE ? OR r.company_field LIKE ? OR r.supervisor_name LIKE ?)',
    );
    const term = `%${search}%`;
    params.push(term, term, term, term, term, term);
  }
  if (major) {
    conditions.push('r.major = ?');
    params.push(major);
  }
  if (company) {
    conditions.push('r.company_name = ?');
    params.push(company);
  }
  if (field) {
    conditions.push('r.company_field = ?');
    params.push(field);
  }
  if (year > 0) {
    conditions.push('r.graduation_year = ?');
    params.push(year);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const reports = all(
    `SELECT r.*, u.full_name AS uploaded_by_name
       FROM pkl_reports r
       LEFT JOIN users u ON u.id = r.uploaded_by
       ${where}
      ORDER BY r.graduation_year DESC, r.created_at DESC`,
    ...params,
  );
  res.json({ reports });
});

router.get('/:id/file', (req, res) => {
  const id = Number(req.params.id);
  const report = get('SELECT * FROM pkl_reports WHERE id = ?', id);
  if (!report) return res.status(404).json({ message: 'Laporan tidak ditemukan.' });

  const absolute = absoluteReportPath(report.file_path);
  if (!absolute || !fs.existsSync(absolute)) {
    return res.status(404).json({ message: 'Berkas PDF tidak ditemukan di server.' });
  }

  run('UPDATE pkl_reports SET views = views + 1 WHERE id = ?', id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${cleanString(report.major, 10)}-laporan-pkl-${id}.pdf"`,
  );
  return res.sendFile(absolute);
});

router.post('/', adminOnly, upload.single('file'), (req, res) => {
  const payload = parseReport(req.body);
  if (payload.error) {
    if (req.file) removeFileQuietly(req.file.path);
    return res.status(400).json({ message: payload.error });
  }
  if (!req.file) {
    return res.status(400).json({ message: 'Berkas PDF laporan wajib diunggah.' });
  }
  const validation = validateUploadedFile(req.file, 'pdf');
  if (!validation.ok) {
    removeFileQuietly(req.file.path);
    return res.status(400).json({ message: validation.message });
  }

  const { data } = payload;
  const result = run(
    `INSERT INTO pkl_reports
      (title, author_name, graduation_year, major, company_name, company_field,
       supervisor_name, abstract, file_path, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    data.title,
    data.authorName,
    data.graduationYear,
    data.major,
    data.companyName,
    data.companyField,
    data.supervisorName,
    data.abstract,
    `reports/${req.file.filename}`,
    req.user.id,
  );

  return res.status(201).json({
    message: 'Laporan PKL berhasil diunggah.',
    id: Number(result.lastInsertRowid),
  });
});

router.put('/:id', adminOnly, upload.single('file'), (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM pkl_reports WHERE id = ?', id);
  if (!existing) {
    if (req.file) removeFileQuietly(req.file.path);
    return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
  }

  const payload = parseReport(req.body, existing);
  if (payload.error) {
    if (req.file) removeFileQuietly(req.file.path);
    return res.status(400).json({ message: payload.error });
  }

  let filePath = existing.file_path;
  if (req.file) {
    const validation = validateUploadedFile(req.file, 'pdf');
    if (!validation.ok) {
      removeFileQuietly(req.file.path);
      return res.status(400).json({ message: validation.message });
    }
    filePath = `reports/${req.file.filename}`;
  }

  const { data } = payload;
  run(
    `UPDATE pkl_reports
        SET title = ?, author_name = ?, graduation_year = ?, major = ?, company_name = ?,
            company_field = ?, supervisor_name = ?, abstract = ?, file_path = ?
      WHERE id = ?`,
    data.title,
    data.authorName,
    data.graduationYear,
    data.major,
    data.companyName,
    data.companyField,
    data.supervisorName,
    data.abstract,
    filePath,
    id,
  );

  if (req.file && existing.file_path !== filePath) {
    const oldAbsolute = absoluteReportPath(existing.file_path);
    if (oldAbsolute) removeFileQuietly(oldAbsolute);
  }

  return res.json({ message: 'Data laporan PKL berhasil diperbarui.' });
});

router.delete('/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const report = get('SELECT * FROM pkl_reports WHERE id = ?', id);
  if (!report) return res.status(404).json({ message: 'Laporan tidak ditemukan.' });

  run('DELETE FROM pkl_reports WHERE id = ?', id);
  const absolute = absoluteReportPath(report.file_path);
  if (absolute) removeFileQuietly(absolute);
  return res.json({ message: 'Laporan PKL berhasil dihapus.' });
});

export default router;
