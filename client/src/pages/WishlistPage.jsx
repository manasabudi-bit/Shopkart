import React from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import ProductCard from '../components/ProductCard';
import EmptyState from '../components/EmptyState';

export default function WishlistPage() {
  const { items } = useWishlist();

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Your Wishlist</h1>
          <p className="page-subtitle">
            {items.length > 0
              ? `${items.length} saved style(s). Add them to your cart anytime.`
              : 'Save favorite pieces while browsing to compare and buy later.'}
          </p>
        </div>
        <Link to="/products" className="btn btn-outline btn-sm">
          Explore Catalog
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No saved items yet"
          description="Tap the heart icon on any product card to save it here."
          action={
            <Link to="/products" className="btn btn-primary">
              Browse Products
            </Link>
          }
        />
      ) : (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
