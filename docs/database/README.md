# SQLite database

The backend stores its data in one SQLite file, `data/lan_media.sqlite` by default (`DB_FILE` in `.env`). It uses the `node:sqlite` module built into Node.js 22.13+, so there is no database server, account or password to set up. The file is created and migrated automatically when the backend starts. Docker Compose keeps it in the `lan_media_data` volume instead.

Migrations live in `backend/src/core/database/migrations/` and create `users`, `sessions`, `devices`, `conversations`, `conversation_members`, `messages`, `files`, and `calls`. To change the schema, add a new migration to `MigrationRunner.ts`; do not edit one that has already been applied. Timestamps are UTC ISO 8601 text.

## Inspect data

Open the file with [DB Browser for SQLite](https://sqlitebrowser.org/) (`sudo apt install sqlitebrowser`) or the command line (`sudo apt install sqlite3`):

```bash
sqlite3 data/lan_media.sqlite "SELECT id, username, email, display_name, role, created_at FROM users;"
```

Do not select or expose `password_hash` in application UI. Password hashes use scrypt; authentication tokens are random opaque values in an HttpOnly cookie, while only their SHA-256 hashes are stored in `sessions`.

## Back up or reset

Stop the backend first. To back up, copy the whole `data/` directory together with `uploads/`. The `-wal` and `-shm` files next to the database belong to it, so never copy or delete the main file alone. To start over with an empty database, delete the `data/` directory.
