import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import SafeImage from '../../components/SafeImage';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorBanner from '../../components/ErrorBanner';
import { formatINR } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Women',
  price: '',
  compareAtPrice: '',
  stock: '',
  material: 'Cotton Blend',
  color: '',
  sizes: 'S, M, L, XL',
  image: '',
  description: '',
  featured: false,
  bestSeller: false,
  active: true,
};

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [threshold, setThreshold] = useState(5);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadProducts() {
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/admin/products?includeInactive=${includeInactive}`);
      setProducts(data.products || []);
      setThreshold(Number(data.lowStockThreshold) || 5);
    } catch (err) {
      setError(err.message || 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [includeInactive]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditingId(product._id);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || 'Women',
      price: String(product.price ?? ''),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '',
      stock: String(product.stock ?? ''),
      material: product.material || '',
      color: product.color || '',
      sizes: Array.isArray(product.sizes) ? product.sizes.join(', ') : 'S, M, L, XL',
      image: product.image || '',
      description: product.description || '',
      featured: Boolean(product.featured),
      bestSeller: Boolean(product.bestSeller),
      active: product.active !== false,
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        stock: Number(form.stock),
        sizes: form.sizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await api.patch(`/admin/products/${editingId}`, payload);
        showToast('Product updated.');
      } else {
        await api.post('/admin/products', payload);
        showToast('Product created.');
      }
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      showToast(err.message || 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(product) {
    if (!window.confirm(`Deactivate "${product.name}"? It will be hidden from the storefront while preserving order history.`)) {
      return;
    }
    try {
      await api.delete(`/admin/products/${product._id}`);
      showToast(`Deactivated "${product.name}".`);
      loadProducts();
    } catch (err) {
      showToast(err.message || 'Failed to deactivate product.', 'error');
    }
  }

  async function handleReactivate(product) {
    try {
      await api.patch(`/admin/products/${product._id}`, { active: true });
      showToast(`Reactivated "${product.name}".`);
      loadProducts();
    } catch (err) {
      showToast(err.message || 'Failed to reactivate product.', 'error');
    }
  }

  return (
    <AdminLayout
      title="Products Management"
      subtitle="Create, edit, or deactivate items across Women, Men, and Kids."
      actions={
        <>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            Show inactive
          </label>
          <button type="button" className="btn btn-teal btn-sm" onClick={openCreate}>
            + Add Product
          </button>
        </>
      }
    >
      <ErrorBanner message={error} onRetry={loadProducts} />

      {loading ? (
        <LoadingState message="Loading product catalog..." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id} style={{ opacity: p.active ? 1 : 0.6 }}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <SafeImage src={p.image} alt={p.name} category={p.category} className="thumb-sm" />
                      <div>
                        <strong style={{ color: 'var(--navy)' }}>{p.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {p.sku || 'No SKU'} · {p.color || 'Classic'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td><strong>{formatINR(p.price)}</strong></td>
                  <td>
                    <span
                      className={`badge ${
                        p.stock <= 0 ? 'badge-danger' : p.stock <= threshold ? 'badge-warning' : 'badge-teal'
                      }`}
                    >
                      {p.stock} units
                    </span>
                  </td>
                  <td>
                    <StatusBadge value={p.active ? 'success' : 'skipped'} label={p.active ? 'Active' : 'Inactive'} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(p)}>
                        Edit
                      </button>
                      {p.active ? (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeactivate(p)}>
                          Deactivate
                        </button>
                      ) : (
                        <button type="button" className="btn btn-teal btn-sm" onClick={() => handleReactivate(p)}>
                          Activate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="prod-modal-title">
          <div className="modal-panel">
            <div className="modal-header">
              <h3 id="prod-modal-title">{editingId ? 'Edit Product' : 'Add New Product'}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Name *</label>
                  <input
                    className="form-input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">SKU</label>
                  <input
                    className="form-input"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select
                    className="form-select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="Women">Women</option>
                    <option value="Men">Men</option>
                    <option value="Kids">Kids</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Stock Quantity *</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Price (INR) *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Compare-at Price (INR)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={form.compareAtPrice}
                    onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Color</label>
                  <input
                    className="form-input"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Material</label>
                  <input
                    className="form-input"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sizes (comma-separated)</label>
                <input
                  className="form-input"
                  value={form.sizes}
                  onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Image URL *</label>
                <input
                  type="url"
                  className="form-input"
                  required
                  placeholder="https://images.unsplash.com/..."
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description *</label>
                <textarea
                  className="form-textarea"
                  required
                  minLength={10}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '18px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  />
                  Featured
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="checkbox"
                    checked={form.bestSeller}
                    onChange={(e) => setForm({ ...form, bestSeller: e.target.checked })}
                  />
                  Best Seller
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-teal" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
