import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import { OrderController } from './controllers/order.controller.js';
import { ProductController } from './controllers/product.controller.js';
import type { DataStore } from './data/store.js';
import { apiNotFound, errorHandler } from './middleware/error-handler.js';
import { requireAdmin } from './middleware/require-admin.js';
import { orderRoutes } from './routes/order.routes.js';
import { productRoutes } from './routes/product.routes.js';
import { OrderService } from './services/order.service.js';
import { ProductService } from './services/product.service.js';

export interface AppOptions {
  store: DataStore;
  adminApiKey: string;
  clientDistDir?: string;
}

export function createApp({ store, adminApiKey, clientDistDir }: AppOptions): Express {
  const productController = new ProductController(new ProductService(store));
  const orderController = new OrderController(new OrderService(store));
  const adminOnly = requireAdmin(adminApiKey);

  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });
  app.get('/api/admin/verify', adminOnly, (_req, res) => {
    res.json({ data: { valid: true } });
  });

  app.use('/api/products', productRoutes(productController, adminOnly));
  app.use('/api/orders', orderRoutes(orderController, adminOnly));
  app.use('/api', apiNotFound);

  if (clientDistDir && existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
