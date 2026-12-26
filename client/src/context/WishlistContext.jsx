import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WishlistContext = createContext(null);
const WISHLIST_STORAGE_KEY = 'shopkart_wishlist_v1';

function readLocalWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState(() => readLocalWishlist());
  const lastUserIdRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      lastUserIdRef.current = null;
      return;
    }
    if (lastUserIdRef.current === user.id) return;
    lastUserIdRef.current = user.id;

    let cancelled = false;
    async function syncWishlist() {
      try {
        const remote = await api.get('/account/wishlist');
        const local = readLocalWishlist();
        const byId = new Map();
        for (const p of [...(remote.wishlist || []), ...local]) {
          if (p && p._id) byId.set(String(p._id), p);
        }
        const merged = Array.from(byId.values());
        if (!cancelled) setItems(merged);
        await api.put('/account/wishlist', { productIds: merged.map((p) => p._id) });
      } catch {
        // retain local list
      }
    }
    syncWishlist();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  const isWishlisted = useCallback(
    (productId) => items.some((p) => String(p._id) === String(productId)),
    [items]
  );

  const toggleWishlist = useCallback(
    (product) => {
      if (!product || !product._id) return;
      const pid = String(product._id);
      const exists = items.some((p) => String(p._id) === pid);
      const next = exists ? items.filter((p) => String(p._id) !== pid) : [product, ...items];
      setItems(next);

      if (isAuthenticated) {
        api.put('/account/wishlist', { productIds: next.map((p) => p._id) }).catch(() => {});
      }

      if (exists) {
        showToast(`Removed "${product.name}" from wishlist.`);
      } else {
        showToast(`Saved "${product.name}" to your wishlist.`);
      }
    },
    [isAuthenticated, items, showToast]
  );

  return (
    <WishlistContext.Provider value={{ items, count: items.length, isWishlisted, toggleWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
