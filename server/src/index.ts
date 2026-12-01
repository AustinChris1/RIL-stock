import { createApp } from './app.js';
import { config } from './config/index.js';
import { createStore } from './data/create-store.js';
import { FileStore } from './data/file-store.js';

async function main(): Promise<void> {
  const store = createStore(config);
  if (store instanceof FileStore) await store.initialize();

  const app = createApp({ store, adminApiKey: config.adminApiKey, clientDistDir: config.clientDistDir });
  app.listen(config.port, () => {
    console.log(`RIL Stock API on http://localhost:${config.port}`);
    console.log(config.storage === 'file' ? `Data directory: ${config.dataDir}` : `Vercel Blob: ${config.blobPathname}`);
  });
}

main().catch((error: unknown) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
