import 'dotenv/config';
import mysql from 'mysql2/promise';
import { resolve, relative, isAbsolute } from 'node:path';
import { unlink } from 'node:fs/promises';

/** Remove only the exact, randomly named accounts created by this UI run. */
export async function cleanupLiveAccounts(names) {
  if (!names.length || names.some(name => !/^ui_[ab]_[0-9a-f]{8}$/.test(name))) throw new Error('Unexpected UI test account names.');
  const database = await mysql.createConnection({ host: process.env.DB_HOST ?? '127.0.0.1', port: Number(process.env.DB_PORT ?? 3306), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  try {
    const placeholders = names.map(() => '?').join(',');
    const [owned] = await database.execute('SELECT id, username, email, display_name FROM users WHERE username IN (' + placeholders + ')', names);
    for (const row of owned) {
      if (row.email !== row.username + '@example.test' || !row.display_name.startsWith('Kiểm tra ')) throw new Error('UI cleanup refused an account outside the test fixture.');
      const [uploaded] = await database.execute('SELECT storage_path FROM files WHERE owner_id=?', [row.id]);
      await database.execute('DELETE FROM calls WHERE caller_id=? OR callee_id=?', [row.id, row.id]);
      await database.execute('DELETE FROM conversations WHERE created_by=?', [row.id]);
      await database.execute('DELETE FROM users WHERE id=?', [row.id]);
      const uploadRoot = resolve(process.env.UPLOAD_DIR ?? './uploads');
      for (const file of uploaded) {
        const filePath = resolve(file.storage_path), within = relative(uploadRoot, filePath);
        if (within && !within.startsWith('..') && !isAbsolute(within)) await unlink(filePath).catch(() => {});
      }
    }
  } finally { await database.end(); }
}
