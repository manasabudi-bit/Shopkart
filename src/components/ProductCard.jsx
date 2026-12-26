
import { useContext, useState } from "react";
import { CartContext } from "../context/CartContext";
import { WishlistContext } from "../context/WishlistContext";
import "../css/ProductCard.css";
import { useNavigate } from "react-router-dom";

function ProductCard({ product }) {
  const navigate = useNavigate();
  const [showMessage, setShowMessage] = useState(false);

  const { addToCart } = useContext(CartContext);

  const {
    toggleWishlist,
    isInWishlist
  } = useContext(WishlistContext);

  const liked = isInWishlist(product.id);

  return (
    <div className="product-card">

      {/* Wishlist Heart */}
      <button
        className="wishlist-btn"
        onClick={() => toggleWishlist(product)}
      >
        {liked ? "❤️" : "🤍"}
      </button>

     <img
        src={product.image}
        alt={product.name}
        onClick={() => navigate(`/product/${product.id}`)}
        style={{ cursor: "pointer" }}
      />

     <h3
      onClick={() => navigate(`/product/${product.id}`)}
      style={{ cursor: "pointer" }}
    >
      {product.name}
    </h3>

      <p>₹{product.price}</p>
      <p>⭐ {product.rating}</p>
      {/* Add to Cart */}
      <button
        onClick={() => {
          addToCart(product);
          setShowMessage(true);

          setTimeout(() => {
            setShowMessage(false);
          }, 2000);
        }}
      >
        Add to Cart
      </button>
      {/* Cart Toast Message */}
      {showMessage && (
        <div className="toast-message">
          ✅ {product.name} added to cart!
        </div>
      )}
    </div>
  );
}
export default ProductCard;
