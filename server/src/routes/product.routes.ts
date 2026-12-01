import { Router, type RequestHandler } from 'express';
import type { ProductController } from '../controllers/product.controller.js';

export function productRoutes(controller: ProductController, requireAdmin: RequestHandler): Router {
  const router = Router();

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.patch('/:id/stock', requireAdmin, controller.adjustStock);

  return router;
}
