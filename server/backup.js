import { createBackup } from './db.js';

const backup = createBackup();
console.log(`Backup database berhasil dibuat.`);
console.log(`- File : ${backup.filename}`);
console.log(`- Ukuran: ${(backup.size / 1024).toFixed(1)} KB`);
