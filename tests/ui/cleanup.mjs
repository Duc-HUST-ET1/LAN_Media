import 'dotenv/config';
import { DatabaseSync } from 'node:sqlite';
import { resolve, relative, isAbsolute } from 'node:path';
import { unlink } from 'node:fs/promises';

/** Remove only the exact, randomly named accounts created by this UI run. */
export async function cleanupLiveAccounts(names) {
  if (!names.length || names.some(name => !/^ui_[ab]_[0-9a-f]{8}$/.test(name))) throw new Error('Unexpected UI test account names.');
  const database = new DatabaseSync(resolve(process.env.DB_FILE?.trim() || './data/lan_media.sqlite'));
  try {
    database.exec('PRAGMA busy_timeout = 5000');
    const placeholders = names.map(() => '?').join(',');
    const owned = database.prepare('SELECT id, username, email, display_name FROM users WHERE username IN (' + placeholders + ')').all(...names);
    for (const row of owned) if (row.email !== row.username + '@example.test' || !row.display_name.startsWith('Kiểm tra ')) throw new Error('UI cleanup refused an account outside the test fixture.');
    const ids = owned.map(row => row.id);
    if (!ids.length) return;
    const marks = ids.map(() => '?').join(',');
    const uploaded = database.prepare('SELECT storage_path FROM files WHERE owner_id IN (' + marks + ')').all(...ids);
    database.prepare('DELETE FROM calls WHERE caller_id IN (' + marks + ') OR callee_id IN (' + marks + ')').run(...ids, ...ids);
    database.prepare('DELETE FROM conversations WHERE created_by IN (' + marks + ')').run(...ids);
    database.prepare('DELETE FROM users WHERE id IN (' + marks + ')').run(...ids);
    const uploadRoot = resolve(process.env.UPLOAD_DIR ?? './uploads');
    for (const file of uploaded) {
      const filePath = resolve(file.storage_path), within = relative(uploadRoot, filePath);
      if (within && !within.startsWith('..') && !isAbsolute(within)) await unlink(filePath).catch(() => {});
    }
  } finally { database.close(); }
}
