import { randomUUID } from 'node:crypto';
import { sqlNow, type Database } from '../core/database/Database.js';
import type { User, UserRole } from '../models/User.js';

interface SessionUserRow {
  id: string;
  username: string;
  email: string;
  display_name: string;
  avatar: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

function toUser(row: SessionUserRow): User {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    avatar: row.avatar,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SessionRepository {
  constructor(private readonly database: Database) {}

  async createSession(userId: string, tokenHash: string, expiresAt: Date, deviceId?: string): Promise<string> {
    const id = randomUUID();
    await this.database.execute(
      'INSERT INTO sessions (id, user_id, token_hash, expires_at, device_id) VALUES (?, ?, ?, ?, ?)',
      [id, userId, tokenHash, expiresAt, deviceId ?? null],
    );
    return id;
  }

  async findSession(tokenHash: string): Promise<User | null> {
    const [row] = await this.database.query<SessionUserRow>(
      `SELECT u.id, u.username, u.email, u.display_name, u.avatar, u.role, u.created_at, u.updated_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ${sqlNow}
       LIMIT 1`,
      [tokenHash],
    );
    return row ? toUser(row) : null;
  }

  async findSessionIdentity(tokenHash: string): Promise<{ id: string; user: User } | null> {
    const [row] = await this.database.query<SessionUserRow & { session_id: string }>(
      `SELECT s.id AS session_id, u.id, u.username, u.email, u.display_name, u.avatar, u.role, u.created_at, u.updated_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ${sqlNow} LIMIT 1`, [tokenHash],
    );
    return row ? { id: row.session_id, user: toUser(row) } : null;
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.database.execute(
      `UPDATE sessions SET revoked_at = ${sqlNow} WHERE token_hash = ? AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  async revokeSessionById(sessionId: string, userId: string): Promise<boolean> {
    const result = await this.database.execute(`UPDATE sessions SET revoked_at = ${sqlNow} WHERE id = ? AND user_id = ? AND revoked_at IS NULL`, [sessionId, userId]);
    return result.affectedRows > 0;
  }

  async touchActivity(sessionId:string):Promise<void>{
    await this.database.execute(`UPDATE devices SET last_seen_at=${sqlNow},last_active_at=${sqlNow}
      WHERE id=(SELECT device_id FROM sessions WHERE id=?) AND (last_active_at IS NULL OR last_active_at<?)`,[sessionId,new Date(Date.now()-5*60*1000)]);
  }

  async deleteExpiredSessions(): Promise<number> {
    const result = await this.database.execute(
      `DELETE FROM sessions WHERE expires_at <= ${sqlNow} OR revoked_at <= ?`,
      [new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)],
    );
    return result.affectedRows;
  }
}
