import { sqlNow } from '../Database.js';

export const sql = `
CREATE TABLE users (
  id TEXT NOT NULL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar TEXT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  created_at TEXT NOT NULL DEFAULT (${sqlNow}),
  updated_at TEXT NOT NULL DEFAULT (${sqlNow})
);

CREATE TABLE devices (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  device_type TEXT NOT NULL,
  browser_info TEXT NULL,
  lan_ip TEXT NULL,
  last_seen_at TEXT NULL,
  last_active_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (${sqlNow}),
  updated_at TEXT NOT NULL DEFAULT (${sqlNow})
);
CREATE INDEX idx_devices_user ON devices (user_id);

CREATE TABLE sessions (
  id TEXT NOT NULL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NULL REFERENCES devices(id) ON DELETE SET NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${sqlNow}),
  revoked_at TEXT NULL
);
CREATE INDEX idx_sessions_user_active ON sessions (user_id, revoked_at, expires_at);
CREATE INDEX idx_sessions_device_active ON sessions (device_id, revoked_at, expires_at);

CREATE TABLE conversations (
  id TEXT NOT NULL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('DIRECT', 'GROUP')),
  name TEXT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (${sqlNow}),
  updated_at TEXT NOT NULL DEFAULT (${sqlNow})
);
CREATE INDEX idx_conversations_updated ON conversations (updated_at);
CREATE INDEX idx_conversations_creator ON conversations (created_by);

CREATE TABLE conversation_members (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'MEMBER' CHECK (member_role IN ('MEMBER', 'ADMIN')),
  joined_at TEXT NOT NULL DEFAULT (${sqlNow}),
  left_at TEXT NULL,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX idx_conversation_members_user ON conversation_members (user_id);

CREATE TABLE messages (
  id TEXT NOT NULL PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL DEFAULT 'TEXT' CHECK (type IN ('TEXT', 'FILE')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${sqlNow}),
  updated_at TEXT NOT NULL DEFAULT (${sqlNow})
);
CREATE INDEX idx_messages_conversation_created ON messages (conversation_id, created_at);
CREATE INDEX idx_messages_sender_created ON messages (sender_id, created_at);

CREATE TABLE files (
  id TEXT NOT NULL PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  conversation_id TEXT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_id TEXT NULL UNIQUE REFERENCES messages(id) ON DELETE SET NULL,
  original_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  media_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
  created_at TEXT NOT NULL DEFAULT (${sqlNow})
);
CREATE INDEX idx_files_owner_created ON files (owner_id, created_at);
CREATE INDEX idx_files_conversation_created ON files (conversation_id, created_at);

CREATE TABLE calls (
  id TEXT NOT NULL PRIMARY KEY,
  conversation_id TEXT NULL REFERENCES conversations(id) ON DELETE SET NULL,
  caller_id TEXT NOT NULL REFERENCES users(id),
  callee_id TEXT NOT NULL REFERENCES users(id),
  call_type TEXT NOT NULL CHECK (call_type IN ('VOICE', 'VIDEO')),
  status TEXT NOT NULL,
  started_at TEXT NULL,
  ended_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (${sqlNow})
);
CREATE INDEX idx_calls_caller_created ON calls (caller_id, created_at);
CREATE INDEX idx_calls_callee_created ON calls (callee_id, created_at);
`;
