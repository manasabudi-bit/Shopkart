import React from 'react';
import { Link } from 'react-router-dom';
import SafeImage from './SafeImage';
import { formatINR, LOW_STOCK_THRESHOLD } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const saved = isWishlisted(product._id);
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= LOW_STOCK_THRESHOLD;
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <article className="product-card">
      <div className="product-card-media">
        <Link to={`/products/${product.slug || product._id}`} aria-label={`View ${product.name}`}>
          <SafeImage src={product.image} alt={product.name} category={product.category} />
        </Link>

        <div className="product-card-badges">
          {discount > 0 && <span className="badge badge-navy">{discount}% OFF</span>}
          {product.bestSeller && <span className="badge badge-teal">Bestseller</span>}
        </div>

        <button
          type="button"
          className={`wishlist-toggle ${saved ? 'active' : ''}`}
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={saved}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill={saved ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta">
          <span>{product.category}</span>
          <span className="rating-pill" aria-label={`Rated ${product.rating} out of 5`}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="#D97706" stroke="#D97706" strokeWidth="1.5">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {Number(product.rating).toFixed(1)}
          </span>
        </div>

        <Link to={`/products/${product.slug || product._id}`} className="product-card-title">
          {product.name}
        </Link>

        <div className="product-card-price-row">
          <span className="price-current">{formatINR(product.price)}</span>
          {product.compareAtPrice > product.price && (
            <span className="price-compare">{formatINR(product.compareAtPrice)}</span>
          )}
        </div>

        <div
          className={`product-card-stock ${
            outOfStock ? 'stock-out' : lowStock ? 'stock-low' : 'stock-ok'
          }`}
        >
          {outOfStock
            ? 'Out of stock'
            : lowStock
              ? `Low stock (${product.stock} left)`
              : `In stock (${product.stock})`}
        </div>

        <div className="product-card-footer">
          <button
            type="button"
            className="btn btn-primary btn-sm btn-block"
            disabled={outOfStock}
            onClick={() => addToCart(product)}
          >
            {outOfStock ? 'Sold Out' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
