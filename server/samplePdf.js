import fs from 'node:fs';

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 54;

function ascii(text) {
  return String(text ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function pdfEscape(text) {
  return ascii(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text, maxChars) {
  const words = ascii(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function textLine(x, y, size, text, font = 'F1', color = '0 0 0') {
  return `${color} rg BT /${font} ${size} Tf ${x} ${y} Td (${pdfEscape(text)}) Tj ET`;
}

function coverPage(report) {
  const cmds = [];
  cmds.push('0.047 0.243 0.176 rg 0 0 595 842 re f');
  cmds.push('0.945 0.925 0.855 rg');
  cmds.push(textLine(MARGIN, 780, 10, 'SMK INFORMATIKA GLOBAL NUSANTARA', 'F2', '0.945 0.925 0.855'));
  cmds.push(textLine(MARGIN, 762, 8, 'PERPUSTAKAAN & REPOSITORI LAPORAN PKL', 'F1', '0.74 0.79 0.72'));

  cmds.push('0.85 0.47 0.16 rg 54 675 86 5 re f');
  cmds.push(textLine(MARGIN, 640, 11, 'LAPORAN PRAKTIK KERJA LAPANGAN', 'F2', '0.85 0.47 0.16'));

  const titleLines = wrapText(report.title, 34).slice(0, 4);
  let y = 590;
  for (const line of titleLines) {
    cmds.push(textLine(MARGIN, y, 27, line, 'F2', '1 0.99 0.96'));
    y -= 36;
  }

  cmds.push(textLine(MARGIN, y - 16, 11, 'Disusun oleh', 'F1', '0.74 0.79 0.72'));
  cmds.push(textLine(MARGIN, y - 36, 15, report.author_name, 'F2', '1 0.99 0.96'));

  cmds.push('0.945 0.925 0.855 rg 54 150 487 0.8 re f');
  cmds.push(textLine(MARGIN, 122, 9, 'KONSENTRASI KEAHLIAN', 'F1', '0.74 0.79 0.72'));
  cmds.push(textLine(MARGIN, 103, 12, report.major, 'F2', '1 0.99 0.96'));
  cmds.push(textLine(300, 122, 9, 'TAHUN AJARAN', 'F1', '0.74 0.79 0.72'));
  cmds.push(textLine(300, 103, 12, String(report.graduation_year), 'F2', '1 0.99 0.96'));
  cmds.push(textLine(MARGIN, 72, 9, `Tempat PKL: ${report.company_name}`, 'F1', '0.85 0.83 0.76'));
  return cmds.join('\n');
}

function bodyPage(report, pageNumber, sections) {
  const cmds = [];
  cmds.push('0.055 0.16 0.12 rg');
  cmds.push(textLine(MARGIN, 790, 8, 'LAPORAN PKL - SMK INFORMATIKA GLOBAL NUSANTARA', 'F2', '0.42 0.47 0.44'));
  cmds.push('0.86 0.84 0.78 rg 54 775 487 0.7 re f');

  let y = 738;
  for (const section of sections) {
    if (section.type === 'heading') {
      y -= 8;
      cmds.push(textLine(MARGIN, y, 14, section.text, 'F2', '0.055 0.28 0.2'));
      y -= 24;
    } else if (section.type === 'subheading') {
      y -= 3;
      cmds.push(textLine(MARGIN, y, 11, section.text, 'F2', '0.11 0.22 0.18'));
      y -= 19;
    } else {
      const lines = wrapText(section.text, 88);
      for (const line of lines) {
        if (y < 74) break;
        cmds.push(textLine(MARGIN, y, 10.2, line, 'F1', '0.14 0.18 0.16'));
        y -= 16;
      }
      y -= 8;
    }
  }

  cmds.push('0.86 0.84 0.78 rg 54 58 487 0.7 re f');
  cmds.push(textLine(MARGIN, 40, 8, `${report.title} | ${report.author_name}`, 'F1', '0.42 0.47 0.44'));
  cmds.push(textLine(500, 40, 8, String(pageNumber), 'F2', '0.42 0.47 0.44'));
  return cmds.join('\n');
}

export function buildReportPdf(report) {
  const abstract = ascii(report.abstract || 'Laporan ini membahas pelaksanaan Praktik Kerja Lapangan.').replace(/\s+/g, ' ');
  const company = report.company_name;
  const major = report.major;
  const supervisor = report.supervisor_name || 'guru pembimbing sekolah';

  const pages = [];
  pages.push(coverPage(report));

  pages.push(
    bodyPage(report, 2, [
      { type: 'heading', text: 'ABSTRAK' },
      { type: 'text', text: abstract },
      {
        type: 'text',
        text: `Kegiatan Praktik Kerja Lapangan dilaksanakan di ${company} sebagai bagian dari penyelesaian studi pada konsentrasi keahlian ${major}. Laporan ini memuat gambaran umum instansi, rangkaian kegiatan, hasil pekerjaan, serta refleksi kompetensi yang diperoleh selama pelaksanaan PKL.`,
      },
      {
        type: 'text',
        text: `Kata kunci: Praktik Kerja Lapangan, ${major}, ${company}, kompetensi keahlian.`,
      },
      { type: 'subheading', text: 'KATA PENGANTAR' },
      {
        type: 'text',
        text: `Puji syukur penulis panjatkan kepada Tuhan Yang Maha Esa karena laporan Praktik Kerja Lapangan ini dapat diselesaikan dengan baik. Penulis mengucapkan terima kasih kepada kepala sekolah, ${supervisor}, pembimbing industri, serta seluruh pihak di ${company} yang telah memberikan bimbingan dan kesempatan belajar.`,
      },
      {
        type: 'text',
        text: 'Penulis menyadari bahwa laporan ini masih memiliki kekurangan. Oleh karena itu, saran dan masukan yang membangun sangat diharapkan demi perbaikan pada penulisan berikutnya.',
      },
    ]),
  );

  pages.push(
    bodyPage(report, 3, [
      { type: 'heading', text: 'BAB I PENDAHULUAN' },
      { type: 'subheading', text: '1.1 Latar Belakang' },
      {
        type: 'text',
        text: `Praktik Kerja Lapangan merupakan mata pelajaran yang menghubungkan kompetensi yang dipelajari di sekolah dengan kebutuhan dunia kerja. Melalui kegiatan ini, siswa memperoleh pengalaman langsung mengenai budaya kerja, proses produksi, serta penyelesaian masalah nyata di ${company}.`,
      },
      {
        type: 'text',
        text: `Sebagai siswa konsentrasi keahlian ${major}, penulis memilih ${company} karena bidang usaha instansi tersebut relevan dengan kompetensi yang sedang ditempuh. Kesesuaian ini memungkinkan penulis menerapkan materi pembelajaran sekaligus memetakan kemampuan yang masih perlu dikembangkan.`,
      },
      { type: 'subheading', text: '1.2 Tujuan PKL' },
      {
        type: 'text',
        text: 'Tujuan pelaksanaan PKL antara lain: (1) memperoleh pengalaman kerja yang sesuai dengan kompetensi keahlian; (2) menerapkan pengetahuan dan keterampilan yang telah dipelajari di sekolah; (3) memahami budaya kerja, disiplin, dan tanggung jawab profesi; serta (4) menyusun laporan sebagai dokumentasi hasil kegiatan.',
      },
      { type: 'subheading', text: '1.3 Manfaat PKL' },
      {
        type: 'text',
        text: 'Manfaat yang diperoleh penulis meliputi penguatan kompetensi teknis, peningkatan kemampuan komunikasi dan kerja sama tim, serta pemahaman mengenai standar kerja yang berlaku di industri. Bagi sekolah, kegiatan ini menjadi sarana evaluasi keselarasan kurikulum dengan kebutuhan dunia kerja.',
      },
    ]),
  );

  pages.push(
    bodyPage(report, 4, [
      { type: 'heading', text: 'BAB II GAMBARAN UMUM INSTANSI' },
      { type: 'subheading', text: '2.1 Profil Instansi' },
      {
        type: 'text',
        text: `${company} merupakan instansi yang bergerak pada bidang ${report.company_field || 'teknologi dan layanan profesional'}. Dalam kegiatan PKL, penulis ditempatkan pada unit kerja yang menangani proses ${report.company_field || 'operasional dan pengembangan layanan'} sesuai arahan pembimbing lapangan.`,
      },
      { type: 'subheading', text: '2.2 Struktur Organisasi' },
      {
        type: 'text',
        text: 'Struktur organisasi instansi terdiri atas pimpinan, unit operasional, unit pendukung, dan staf pelaksana. Setiap unit memiliki tanggung jawab yang saling berkaitan sehingga komunikasi antarbagian menjadi bagian penting dalam penyelesaian pekerjaan.',
      },
      { type: 'subheading', text: '2.3 Budaya dan Standar Kerja' },
      {
        type: 'text',
        text: `Selama melaksanakan PKL, penulis mengikuti jam kerja, prosedur keselamatan, serta standar kualitas yang diterapkan oleh ${company}. Pembimbing lapangan memberikan arahan sebelum pekerjaan dimulai dan melakukan pemeriksaan hasil sebelum diserahkan kepada pengguna.`,
      },
    ]),
  );

  pages.push(
    bodyPage(report, 5, [
      { type: 'heading', text: 'BAB III PELAKSANAAN KEGIATAN PKL' },
      { type: 'subheading', text: '3.1 Tahapan Pelaksanaan' },
      {
        type: 'text',
        text: 'Kegiatan PKL dimulai dengan pengenalan lingkungan kerja, aturan keselamatan, serta perkenalan dengan pembimbing lapangan. Setelah itu, penulis memperoleh tugas bertahap mulai dari pengamatan proses, asistensi pekerjaan, hingga pengerjaan tugas mandiri dengan pengawasan.',
      },
      { type: 'subheading', text: '3.2 Aktivitas dan Hasil Kerja' },
      {
        type: 'text',
        text: `Penulis terlibat dalam pekerjaan pada bidang ${report.company_field || major}, antara lain membantu penyusunan kebutuhan pengguna, mengerjakan dokumen teknis, melakukan pemeriksaan hasil, serta mendokumentasikan setiap perubahan. Setiap pekerjaan dicatat pada jurnal harian dan dievaluasi bersama pembimbing.`,
      },
      {
        type: 'text',
        text: 'Hasil kerja disusun berdasarkan tenggat yang disepakati. Kendala yang muncul didiskusikan dengan pembimbing, kemudian diselesaikan melalui penyesuaian prioritas, pemeriksaan ulang, dan koordinasi dengan anggota tim lain.',
      },
      { type: 'subheading', text: '3.3 Refleksi dan Kesimpulan' },
      {
        type: 'text',
        text: `Pelaksanaan PKL di ${company} memberikan pengalaman berharga bagi penulis. Kompetensi teknis, kedisiplinan, komunikasi, dan kemampuan bekerja dalam tim berkembang melalui tugas-tugas yang diberikan. Penulis menyimpulkan bahwa keselarasan kompetensi sekolah dengan kebutuhan industri perlu terus dijaga melalui pembelajaran berkelanjutan.`,
      },
      {
        type: 'text',
        text: 'Laporan ini diharapkan dapat menjadi rujukan bagi siswa lain yang akan melaksanakan PKL, khususnya pada instansi dengan bidang kerja yang serupa.',
      },
    ]),
  );

  return assemblePdf(pages);
}

function assemblePdf(pageContents) {
  const objects = [];
  const fontRegular = 3;
  const fontBold = 4;

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '';
  objects[fontRegular] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[fontBold] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  const kids = [];
  pageContents.forEach((content, index) => {
    const pageObj = 5 + index * 2;
    const contentObj = pageObj + 1;
    kids.push(`${pageObj} 0 R`);
    objects[pageObj] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> ` +
      `/Contents ${contentObj} 0 R >>`;
    const body = Buffer.from(content, 'latin1');
    objects[contentObj] = `<< /Length ${body.length} >>\nstream\n${content}\nendstream`;
  });

  objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageContents.length} >>`;

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [];
  for (let i = 1; i < objects.length; i += 1) {
    if (objects[i] === undefined) continue;
    offsets[i] = Buffer.byteLength(pdf, 'latin1');
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  const totalObjects = objects.length;
  pdf += `xref\n0 ${totalObjects}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < totalObjects; i += 1) {
    pdf += `${String(offsets[i] || 0).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

export function writeSampleReportPdf(filePath, report) {
  fs.writeFileSync(filePath, buildReportPdf(report));
}
