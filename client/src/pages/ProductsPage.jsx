import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import ProductCard from '../components/ProductCard';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';

const CATEGORIES = ['All', 'Women', 'Men', 'Kids'];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const activeCategory = searchParams.get('category') || 'All';
  const activeSort = searchParams.get('sort') || 'featured';
  const urlSearch = searchParams.get('search') || '';
  const urlMinPrice = searchParams.get('minPrice') || '';
  const urlMaxPrice = searchParams.get('maxPrice') || '';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [minPrice, setMinPrice] = useState(urlMinPrice);
  const [maxPrice, setMaxPrice] = useState(urlMaxPrice);

  useEffect(() => {
    setSearchInput(urlSearch);
    setMinPrice(urlMinPrice);
    setMaxPrice(urlMaxPrice);
  }, [urlSearch, urlMinPrice, urlMaxPrice]);

  async function fetchProducts() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (activeCategory !== 'All') params.set('category', activeCategory);
      if (urlSearch.trim()) params.set('search', urlSearch.trim());
      if (urlMinPrice) params.set('minPrice', urlMinPrice);
      if (urlMaxPrice) params.set('maxPrice', urlMaxPrice);
      if (activeSort) params.set('sort', activeSort);
      params.set('limit', '60');

      const data = await api.get(`/products?${params.toString()}`);
      setProducts(data.products || []);
      setTotal(Number(data.total) || 0);
    } catch (err) {
      setError(err.message || 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, [activeCategory, activeSort, urlSearch, urlMinPrice, urlMaxPrice]);

  function updateParam(patch) {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === 'All') {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    setSearchParams(next);
  }

  function handleFilterSubmit(e) {
    e.preventDefault();
    updateParam({
      search: searchInput.trim(),
      minPrice: minPrice.trim(),
      maxPrice: maxPrice.trim(),
    });
  }

  function handleClear() {
    setSearchInput('');
    setMinPrice('');
    setMaxPrice('');
    setSearchParams({});
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {activeCategory === 'All' ? 'All Products' : `${activeCategory}'s Collection`}
          </h1>
          <p className="page-subtitle">
            Browse real inventory across Women, Men, and Kids with live stock status.
          </p>
        </div>
      </div>

      <div className="category-tabs" role="tablist" aria-label="Filter by category">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={activeCategory === cat}
            className={`category-tab ${activeCategory === cat ? 'active' : ''}`}
            onClick={() => updateParam({ category: cat })}
          >
            {cat}
          </button>
        ))}
      </div>

      <form className="card shop-toolbar" onSubmit={handleFilterSubmit}>
        <div className="form-group search-field">
          <label htmlFor="shop-search" className="form-label">Search</label>
          <input
            id="shop-search"
            type="search"
            className="form-input"
            placeholder="Product name, color, or fabric..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="min-price" className="form-label">Min Price (₹)</label>
          <input
            id="min-price"
            type="number"
            min="0"
            className="form-input"
            placeholder="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="max-price" className="form-label">Max Price (₹)</label>
          <input
            id="max-price"
            type="number"
            min="0"
            className="form-input"
            placeholder="5000"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="sort-select" className="form-label">Sort By</label>
          <select
            id="sort-select"
            className="form-select"
            value={activeSort}
            onChange={(e) => updateParam({ sort: e.target.value })}
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Rating: High to Low</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit" className="btn btn-primary">
            Apply
          </button>
          <button type="button" className="btn btn-outline" onClick={handleClear}>
            Reset
          </button>
        </div>
      </form>

      <ErrorBanner message={error} onRetry={fetchProducts} />

      {!loading && !error && (
        <div className="results-meta">
          <span>
            Showing <strong>{products.length}</strong> of <strong>{total}</strong> product(s)
          </span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Fetching catalog..." />
      ) : products.length === 0 ? (
        <EmptyState
          title="No matching products found"
          description="Try clearing your price range or searching for another item."
          action={
            <button type="button" className="btn btn-primary" onClick={handleClear}>
              Clear All Filters
            </button>
          }
        />
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
