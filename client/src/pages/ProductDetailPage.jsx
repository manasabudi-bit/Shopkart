import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import SafeImage from '../components/SafeImage';
import ProductCard from '../components/ProductCard';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import { formatINR, LOW_STOCK_THRESHOLD } from '../utils/format';

export default function ProductDetailPage() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadProduct() {
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/products/${idOrSlug}`);
      setProduct(data.product);
      setRelated(data.related || []);
      setSelectedSize(data.product.sizes?.[0] || 'M');
      setQuantity(1);
    } catch (err) {
      setError(err.message || 'Product not found.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="container page-section">
        <LoadingState message="Loading product details..." />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container page-section">
        <ErrorBanner message={error || 'Product not found.'} onRetry={loadProduct} />
        <Link to="/products" className="btn btn-primary">
          Back to Products
        </Link>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= LOW_STOCK_THRESHOLD;
  const saved = isWishlisted(product._id);

  function handleBuyNow() {
    const added = addToCart(product, { size: selectedSize, quantity });
    if (added) navigate('/checkout');
  }

  return (
    <div className="container page-section">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to={`/products?category=${encodeURIComponent(product.category)}`}>
          {product.category}
        </Link>
        <span>/</span>
        <span style={{ color: 'var(--navy)' }}>{product.name}</span>
      </nav>

      <div className="pdp-grid">
        <div className="pdp-image-box">
          <SafeImage
            src={product.image}
            alt={product.name}
            category={product.category}
            loading="eager"
          />
        </div>

        <div className="pdp-info">
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-navy">{product.category}</span>
            {product.sku && <span className="badge badge-slate">SKU: {product.sku}</span>}
            {lowStock && <span className="badge badge-warning">Low Stock</span>}
            {outOfStock && <span className="badge badge-danger">Out of Stock</span>}
          </div>

          <h1 className="pdp-title">{product.name}</h1>

          <div className="pdp-rating-row">
            <span className="rating-pill">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="#D97706" stroke="#D97706" strokeWidth="1.5">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              {Number(product.rating).toFixed(1)}
            </span>
            <span>{product.reviewCount || 0} ratings</span>
            <span>·</span>
            <span
              className={`product-card-stock ${
                outOfStock ? 'stock-out' : lowStock ? 'stock-low' : 'stock-ok'
              }`}
            >
              {outOfStock ? 'Sold out' : `${product.stock} unit(s) in stock`}
            </span>
          </div>

          <div className="pdp-price-row">
            <span className="pdp-price">{formatINR(product.price)}</span>
            {product.compareAtPrice > product.price && (
              <span className="price-compare" style={{ fontSize: '1.05rem' }}>
                {formatINR(product.compareAtPrice)}
              </span>
            )}
            <span style={{ fontSize: '0.84rem', color: 'var(--teal-dark)', fontWeight: 600 }}>
              Inclusive of taxes
            </span>
          </div>

          <p className="pdp-desc">{product.description}</p>

          {product.stock === 6 && (
            <div className="info-banner">
              <strong>Automation Demo Tip:</strong> Ordering 1 unit of this product lowers stock
              from <strong>6 → 5</strong> and automatically creates a low-stock alert in Admin.
            </div>
          )}

          <div className="form-group">
            <span className="form-label">Select Size</span>
            <div className="size-picker">
              {(product.sizes || ['S', 'M', 'L', 'XL']).map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`size-btn ${selectedSize === size ? 'active' : ''}`}
                  onClick={() => setSelectedSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <span className="form-label">Quantity</span>
            <div className="qty-control">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || outOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span>{outOfStock ? 0 : quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
              >
                +
              </button>
            </div>
          </div>

          <div className="pdp-actions">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ flex: 1 }}
              disabled={outOfStock}
              onClick={() => addToCart(product, { size: selectedSize, quantity })}
            >
              {outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
            <button
              type="button"
              className="btn btn-teal btn-lg"
              disabled={outOfStock}
              onClick={handleBuyNow}
            >
              Buy Now
            </button>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              onClick={() => toggleWishlist(product)}
              aria-pressed={saved}
            >
              {saved ? 'Saved' : 'Wishlist'}
            </button>
          </div>

          <div className="pdp-specs">
            <div>
              <span>Material</span>
              <strong>{product.material || 'Cotton Blend'}</strong>
            </div>
            <div>
              <span>Color</span>
              <strong>{product.color || 'Classic'}</strong>
            </div>
            <div>
              <span>Delivery</span>
              <strong>Free at ₹1,000+ (else ₹50)</strong>
            </div>
            <div>
              <span>Payment</span>
              <strong>COD / Demo Payment</strong>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: '56px' }}>
          <div className="section-header">
            <h2 className="section-title">More in {product.category}</h2>
            <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="btn btn-outline btn-sm">
              View All
            </Link>
          </div>
          <div className="product-grid">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
