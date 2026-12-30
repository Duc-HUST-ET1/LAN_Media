import { resolve } from 'node:path';

export const databaseConfig = {
  file: resolve(process.cwd(), process.env.DB_FILE?.trim() || './data/lan_media.sqlite'),
};
