import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api } from '../../services/api';
import AdminLayout from '../../components/AdminLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorBanner from '../../components/ErrorBanner';
import { formatDateTime, formatINR } from '../../utils/format';

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadOverview() {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, alertsRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/alerts?status=active'),
      ]);
      setData(overviewRes);
      setAlerts(alertsRes.alerts || []);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const m = data?.metrics || {};
  const salesChart = data?.salesChart || [];
  const recentOrders = data?.recentOrders || [];

  return (
    <AdminLayout
      title="Dashboard Overview"
      subtitle="Live store performance, non-cancelled revenue, and active low-stock alerts."
      actions={
        <>
          <Link to="/admin/automation" className="btn btn-teal btn-sm">
            Automation Activity
          </Link>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadOverview}>
            Refresh
          </button>
        </>
      }
    >
      <ErrorBanner message={error} onRetry={loadOverview} />

      {loading ? (
        <LoadingState message="Loading dashboard metrics..." />
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Orders</div>
              <div className="kpi-value">{m.totalOrders ?? 0}</div>
              <div className="kpi-note">{m.nonCancelledOrders ?? 0} non-cancelled</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Revenue (Non-Cancelled)</div>
              <div className="kpi-value">{formatINR(m.revenue ?? 0)}</div>
              <div className="kpi-note">Excludes cancelled orders</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Active Products</div>
              <div className="kpi-value">{m.activeProducts ?? 0}</div>
              <div className="kpi-note">{m.totalProducts ?? 0} total records</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Low Stock (≤ {m.lowStockThreshold ?? 5})</div>
              <div className="kpi-value">{m.lowStockCount ?? 0}</div>
              <div className={`kpi-note ${(m.activeAlertsCount ?? 0) > 0 ? 'warn' : ''}`}>
                {m.activeAlertsCount ?? 0} active alert(s)
              </div>
            </div>
          </div>

          <div className="admin-grid-2">
            <div className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h2 className="serif" style={{ margin: 0, color: 'var(--navy)', fontSize: '1.3rem' }}>
                  Daily Sales Revenue
                </h2>
                <span className="badge badge-teal">Non-cancelled</span>
              </div>

              {salesChart.length === 0 ? (
                <p className="page-subtitle">Place an order to populate the sales chart.</p>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salesChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBF0" />
                      <XAxis dataKey="date" tick={{ fill: '#5A6470', fontSize: 12 }} />
                      <YAxis tick={{ fill: '#5A6470', fontSize: 12 }} />
                      <Tooltip
                        formatter={(val) => [formatINR(val), 'Revenue']}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #DDE3EA',
                          color: '#14283F',
                        }}
                      />
                      <Bar dataKey="revenue" fill="#087F78" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h2 className="serif" style={{ margin: 0, color: 'var(--navy)', fontSize: '1.3rem' }}>
                  Active Low-Stock Alerts
                </h2>
                <Link to="/admin/inventory" className="btn btn-outline btn-sm">
                  Manage
                </Link>
              </div>

              {alerts.length === 0 ? (
                <div className="info-banner" style={{ marginBottom: 0 }}>
                  All active products are comfortably above the threshold of {m.lowStockThreshold ?? 5} units.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {alerts.slice(0, 5).map((alert) => (
                    <div
                      key={alert._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        background: 'var(--warning-bg)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid #F6D88C',
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--navy)', fontSize: '0.9rem' }}>
                          {alert.productName}
                        </strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--warning-text)' }}>
                          {alert.sku || alert.category} · Updated {formatDateTime(alert.updatedAt)}
                        </div>
                      </div>
                      <span className="badge badge-danger">{alert.currentStock} left</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h2 className="serif" style={{ margin: 0, color: 'var(--navy)', fontSize: '1.3rem' }}>
                Recent Orders
              </h2>
              <Link to="/admin/orders" className="btn btn-outline btn-sm">
                View All Orders
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <p className="page-subtitle">No orders yet. Complete a checkout to see live data here.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Placed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr key={order._id}>
                        <td><strong>{order.orderNumber}</strong></td>
                        <td>{order.customerInfo?.name || '—'}</td>
                        <td>{(order.items || []).reduce((s, i) => s + i.quantity, 0)}</td>
                        <td><strong>{formatINR(order.total)}</strong></td>
                        <td><StatusBadge value={order.status} /></td>
                        <td style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>
                          {formatDateTime(order.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </AdminLayout>
  );
}
