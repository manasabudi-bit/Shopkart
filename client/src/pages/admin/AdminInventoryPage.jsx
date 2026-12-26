import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorBanner from '../../components/ErrorBanner';
import { formatDateTime } from '../../utils/format';

export default function AdminInventoryPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [threshold, setThreshold] = useState(5);
  const [draftStock, setDraftStock] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadInventory() {
    setLoading(true);
    setError('');
    try {
      const [prodRes, alertRes] = await Promise.all([
        api.get('/admin/products?includeInactive=false'),
        api.get('/admin/alerts'),
      ]);
      const list = prodRes.products || [];
      setProducts(list);
      setThreshold(Number(prodRes.lowStockThreshold) || 5);
      setAlerts(alertRes.alerts || []);
      const initial = {};
      list.forEach((p) => {
        initial[p._id] = String(p.stock);
      });
      setDraftStock(initial);
    } catch (err) {
      setError(err.message || 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
  }, []);

  async function handleSaveStock(product) {
    const raw = draftStock[product._id];
    const nextVal = Number(raw);
    if (!Number.isInteger(nextVal) || nextVal < 0) {
      showToast('Enter a valid non-negative integer for stock.', 'error');
      return;
    }

    setBusyId(product._id);
    try {
      const res = await api.patch(`/admin/products/${product._id}/stock`, { stock: nextVal });
      let msg = `Stock updated for "${product.name}" → ${nextVal}.`;
      if (res.alertAction === 'resolved') {
        msg += ' Low-stock alert automatically resolved!';
      } else if (res.alertAction === 'created') {
        msg += ' Low-stock alert automatically created.';
      }
      showToast(msg);
      loadInventory();
    } catch (err) {
      showToast(err.message || 'Failed to update stock.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  const sortedProducts = [...products].sort((a, b) => a.stock - b.stock);

  return (
    <AdminLayout
      title="Inventory & Low-Stock Alerts"
      subtitle={`Active alerts are created automatically at ≤ ${threshold} units and resolved when replenished above ${threshold}.`}
      actions={
        <button type="button" className="btn btn-outline btn-sm" onClick={loadInventory}>
          Refresh
        </button>
      }
    >
      <ErrorBanner message={error} onRetry={loadInventory} />

      {loading ? (
        <LoadingState message="Loading inventory and alerts..." />
      ) : (
        <>
          <section className="card card-pad" style={{ marginBottom: '24px' }}>
            <h2 className="serif" style={{ margin: '0 0 14px', color: 'var(--navy)', fontSize: '1.35rem' }}>
              Alert History ({alerts.length})
            </h2>

            {alerts.length === 0 ? (
              <div className="info-banner" style={{ marginBottom: 0 }}>
                No low-stock alerts recorded yet. Order 1 unit of <strong>Teal Handloom Linen Kurta</strong> (stock 6 → 5) to trigger the automation!
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Stock at Alert</th>
                      <th>Threshold</th>
                      <th>Status</th>
                      <th>Updated / Resolved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alerts.map((alert) => (
                      <tr key={alert._id}>
                        <td>
                          <strong>{alert.productName}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                            {alert.sku || alert.category}
                          </div>
                        </td>
                        <td>
                          <strong>{alert.currentStock}</strong>
                        </td>
                        <td>≤ {alert.threshold}</td>
                        <td>
                          <StatusBadge
                            value={alert.status}
                            label={alert.status === 'active' ? 'Active Alert' : 'Resolved'}
                          />
                        </td>
                        <td style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                          {alert.status === 'resolved'
                            ? `Resolved at ${alert.resolvedByStock} units (${formatDateTime(alert.resolvedAt)})`
                            : formatDateTime(alert.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card card-pad">
            <h2 className="serif" style={{ margin: '0 0 14px', color: 'var(--navy)', fontSize: '1.35rem' }}>
              Quick Stock Editor (Sorted Lowest First)
            </h2>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Current Stock</th>
                    <th>Update Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedProducts.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{p.sku}</div>
                      </td>
                      <td>{p.category}</td>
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
                        <div className="inline-stock-editor">
                          <input
                            type="number"
                            min="0"
                            value={draftStock[p._id] ?? ''}
                            onChange={(e) =>
                              setDraftStock((prev) => ({ ...prev, [p._id]: e.target.value }))
                            }
                            aria-label={`Stock quantity for ${p.name}`}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === p._id}
                            onClick={() => handleSaveStock(p)}
                          >
                            {busyId === p._id ? '...' : 'Save'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </AdminLayout>
  );
}
