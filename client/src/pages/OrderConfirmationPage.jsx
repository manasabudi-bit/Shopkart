import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, formatINR } from '../utils/format';

export default function OrderConfirmationPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const { isAdmin } = useAuth();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);
  const [error, setError] = useState('');

  useEffect(() => {
    if (order) return;
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const data = await api.get(`/orders/${orderId}`);
        if (mounted) setOrder(data.order);
      } catch (err) {
        if (mounted) setError(err.message || 'Could not load order confirmation.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [orderId, order]);

  if (loading) {
    return (
      <div className="container page-section">
        <LoadingState message="Loading order confirmation..." />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container page-section">
        <ErrorBanner message={error || 'Order not found.'} />
        <Link to="/orders" className="btn btn-primary">View Order History</Link>
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="card confirmation-card">
        <div className="confirmation-icon" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>

        <h1 className="page-title">Order Confirmed</h1>
        <p className="page-subtitle">
          Order <strong>{order.orderNumber}</strong> · Placed on {formatDateTime(order.createdAt)}
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
          <StatusBadge value={order.status} />
          <span className="badge badge-navy">{order.paymentMethod}</span>
          <span className="badge badge-slate">{order.paymentStatus}</span>
        </div>

        <div className="confirmation-items">
          {order.items.map((item, idx) => (
            <div
              key={`${item.product}-${idx}`}
              style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', fontSize: '0.94rem' }}
            >
              <span>
                <strong>{item.name}</strong> (Size {item.size} × {item.quantity})
              </span>
              <strong>{formatINR(item.lineTotal)}</strong>
            </div>
          ))}
        </div>

        <div style={{ maxWidth: '340px', margin: '0 auto 24px' }}>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>Delivery Fee</span>
            <span>{order.deliveryFee === 0 ? 'FREE' : formatINR(order.deliveryFee)}</span>
          </div>
          <div className="summary-row total">
            <span>Total Paid / Due</span>
            <span>{formatINR(order.total)}</span>
          </div>
        </div>

        <div className="info-banner" style={{ textAlign: 'left' }}>
          <strong>Delivering to:</strong> {order.customerInfo.name} ({order.customerInfo.phone})<br />
          {order.customerInfo.address}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
          <Link to="/orders" className="btn btn-primary">
            View My Orders
          </Link>
          <Link to="/notifications" className="btn btn-outline">
            View Notifications
          </Link>
          {isAdmin && (
            <Link to="/admin/automation" className="btn btn-teal">
              Inspect Automation Log
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
