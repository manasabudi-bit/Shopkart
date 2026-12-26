
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Categories from "./components/Categories";
import ProductSection from "./components/ProductSection";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import { CartProvider } from "./context/CartContext";
import OrderSuccess from "./pages/OrderSuccess";
import { useState } from "react";
import { WishlistProvider } from "./context/WishlistContext";
import Wishlist from "./pages/Wishlist";
import ProductDetails from "./pages/ProductDetails";

function App() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  return (
    <WishlistProvider>
    <CartProvider>
      <Navbar
       searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}/>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Hero />
             <Categories
             setSelectedCategory={setSelectedCategory}/>
             <ProductSection
                        selectedCategory={selectedCategory}
                        setSelectedCategory={setSelectedCategory}
                        searchTerm={searchTerm}
                      />
            </>
          }
        />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order-success" element={<OrderSuccess />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route
          path="/product/:id"
          element={<ProductDetails />}
        />
      </Routes>
    </CartProvider>
    </WishlistProvider>
  );
}
export default App;
