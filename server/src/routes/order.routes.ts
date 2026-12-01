import { Router, type RequestHandler } from 'express';
import type { OrderController } from '../controllers/order.controller.js';

export function orderRoutes(controller: OrderController, requireAdmin: RequestHandler): Router {
  const router = Router();

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id/status', requireAdmin, controller.updateStatus);

  return router;
}
