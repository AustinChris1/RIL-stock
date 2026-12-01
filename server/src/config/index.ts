import path from 'node:path';

const serverRoot = path.resolve(import.meta.dirname, '../..');

export interface AppConfig {
  port: number;
  adminApiKey: string;
  storage: 'file' | 'blob';
  dataDir: string;
  blobPathname: string;
  clientDistDir: string;
}

export const config: AppConfig = {
  port: Number(process.env.PORT) || 4000,
  adminApiKey: process.env.ADMIN_API_KEY || 'rilstock-admin',
  // Local JSON files by default; Vercel Blob when a Blob store is connected (serverless has no writable disk).
  storage: process.env.STORAGE === 'blob' || (!process.env.STORAGE && process.env.BLOB_READ_WRITE_TOKEN) ? 'blob' : 'file',
  dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(serverRoot, 'data'),
  blobPathname: process.env.BLOB_PATHNAME || 'ril-stock/db.json',
  clientDistDir: path.resolve(serverRoot, '../client/dist'),
};
