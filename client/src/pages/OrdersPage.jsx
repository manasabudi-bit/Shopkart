import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import SafeImage from '../components/SafeImage';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import { formatDateTime, formatINR } from '../utils/format';

export default function OrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadOrders() {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/orders/mine');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || 'Could not load your orders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function handleCancel(order) {
    if (!window.confirm(`Cancel order ${order.orderNumber}? Reserved stock will be automatically restored.`)) {
      return;
    }
    setBusyId(order._id);
    try {
      const data = await api.post(`/orders/${order._id}/cancel`, {
        note: 'Cancelled by customer from Order History.',
      });
      setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
      showToast(data.message || 'Order cancelled.');
    } catch (err) {
      showToast(err.message || 'Could not cancel order.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Order History</h1>
          <p className="page-subtitle">
            Track live order status updates made by the ShopKart admin team.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadOrders}>
          Refresh Status
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadOrders} />

      {loading ? (
        <LoadingState message="Loading your orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders placed yet"
          description="Once you complete checkout, your orders and status updates will appear here."
          action={
            <Link to="/products" className="btn btn-primary">
              Shop Collection
            </Link>
          }
        />
      ) : (
        orders.map((order) => {
          const canCancel = ['Pending', 'Processing'].includes(order.status);
          return (
            <article key={order._id} className="card order-card">
              <div className="order-card-header">
                <div>
                  <strong style={{ color: 'var(--navy)', fontSize: '1rem' }}>{order.orderNumber}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                    Placed {formatDateTime(order.createdAt)} · {order.paymentMethod} ({order.paymentStatus})
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <StatusBadge value={order.status} />
                  <strong style={{ fontSize: '1.05rem', color: 'var(--navy)' }}>
                    {formatINR(order.total)}
                  </strong>
                  {canCancel && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyId === order._id}
                      onClick={() => handleCancel(order)}
                    >
                      {busyId === order._id ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>

              <div className="order-card-body">
                <div className="order-items-mini">
                  {order.items.map((item, idx) => (
                    <div key={`${item.product}-${idx}`} className="order-item-mini">
                      <div className="order-item-mini-left">
                        <SafeImage src={item.image} alt={item.name} category={item.category} />
                        <div>
                          <strong style={{ color: 'var(--navy)' }}>{item.name}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                            Size {item.size} × {item.quantity} · {formatINR(item.price)} each
                          </div>
                        </div>
                      </div>
                      <strong>{formatINR(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px' }}>
                  Subtotal: {formatINR(order.subtotal)} · Delivery:{' '}
                  {order.deliveryFee === 0 ? 'FREE' : formatINR(order.deliveryFee)} · Deliver to:{' '}
                  {order.customerInfo.address}
                </div>

                {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
                  <div className="status-timeline">
                    {order.statusHistory.map((h, i) => (
                      <span key={i} className="badge badge-slate" title={h.note || ''}>
                        {h.status} · {formatDateTime(h.changedAt)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
