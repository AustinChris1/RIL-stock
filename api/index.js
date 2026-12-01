// Vercel serverless entry: the same Express app (compiled by `npm run build`), backed by Vercel Blob storage.
import { createApp } from '../server/dist/app.js';
import { config } from '../server/dist/config/index.js';
import { createStore } from '../server/dist/data/create-store.js';

export default createApp({ store: createStore(config), adminApiKey: config.adminApiKey });
