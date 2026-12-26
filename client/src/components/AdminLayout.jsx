import React from 'react';
import { NavLink } from 'react-router-dom';

export default function AdminLayout({ children, title, subtitle, actions }) {
  return (
    <div className="container">
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Admin navigation">
          <div className="admin-sidebar-title">
            <strong>ShopKart Admin</strong>
            <span>Operations &amp; Automation</span>
          </div>
          <nav className="admin-nav">
            <NavLink to="/admin" end>Overview</NavLink>
            <NavLink to="/admin/products">Products</NavLink>
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/inventory">Inventory &amp; Alerts</NavLink>
            <NavLink to="/admin/automation">Automation Activity</NavLink>
          </nav>
        </aside>

        <main className="admin-content">
          <div className="page-header">
            <div>
              <h1 className="page-title">{title}</h1>
              {subtitle && <p className="page-subtitle">{subtitle}</p>}
            </div>
            {actions && <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
