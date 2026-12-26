import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout, unreadNotifications } = useAuth();
  const { itemCount } = useCart();
  const { count: wishlistCount } = useWishlist();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    setMobileOpen(false);
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  }

  function handleLogout() {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <>
      <div className="promo-strip">
        Free delivery on orders of <strong>₹1,000 or more</strong> · Flat ₹50 otherwise · Demo COD &amp; Mock Checkout
      </div>

      <header className="navbar">
        <div className="container navbar-inner">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>

          <Link to="/" className="brand-mark" aria-label="ShopKart home">
            <span className="brand-icon" aria-hidden="true">S</span>
            <span className="brand-wordmark">
              Shop<span>Kart</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary categories">
            <NavLink to="/products?category=Women" className="nav-link">
              Women
            </NavLink>
            <NavLink to="/products?category=Men" className="nav-link">
              Men
            </NavLink>
            <NavLink to="/products?category=Kids" className="nav-link">
              Kids
            </NavLink>
          </nav>

          <form className="nav-search" onSubmit={handleSearchSubmit} role="search">
            <label htmlFor="nav-search-input" className="sr-only">
              Search products
            </label>
            <input
              id="nav-search-input"
              type="search"
              placeholder="Search kurtas, shirts, jackets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" aria-label="Search">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </form>

          <div className="nav-actions">
            {isAuthenticated && (
              <Link to="/notifications" className="nav-icon-btn" aria-label="Notifications">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadNotifications > 0 && (
                  <span className="nav-badge">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>
                )}
              </Link>
            )}

            <Link to="/wishlist" className="nav-icon-btn" aria-label="Wishlist">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              {wishlistCount > 0 && <span className="nav-badge">{wishlistCount}</span>}
            </Link>

            <Link to="/cart" className="nav-icon-btn" aria-label="Shopping cart">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              {itemCount > 0 && <span className="nav-badge">{itemCount}</span>}
            </Link>

            <div className="account-menu desktop-only" ref={menuRef}>
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    className="nav-icon-btn"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span>{user.name.split(' ')[0]}</span>
                  </button>
                  {menuOpen && (
                    <div className="account-dropdown" role="menu">
                      <div className="account-dropdown-header">
                        <div className="account-dropdown-name">{user.name}</div>
                        <div className="account-dropdown-email">{user.email}</div>
                      </div>
                      <Link to="/orders" onClick={() => setMenuOpen(false)}>
                        My Orders
                      </Link>
                      <Link to="/notifications" onClick={() => setMenuOpen(false)}>
                        Notifications {unreadNotifications > 0 ? `(${unreadNotifications})` : ''}
                      </Link>
                      <Link to="/wishlist" onClick={() => setMenuOpen(false)}>
                        Wishlist
                      </Link>
                      {isAdmin && (
                        <Link to="/admin" onClick={() => setMenuOpen(false)}>
                          Admin Dashboard
                        </Link>
                      )}
                      <button type="button" onClick={handleLogout}>
                        Log out
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Link to="/login" className="btn btn-primary btn-sm">
                  Account
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        <div className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="search"
              className="form-input"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Go
            </button>
          </form>
          <div className="mobile-nav-list">
            <Link to="/" onClick={() => setMobileOpen(false)}>Home</Link>
            <Link to="/products" onClick={() => setMobileOpen(false)}>All Products</Link>
            <Link to="/products?category=Women" onClick={() => setMobileOpen(false)}>Women</Link>
            <Link to="/products?category=Men" onClick={() => setMobileOpen(false)}>Men</Link>
            <Link to="/products?category=Kids" onClick={() => setMobileOpen(false)}>Kids</Link>
            <Link to="/wishlist" onClick={() => setMobileOpen(false)}>Wishlist ({wishlistCount})</Link>
            <Link to="/cart" onClick={() => setMobileOpen(false)}>Cart ({itemCount})</Link>
            {isAuthenticated ? (
              <>
                <Link to="/orders" onClick={() => setMobileOpen(false)}>My Orders</Link>
                <Link to="/notifications" onClick={() => setMobileOpen(false)}>
                  Notifications ({unreadNotifications})
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)}>Admin Dashboard</Link>
                )}
                <button type="button" onClick={handleLogout}>Log out ({user.name})</button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)}>Log in</Link>
                <Link to="/register" onClick={() => setMobileOpen(false)}>Create Account</Link>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
