import type { Request, Response } from 'express';
import type { ProductService } from '../services/product.service.js';
import {
  validateCreateProduct,
  validateProductQuery,
  validateStockAdjustment,
  validateUpdateProduct,
} from '../validators/product.validators.js';

export class ProductController {
  constructor(private readonly products: ProductService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.products.list(validateProductQuery(req.query));
    res.json({ data, meta: { count: data.length } });
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json({ data: await this.products.getById(req.params.id) });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const product = await this.products.create(validateCreateProduct(req.body));
    res.status(201).location(`/api/products/${product.id}`).json({ data: product });
  };

  update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json({ data: await this.products.update(req.params.id, validateUpdateProduct(req.body)) });
  };

  adjustStock = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    res.json({ data: await this.products.adjustStock(req.params.id, validateStockAdjustment(req.body)) });
  };
}
