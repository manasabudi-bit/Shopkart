import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { formatINR } from '../utils/format';

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutPage() {
  const { user, refreshUnread } = useAuth();
  const { items, subtotal, deliveryFee, total, clearCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Stable key for this checkout session prevents duplicate orders on accidental double-click/retry
  const idempotencyKey = useMemo(() => createIdempotencyKey(), []);

  if (items.length === 0) {
    return (
      <div className="container page-section">
        <EmptyState
          title="Nothing to check out yet"
          description="Add products to your cart before proceeding to checkout."
          action={
            <Link to="/products" className="btn btn-primary">
              Browse Products
            </Link>
          }
        />
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        items: items.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
        customerInfo: {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        },
        paymentMethod,
        idempotencyKey,
      };

      const data = await api.post('/orders', payload);
      clearCart();
      refreshUnread();
      showToast(
        data.duplicate
          ? 'Returned your existing order (duplicate prevented).'
          : `Order ${data.order.orderNumber} placed!`
      );
      navigate(`/order-confirmation/${data.order._id}`, { state: { order: data.order } });
    } catch (err) {
      setError(err.message || 'Could not place order. Please review your details and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Checkout</h1>
          <p className="page-subtitle">
            Complete delivery details. Prices and stock are re-verified on the server.
          </p>
        </div>
        <Link to="/cart" className="btn btn-outline btn-sm">
          Back to Cart
        </Link>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="split-layout">
        <form className="card card-pad" onSubmit={handleSubmit}>
          <h2 className="serif" style={{ color: 'var(--navy)', marginBottom: '16px' }}>
            Delivery Information
          </h2>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="checkout-name" className="form-label">Full Name *</label>
              <input
                id="checkout-name"
                type="text"
                className="form-input"
                required
                minLength={2}
                placeholder="Priya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="checkout-phone" className="form-label">Phone Number *</label>
              <input
                id="checkout-phone"
                type="tel"
                className="form-input"
                required
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <span className="form-hint">10 to 15 digits</span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="checkout-address" className="form-label">Delivery Address *</label>
            <textarea
              id="checkout-address"
              className="form-textarea"
              required
              minLength={10}
              placeholder="House/Flat No., Street, Landmark, City, State, PIN code"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <h2 className="serif" style={{ color: 'var(--navy)', margin: '22px 0 12px' }}>
            Payment Method (Demo Only)
          </h2>
          <p className="form-hint" style={{ marginTop: 0, marginBottom: '12px' }}>
            No real payment gateway is connected. Choose Cash on Delivery or a clearly labeled demo option.
          </p>

          <div className="payment-options" role="radiogroup" aria-label="Payment method">
            <label className={`payment-option ${paymentMethod === 'COD' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={paymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
              />
              <div>
                <strong>Cash on Delivery (COD)</strong>
                <span>Pay in cash when your order arrives.</span>
              </div>
            </label>

            <label className={`payment-option ${paymentMethod === 'DEMO_UPI' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="DEMO_UPI"
                checked={paymentMethod === 'DEMO_UPI'}
                onChange={() => setPaymentMethod('DEMO_UPI')}
              />
              <div>
                <strong>Demo UPI Payment (Simulated)</strong>
                <span>Marks order as "Demo Paid" immediately — no real money charged.</span>
              </div>
            </label>

            <label className={`payment-option ${paymentMethod === 'DEMO_CARD' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="DEMO_CARD"
                checked={paymentMethod === 'DEMO_CARD'}
                onChange={() => setPaymentMethod('DEMO_CARD')}
              />
              <div>
                <strong>Demo Card Payment (Simulated)</strong>
                <span>Simulated card confirmation for portfolio testing only.</span>
              </div>
            </label>
          </div>

          <button
            type="submit"
            className="btn btn-teal btn-lg btn-block"
            style={{ marginTop: '24px' }}
            disabled={submitting}
          >
            {submitting ? 'Validating & Placing Order...' : `Place Order · ${formatINR(total)}`}
          </button>
        </form>

        <aside className="card card-pad summary-card">
          <h2 className="serif" style={{ color: 'var(--navy)', marginBottom: '12px' }}>
            Items ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.size}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '10px',
                  fontSize: '0.88rem',
                  paddingBottom: '8px',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <strong style={{ color: 'var(--navy)' }}>{item.product?.name}</strong>
                  <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>
                    Size {item.size} × {item.quantity}
                  </div>
                </div>
                <strong>{formatINR(Number(item.product?.price || 0) * item.quantity)}</strong>
              </div>
            ))}
          </div>

          <div className="summary-row">
            <span>Subtotal</span>
            <strong>{formatINR(subtotal)}</strong>
          </div>
          <div className="summary-row">
            <span>Delivery Fee</span>
            <strong>{deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}</strong>
          </div>
          <div className="summary-row total">
            <span>Total Payable</span>
            <span>{formatINR(total)}</span>
          </div>

          <div className="info-banner" style={{ marginTop: '14px', marginBottom: 0 }}>
            Placing this order triggers automated stock decrement, low-stock alert checks (≤ 5 units),
            in-app notifications, and an activity log entry.
          </div>
        </aside>
      </div>
    </div>
  );
}
