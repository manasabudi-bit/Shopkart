import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import { calculateCartTotals } from '../utils/format';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'shopkart_cart_v1';

function readLocalCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCart(items) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function mergeCartLists(localItems, serverItems) {
  const map = new Map();
  for (const item of [...serverItems, ...localItems]) {
    const product = item.product;
    const productId = item.productId || product?._id;
    if (!productId || !product) continue;
    const size = item.size || product.sizes?.[0] || 'M';
    const key = `${productId}::${size}`;
    const maxStock = Number(product.stock ?? 0);
    if (maxStock <= 0) continue;

    const existing = map.get(key);
    const nextQty = existing ? Math.max(existing.quantity, Number(item.quantity || 1)) : Number(item.quantity || 1);
    map.set(key, {
      productId: String(productId),
      size,
      quantity: Math.min(nextQty, maxStock),
      product,
    });
  }
  return Array.from(map.values());
}

export function CartProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState(() => readLocalCart());
  const syncingRef = useRef(false);
  const lastUserIdRef = useRef(null);

  // Persist guest cart in localStorage whenever items change
  useEffect(() => {
    writeLocalCart(items);
  }, [items]);

  // Sync guest cart with backend when a user logs in
  useEffect(() => {
    if (!isAuthenticated || !user) {
      lastUserIdRef.current = null;
      return;
    }
    if (lastUserIdRef.current === user.id) return;
    lastUserIdRef.current = user.id;

    let cancelled = false;
    async function syncOnLogin() {
      syncingRef.current = true;
      try {
        const remote = await api.get('/account/cart');
        const local = readLocalCart();
        const merged = mergeCartLists(local, remote.cart || []);
        if (!cancelled) {
          setItems(merged);
        }
        await api.put('/account/cart', {
          items: merged.map((i) => ({ productId: i.productId, size: i.size, quantity: i.quantity })),
        });
      } catch {
        // Keep local cart if backend sync is unavailable
      } finally {
        syncingRef.current = false;
      }
    }
    syncOnLogin();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  const persistRemote = useCallback(
    async (nextItems) => {
      if (!isAuthenticated || syncingRef.current) return;
      try {
        await api.put('/account/cart', {
          items: nextItems.map((i) => ({
            productId: i.productId,
            size: i.size,
            quantity: i.quantity,
          })),
        });
      } catch {
        // Silently retain client state; checkout validates server-side
      }
    },
    [isAuthenticated]
  );

  const addToCart = useCallback(
    (product, { size, quantity = 1 } = {}) => {
      if (!product || !product._id) return false;
      const available = Number(product.stock ?? 0);
      if (available <= 0) {
        showToast(`${product.name} is currently out of stock.`, 'warning');
        return false;
      }

      const chosenSize = size || product.sizes?.[0] || 'M';
      const productId = String(product._id);
      let blocked = false;
      let nextSnapshot = null;

      setItems((prev) => {
        const totalInCart = prev
          .filter((i) => i.productId === productId)
          .reduce((sum, i) => sum + i.quantity, 0);

        if (totalInCart + quantity > available) {
          blocked = true;
          return prev;
        }

        const idx = prev.findIndex((i) => i.productId === productId && i.size === chosenSize);
        let next;
        if (idx >= 0) {
          next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + quantity,
            product,
          };
        } else {
          next = [...prev, { productId, size: chosenSize, quantity, product }];
        }
        nextSnapshot = next;
        return next;
      });

      if (blocked) {
        showToast(`Cannot add more than ${available} available unit(s) of ${product.name}.`, 'warning');
        return false;
      }
      if (nextSnapshot) {
        persistRemote(nextSnapshot);
      }
      showToast(`Added "${product.name}" to your cart.`);
      return true;
    },
    [persistRemote, showToast]
  );

  const updateQuantity = useCallback(
    (productId, size, nextQty) => {
      const pid = String(productId);
      let nextSnapshot = null;
      let hitLimit = null;

      setItems((prev) => {
        const target = prev.find((i) => i.productId === pid && i.size === size);
        if (!target) return prev;

        if (nextQty <= 0) {
          const filtered = prev.filter((i) => !(i.productId === pid && i.size === size));
          nextSnapshot = filtered;
          return filtered;
        }

        const available = Number(target.product?.stock ?? 0);
        const otherSizesQty = prev
          .filter((i) => i.productId === pid && i.size !== size)
          .reduce((sum, i) => sum + i.quantity, 0);
        const maxForLine = Math.max(0, available - otherSizesQty);

        if (nextQty > maxForLine) {
          hitLimit = available;
          return prev;
        }

        const next = prev.map((i) =>
          i.productId === pid && i.size === size ? { ...i, quantity: nextQty } : i
        );
        nextSnapshot = next;
        return next;
      });

      if (hitLimit !== null) {
        showToast(`Only ${hitLimit} unit(s) available in stock.`, 'warning');
      } else if (nextSnapshot) {
        persistRemote(nextSnapshot);
      }
    },
    [persistRemote, showToast]
  );

  const removeFromCart = useCallback(
    (productId, size) => {
      const pid = String(productId);
      setItems((prev) => {
        const next = prev.filter((i) => !(i.productId === pid && i.size === size));
        persistRemote(next);
        return next;
      });
      showToast('Item removed from cart.', 'success');
    },
    [persistRemote, showToast]
  );

  const clearCart = useCallback(() => {
    setItems([]);
    writeLocalCart([]);
    persistRemote([]);
  }, [persistRemote]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [items]
  );

  const totals = useMemo(() => calculateCartTotals(items), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
