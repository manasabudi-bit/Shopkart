import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import ProductCard from '../components/ProductCard';
import SafeImage from '../components/SafeImage';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80';

const CATEGORY_TILES = [
  {
    name: 'Women',
    subtitle: 'Handloom kurtas, dresses & tailoring',
    image:
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Men',
    subtitle: 'Oxford shirts, polos & outerwear',
    image:
      'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Kids',
    subtitle: 'Soft organic cotton & festive sets',
    image:
      'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=80',
  },
];

export default function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadHomeProducts() {
    setLoading(true);
    setError('');
    try {
      const [featRes, bestRes] = await Promise.all([
        api.get('/products?featured=true&limit=4'),
        api.get('/products?bestSeller=true&limit=4'),
      ]);
      setFeatured(featRes.products || []);
      setBestSellers(bestRes.products || []);
    } catch (err) {
      setError(err.message || 'Could not load products from the backend.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHomeProducts();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">New Season · Curated Wardrobe</span>
            <h1 className="hero-title">Tailored essentials for Women, Men &amp; Kids.</h1>
            <p className="hero-desc">
              Clean silhouettes, breathable natural fabrics, and dependable everyday pieces — powered
              by a transparent order &amp; inventory automation engine.
            </p>
            <div className="hero-cta-row">
              <Link to="/products" className="btn btn-teal btn-lg">
                Shop Now
              </Link>
              <Link to="/products?category=Women" className="btn btn-outline btn-lg">
                Explore Women
              </Link>
            </div>
            <div className="hero-metrics">
              <div className="hero-metric">
                <strong>₹1,000+</strong>
                <span>Free delivery threshold</span>
              </div>
              <div className="hero-metric">
                <strong>3 Categories</strong>
                <span>Women · Men · Kids</span>
              </div>
              <div className="hero-metric">
                <strong>Real-Time</strong>
                <span>Automated stock alerts</span>
              </div>
            </div>
          </div>

          <div className="hero-media">
            <SafeImage
              src={HERO_IMAGE}
              alt="ShopKart contemporary fashion collection"
              category="Women"
              loading="eager"
            />
            <div className="hero-media-caption">
              <div>
                <strong>Demo Alert Trigger Ready</strong>
                <span>Order 1 Teal Handloom Linen Kurta (6 → 5)</span>
              </div>
              <Link to="/products?search=Teal%20Handloom" className="btn btn-teal btn-sm">
                View
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="home-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Shop by Category</h2>
              <p className="section-subtitle">Thoughtfully edited wardrobes across three collections.</p>
            </div>
            <Link to="/products" className="btn btn-outline btn-sm">
              View All Products
            </Link>
          </div>

          <div className="category-grid">
            {CATEGORY_TILES.map((cat) => (
              <Link
                key={cat.name}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="category-tile"
              >
                <SafeImage src={cat.image} alt={`${cat.name} collection`} category={cat.name} />
                <div className="category-tile-overlay">
                  <h3>{cat.name}</h3>
                  <span>{cat.subtitle} →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="home-section home-section-alt">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Featured Pieces</h2>
              <p className="section-subtitle">Fresh highlights fetched live from MongoDB.</p>
            </div>
            <Link to="/products" className="btn btn-outline btn-sm">
              Browse Catalog
            </Link>
          </div>

          <ErrorBanner message={error} onRetry={loadHomeProducts} />
          {loading ? (
            <LoadingState message="Loading featured styles..." />
          ) : featured.length === 0 && !error ? (
            <p className="page-subtitle">No featured products yet. Run the backend seed script to populate the catalog.</p>
          ) : (
            <div className="product-grid">
              {featured.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Best Sellers */}
      <section className="home-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Best Sellers</h2>
              <p className="section-subtitle">Customer favorites across every season.</p>
            </div>
            <Link to="/products?sort=rating_desc" className="btn btn-outline btn-sm">
              Top Rated
            </Link>
          </div>

          {loading ? (
            <LoadingState message="Loading best sellers..." />
          ) : (
            <div className="product-grid">
              {bestSellers.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Portfolio Automation Spotlight */}
      <section className="home-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="automation-band">
            <div>
              <h2>Automated Order &amp; Inventory Engine</h2>
              <p>
                Every checkout runs through reusable backend services that verify prices on the
                server, prevent overselling and duplicate submissions, trigger deduplicated low-stock
                alerts, restock cancellations exactly once, and log every step for admin inspection.
              </p>
              <Link to="/admin/automation" className="btn btn-teal">
                Inspect Automation Activity
              </Link>
            </div>

            <div className="automation-steps">
              <div className="automation-step-card">
                <strong>01 · Server Validation</strong>
                <span>Recomputes subtotal, ₹50/free delivery fee, and verifies stock safely.</span>
              </div>
              <div className="automation-step-card">
                <strong>02 · Low-Stock Alerts</strong>
                <span>Auto-creates 1 active alert at ≤ 5 units and resolves it when restocked.</span>
              </div>
              <div className="automation-step-card">
                <strong>03 · Single Restock</strong>
                <span>Cancelled orders atomically restore inventory once, never twice.</span>
              </div>
              <div className="automation-step-card">
                <strong>04 · Audit Trail</strong>
                <span>In-app notifications &amp; activity logs track each event honestly.</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
