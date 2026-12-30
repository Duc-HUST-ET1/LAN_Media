import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Database } from '../../backend/dist/core/database/Database.js';
import { isDatabaseUnavailable, isUniqueViolation } from '../../backend/dist/core/database/DatabaseErrors.js';
import { runMigrations } from '../../backend/dist/core/database/MigrationRunner.js';
import { ConversationRepository } from '../../backend/dist/repositories/ConversationRepository.js';
import { DeviceRepository } from '../../backend/dist/repositories/DeviceRepository.js';
import { MessageRepository } from '../../backend/dist/repositories/MessageRepository.js';
import { SessionRepository } from '../../backend/dist/repositories/SessionRepository.js';
import { UserRepository } from '../../backend/dist/repositories/UserRepository.js';

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), 'lan-media-unit-'));
  const database = new Database(join(directory, 'nested', 'test.sqlite'));
  t.after(async () => { await database.close(); await rm(directory, { recursive: true, force: true }); });
  await runMigrations(database);
  const users = new UserRepository(database);
  const user = (username, displayName = username) => users.createUser({ username, email: `${username}@example.test`, passwordHash: 'x', displayName });
  return { directory, database, users, user };
}

test('migrations run once and data survives reopening the file', async (t) => {
  const { database, users, user } = await setup(t);
  const alice = await user('alice');
  await database.close();
  await runMigrations(database);
  assert.equal((await users.findById(alice.id)).username, 'alice');
  assert.equal(alice.createdAt, new Date(alice.createdAt).toISOString());
});

test('duplicate accounts and unusable files are reported as distinct errors', async (t) => {
  const { directory, user } = await setup(t);
  await user('alice');
  await assert.rejects(user('ALICE'), (error) => isUniqueViolation(error) && !isDatabaseUnavailable(error));
  const broken = join(directory, 'broken.sqlite');
  await writeFile(broken, 'not a database '.repeat(100));
  await assert.rejects(new Database(broken).ping(), isDatabaseUnavailable);
});

test('contacts are sorted in Vietnamese order', async (t) => {
  const { users, user } = await setup(t);
  for (const [index, name] of ['Đức', 'an', 'Em', 'Dũng', 'Ánh'].entries()) await user(`user${index}`, name);
  assert.deepEqual((await users.listPublic()).map((item) => item.displayName), ['an', 'Ánh', 'Dũng', 'Đức', 'Em']);
});

test('expired and revoked sessions are rejected', async (t) => {
  const { database, user } = await setup(t);
  const alice = await user('alice');
  const sessions = new SessionRepository(database);
  await sessions.createSession(alice.id, 'active', new Date(Date.now() + 60_000));
  await sessions.createSession(alice.id, 'expired', new Date(Date.now() - 1));
  assert.equal((await sessions.findSessionIdentity('active')).user.id, alice.id);
  assert.equal(await sessions.findSessionIdentity('expired'), null);
  await sessions.revokeSession('active');
  assert.equal(await sessions.findSessionIdentity('active'), null);
  assert.equal(await sessions.deleteExpiredSessions(), 1);
});

test('a device ID owned by another user is not taken over', async (t) => {
  const { database, user } = await setup(t);
  const [alice, bob] = [await user('alice'), await user('bob')];
  const devices = new DeviceRepository(database);
  const input = { id: crypto.randomUUID(), name: 'Laptop', deviceType: 'browser', browserInfo: null };
  assert.equal(await devices.touchDevice({ ...input, userId: alice.id }), input.id);
  assert.equal(await devices.touchDevice({ ...input, userId: alice.id }), input.id);
  assert.notEqual(await devices.touchDevice({ ...input, userId: bob.id }), input.id);
  assert.equal((await devices.list(alice.id)).length, 1);
});

test('messages sent in the same millisecond keep their order, and paging and conversation order work', async (t) => {
  const { database, user } = await setup(t);
  const [alice, bob] = [await user('alice'), await user('bob')];
  const conversations = new ConversationRepository(database);
  const messages = new MessageRepository(database);
  const direct = await conversations.createOrFindDirect(alice.id, bob.id);
  const group = await conversations.createGroup(alice.id, 'Nhóm', [bob.id]);
  const sent = [];
  for (let index = 0; index < 50; index += 1) sent.push((await messages.create(direct.id, alice.id, `tin ${index}`)).content);
  assert.deepEqual((await messages.list(direct.id, 100)).map((item) => item.content), sent);
  assert.deepEqual((await messages.list(direct.id, 3)).map((item) => item.content), sent.slice(-3));
  assert.equal((await messages.list(direct.id, 10, '2000-01-01T00:00:00Z')).length, 0);
  await messages.create(group.id, bob.id, 'mới nhất');
  assert.equal((await conversations.listForUser(alice.id))[0].id, group.id);
  await conversations.removeMember(group.id, bob.id);
  assert.equal(await conversations.isMember(group.id, bob.id), false);
  await conversations.addMembers(group.id, [bob.id]);
  assert.equal(await conversations.isMember(group.id, bob.id), true);
});
