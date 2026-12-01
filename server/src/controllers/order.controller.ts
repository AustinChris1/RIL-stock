import type { Request, Response } from 'express';
import type { OrderService } from '../services/order.service.js';
import { validateCreateOrder, validateOrderQuery, validateOrderStatusUpdate } from '../validators/order.validators.js';

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.orders.list(validateOrderQuery(req.query));
    res.json({ data, meta: { count: data.length } });
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json({ data: await this.orders.getById(req.params.id) });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const order = await this.orders.create(validateCreateOrder(req.body));
    res.status(201).location(`/api/orders/${order.id}`).json({ data: order });
  };

  updateStatus = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json({ data: await this.orders.updateStatus(req.params.id, validateOrderStatusUpdate(req.body)) });
  };
}
