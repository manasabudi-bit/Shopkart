import React from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import SafeImage from '../components/SafeImage';
import EmptyState from '../components/EmptyState';
import { formatINR, FREE_DELIVERY_THRESHOLD } from '../utils/format';

export default function CartPage() {
  const { items, subtotal, deliveryFee, total, updateQuantity, removeFromCart } = useCart();

  const amountToFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Shopping Cart</h1>
          <p className="page-subtitle">Quantities are capped at current available inventory.</p>
        </div>
        <Link to="/products" className="btn btn-outline btn-sm">
          Continue Shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Explore Women, Men, and Kids essentials to fill your wardrobe bag."
          action={
            <Link to="/products" className="btn btn-primary">
              Start Shopping
            </Link>
          }
        />
      ) : (
        <div className="split-layout">
          <div className="cart-list">
            {items.map((item) => {
              const price = Number(item.product?.price || 0);
              const stock = Number(item.product?.stock || 0);
              return (
                <div key={`${item.productId}-${item.size}`} className="card cart-item">
                  <Link
                    to={`/products/${item.product?.slug || item.productId}`}
                    className="cart-item-img"
                  >
                    <SafeImage
                      src={item.product?.image}
                      alt={item.product?.name}
                      category={item.product?.category}
                    />
                  </Link>

                  <div>
                    <Link
                      to={`/products/${item.product?.slug || item.productId}`}
                      className="cart-item-title"
                    >
                      {item.product?.name}
                    </Link>
                    <div className="cart-item-sub">
                      {item.product?.category} · Size: <strong>{item.size}</strong> · Unit price:{' '}
                      {formatINR(price)} · Stock: {stock}
                    </div>

                    <div className="cart-item-actions">
                      <div className="qty-control">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQuantity(item.productId, item.size, item.quantity - 1)}
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={item.quantity >= stock}
                          onClick={() => updateQuantity(item.productId, item.size, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--danger-text)' }}
                        onClick={() => removeFromCart(item.productId, item.size)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-total">{formatINR(price * item.quantity)}</div>
                </div>
              );
            })}
          </div>

          <aside className="card card-pad summary-card">
            <h2 className="serif" style={{ color: 'var(--navy)', marginBottom: '12px' }}>
              Order Summary
            </h2>

            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{formatINR(subtotal)}</strong>
            </div>
            <div className="summary-row">
              <span>Delivery Fee</span>
              <strong>{deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}</strong>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <span>{formatINR(total)}</span>
            </div>

            <div className="free-shipping-note">
              {amountToFree > 0 ? (
                <>
                  Add <strong>{formatINR(amountToFree)}</strong> more to unlock{' '}
                  <strong>Free Delivery</strong> (orders ≥ ₹1,000).
                </>
              ) : (
                <>You have unlocked <strong>Free Delivery</strong> on this order.</>
              )}
            </div>

            <Link to="/checkout" className="btn btn-teal btn-lg btn-block">
              Proceed to Checkout
            </Link>
            <p className="form-hint" style={{ textAlign: 'center', marginTop: '10px', marginBottom: 0 }}>
              Final prices &amp; stock are verified on the server during checkout.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
