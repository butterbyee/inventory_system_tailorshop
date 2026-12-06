import { backup } from 'node:sqlite';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function databaseBackup(db, temporaryRoot = tmpdir()) {
  const directory = await mkdtemp(join(temporaryRoot, 'jessy-apparel-backup-'));
  const path = join(directory, 'inventory.sqlite');
  try {
    // SQLite's online backup includes committed WAL data in a standalone file.
    await backup(db, path);
    return await readFile(path);
  } finally {
    for (const suffix of ['', '-wal', '-shm', '-journal']) await rm(path + suffix, { force: true });
    await rmdir(directory);
  }
}
