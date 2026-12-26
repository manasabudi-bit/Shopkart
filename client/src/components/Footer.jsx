import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand-mark">
              <span className="brand-icon" aria-hidden="true">S</span>
              <span className="brand-wordmark">
                Shop<span>Kart</span>
              </span>
            </Link>
            <p className="footer-desc">
              Contemporary essentials for Women, Men, and Kids — backed by automated order validation,
              safe stock control, low-stock alerts, and transparent activity logs.
            </p>
          </div>

          <div>
            <h4>Shop</h4>
            <ul className="footer-links">
              <li><Link to="/products?category=Women">Women</Link></li>
              <li><Link to="/products?category=Men">Men</Link></li>
              <li><Link to="/products?category=Kids">Kids</Link></li>
              <li><Link to="/products">All Products</Link></li>
            </ul>
          </div>

          <div>
            <h4>Account</h4>
            <ul className="footer-links">
              <li><Link to="/orders">Order History</Link></li>
              <li><Link to="/wishlist">Wishlist</Link></li>
              <li><Link to="/cart">Shopping Cart</Link></li>
              <li><Link to="/notifications">Notifications</Link></li>
            </ul>
          </div>

          <div>
            <h4>Portfolio Demo</h4>
            <ul className="footer-links">
              <li><Link to="/admin">Admin Dashboard</Link></li>
              <li><Link to="/admin/inventory">Low-Stock Alerts</Link></li>
              <li><Link to="/admin/automation">Automation Activity Log</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ShopKart — B.Tech CSE Portfolio Project.</span>
          <span>Payments are Cash on Delivery or clearly labeled Demo Checkout only.</span>
        </div>
      </div>
    </footer>
  );
}
