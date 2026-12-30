import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { databaseConfig } from '../config/DatabaseConfig.js';

export type SqlValue = string | number | Date | null;
export interface ExecuteResult { affectedRows: number; }

/** Timestamps are stored as UTC ISO 8601 text, so they sort and compare correctly as strings. */
export const sqlNow = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

const bind = (values: SqlValue[]) => values.map(value => value instanceof Date ? value.toISOString() : value);

export class Database {
  private connection: DatabaseSync | null = null;

  constructor(private readonly file: string = databaseConfig.file) {}

  async query<T>(sql: string, values: SqlValue[] = []): Promise<T[]> {
    return this.open().prepare(sql).all(...bind(values)) as T[];
  }

  async execute(sql: string, values: SqlValue[] = []): Promise<ExecuteResult> {
    const result = this.open().prepare(sql).run(...bind(values));
    return { affectedRows: Number(result.changes) };
  }

  /** Runs several statements atomically: either all of them apply or none do. */
  async executeScript(sql: string): Promise<void> {
    const connection = this.open();
    connection.exec('BEGIN IMMEDIATE');
    try {
      connection.exec(sql);
      connection.exec('COMMIT');
    } catch (error) {
      if (connection.isTransaction) connection.exec('ROLLBACK');
      throw error;
    }
  }

  async ping(): Promise<void> {
    this.open().prepare('SELECT 1').get();
  }

  async close(): Promise<void> {
    this.connection?.close();
    this.connection = null;
  }

  // Opened on first use so an unusable file leaves the API in degraded mode instead of crashing it.
  private open(): DatabaseSync {
    if (this.connection) return this.connection;
    mkdirSync(dirname(this.file), { recursive: true });
    const connection = new DatabaseSync(this.file);
    try {
      connection.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
    } catch (error) {
      connection.close();
      throw error;
    }
    this.connection = connection;
    return connection;
  }
}

export const database = new Database();
