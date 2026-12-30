import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Gives a test its own SQLite file, so tests never touch the application's data. */
export async function createTempDatabase() {
  const directory = await mkdtemp(join(tmpdir(), 'lan-media-test-'));
  const file = join(directory, 'test.sqlite');
  let connection;
  return {
    file,
    query(sql, ...values) {
      connection ??= new DatabaseSync(file);
      return connection.prepare(sql).all(...values);
    },
    async remove() {
      connection?.close();
      await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}

export async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await exited;
}
