
import { createContext, useState } from "react";
export const CartContext = createContext();
export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  function clearCart() {
  setCart([]);
}
// Add product to cart
function addToCart(product, quantity = 1) {
  if (!Number.isInteger(quantity) || quantity < 1) return;

  const size = product.size ?? "";

  setCart((previousCart) => {
    const existingProduct = previousCart.find(
      (item) =>
        item.id === product.id &&
        (item.size ?? "") === size
    );

    if (existingProduct) {
      return previousCart.map((item) =>
        item.id === product.id &&
        (item.size ?? "") === size
          ? { ...item, quantity: item.quantity + quantity }
          : item
      );
    }

    return [...previousCart, { ...product, size, quantity }];
  });
}

// Remove a specific product and size
function removeFromCart(id, size = "") {
  setCart((previousCart) =>
    previousCart.filter(
      (item) =>
        !(item.id === id && (item.size ?? "") === size)
    )
  );
}

// Increase or decrease a specific product and size
function changeQuantity(id, change, size = "") {
  setCart((previousCart) =>
    previousCart
      .map((item) =>
        item.id === id && (item.size ?? "") === size
          ? { ...item, quantity: item.quantity + change }
          : item
      )
      .filter((item) => item.quantity > 0)
  );
}
  // Calculate total items
  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );
  // Calculate total price
  const cartTotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );
  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        changeQuantity,
        cartCount,
        cartTotal,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

