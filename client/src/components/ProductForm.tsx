import { Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { describeError, fieldErrors } from '../lib/api';
import type { Product, ProductInput } from '../lib/types';
import { ProductArt } from './ProductArt';

interface Props {
  initial?: Product;
  onSubmit: (input: ProductInput) => Promise<void>;
  onCancel: () => void;
}

export function ProductForm({ initial, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    price: initial ? String(initial.price) : '',
    quantity: initial ? String(initial.quantity) : '',
    imageUrl: initial?.imageUrl ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    setFormError('');
    try {
      await onSubmit({
        name: values.name,
        description: values.description,
        price: Number(values.price),
        quantity: Number(values.quantity),
        imageUrl: values.imageUrl.trim() || null,
      });
    } catch (e) {
      const byField = fieldErrors(e);
      setErrors(byField);
      if (Object.keys(byField).length === 0) setFormError(describeError(e));
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof typeof values, label: string, input: React.ReactNode) => (
    <label className={`field ${errors[key] ? 'has-error' : ''}`}>
      <span>{label}</span>
      {input}
      {errors[key] && <small className="field-error">{errors[key]}</small>}
    </label>
  );

  return (
    <form className="product-form" onSubmit={submit} noValidate>
      <div className="form-preview">
        <ProductArt product={{ id: initial?.id ?? 'new', name: values.name, imageUrl: values.imageUrl || null }} />
      </div>
      <div className="form-fields">
        {field('name', 'Name', <input className="input" autoFocus value={values.name} onChange={set('name')} />)}
        {field('description', 'Description', <textarea className="input" rows={3} value={values.description} onChange={set('description')} />)}
        <div className="form-row">
          {field('price', 'Price (₦)', <input className="input" type="number" min="0" step="0.01" value={values.price} onChange={set('price')} />)}
          {field('quantity', 'Stock quantity', <input className="input" type="number" min="0" step="1" value={values.quantity} onChange={set('quantity')} />)}
        </div>
        {field(
          'imageUrl',
          'Image URL (optional)',
          <input className="input" type="url" placeholder="https://…" value={values.imageUrl} onChange={set('imageUrl')} />,
        )}
        {formError && <div className="alert alert-error">{formError}</div>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={saving}>
            {saving && <Loader2 size={16} className="spin" />}
            {initial ? 'Save changes' : 'Add product'}
          </button>
        </div>
      </div>
    </form>
  );
}
