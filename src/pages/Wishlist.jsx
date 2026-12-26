
import React, { useContext } from "react";
import { WishlistContext } from "../context/WishlistContext";
import "./Wishlist.css";

function Wishlist() {
  const { wishlist, removeFromWishlist } = useContext(WishlistContext);

  return (
    <div className="wishlist-page">
      <h1>My Wishlist ❤️</h1>

      {wishlist.length === 0 ? (
        <div className="empty-wishlist">
          <h2>Your wishlist is empty!</h2>
          <p>Add your favourite products to your wishlist.</p>
        </div>
      ) : (
        <div className="wishlist-grid">
          {wishlist.map((product) => (
            <div className="wishlist-card" key={product.id}>
              <img src={product.image} alt={product.name} />

              <div className="wishlist-details">
                <h3>{product.name}</h3>
                <p>₹{product.price}</p>
                <p>⭐ {product.rating}</p>

                <button
                  onClick={() => removeFromWishlist(product.id)}
                >
                  Remove ❤️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Wishlist;
