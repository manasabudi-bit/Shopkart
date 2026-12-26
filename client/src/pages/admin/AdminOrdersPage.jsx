import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import AdminLayout from '../../components/AdminLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import { formatDateTime, formatINR } from '../../utils/format';

const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadOrders() {
    setLoading(true);
    setError('');
    try {
      const query = filterStatus !== 'ALL' ? `?status=${encodeURIComponent(filterStatus)}` : '';
      const data = await api.get(`/admin/orders${query}`);
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [filterStatus]);

  async function handleStatusChange(order, newStatus) {
    if (order.status === newStatus) return;
    if (
      newStatus === 'Cancelled' &&
      !window.confirm(`Cancel ${order.orderNumber}? Stock will be restored automatically once.`)
    ) {
      return;
    }

    setBusyId(order._id);
    try {
      const res = await api.patch(`/admin/orders/${order._id}/status`, { status: newStatus });
      setOrders((prev) => prev.map((o) => (o._id === order._id ? res.order : o)));
      showToast(res.message || `Updated ${order.orderNumber} to ${newStatus}.`);
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminLayout
      title="Order Management"
      subtitle="Status changes automatically create customer notifications and restock cancellations once."
      actions={
        <>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '160px' }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter orders by status"
          >
            <option value="ALL">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadOrders}>
            Refresh
          </button>
        </>
      }
    >
      <ErrorBanner message={error} onRetry={loadOrders} />

      {loading ? (
        <LoadingState message="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders match this filter"
          description="Place an order on the storefront or switch the status filter."
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total / Payment</th>
                <th>Status</th>
                <th>Stock Restored</th>
                <th>Update Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td>
                    <strong>{order.orderNumber}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      {formatDateTime(order.createdAt)}
                    </div>
                  </td>
                  <td>
                    <div>{order.customerInfo?.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      {order.customerInfo?.phone}
                    </div>
                  </td>
                  <td style={{ maxWidth: '220px', fontSize: '0.84rem' }}>
                    {order.items.map((item, idx) => (
                      <div key={idx}>
                        {item.name} × {item.quantity}
                      </div>
                    ))}
                  </td>
                  <td>
                    <strong>{formatINR(order.total)}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                      {order.paymentMethod}
                    </div>
                  </td>
                  <td>
                    <StatusBadge value={order.status} />
                  </td>
                  <td>
                    {order.stockRestored ? (
                      <span className="badge badge-teal">Restored</span>
                    ) : (
                      <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>No</span>
                    )}
                  </td>
                  <td>
                    <select
                      className="form-select"
                      style={{ minWidth: '140px', padding: '7px 10px', fontSize: '0.85rem' }}
                      disabled={busyId === order._id}
                      value={order.status}
                      onChange={(e) => handleStatusChange(order, e.target.value)}
                      aria-label={`Change status for ${order.orderNumber}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
