// SQLite result codes: https://www.sqlite.org/rescode.html
const uniqueViolations = new Set([1555, 2067]); // PRIMARYKEY, UNIQUE
const unavailable = new Set([5, 8, 10, 11, 13, 14, 26]); // BUSY, READONLY, IOERR, CORRUPT, FULL, CANTOPEN, NOTADB

function resultCode(error: unknown): number | null {
  return typeof error === 'object' && error !== null && 'errcode' in error && typeof error.errcode === 'number' ? error.errcode : null;
}

export function isUniqueViolation(error: unknown): boolean {
  const code = resultCode(error);
  return code !== null && uniqueViolations.has(code);
}

export function isDatabaseUnavailable(error: unknown): boolean {
  const code = resultCode(error);
  // The low byte of an extended result code is its primary code.
  return code !== null && unavailable.has(code & 0xff);
}
