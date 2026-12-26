import { useParams, Link } from "react-router-dom";
import { useContext, useState } from "react";
import { products } from "../data/products";
import { CartContext } from "../context/CartContext";
import { WishlistContext } from "../context/WishlistContext";
import "../css/ProductDetails.css";


function ProductDetails() {
  const { id } = useParams();

  const product = products.find(
    (item) => item.id === Number(id)
  );

  const { addToCart } = useContext(CartContext);
  const { toggleWishlist, isInWishlist } =
    useContext(WishlistContext);

  const [showMessage, setShowMessage] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const [selectedSize, setSelectedSize] = useState("");
  const [sizeError, setSizeError] = useState(false);

  if (!product) {
    return (
      <div className="details-not-found">
        <h2>Product not found</h2>
        <Link to="/">Back to Home</Link>
      </div>
    );
  }
  const nonClothingIds = [7, 11, 16, 17, 20, 24, 28, 29];

const needsSize = !nonClothingIds.includes(product.id);

const sizes = product.category === "Kids"
  ? ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y"]
  : ["S", "M", "L", "XL", "XXL"];

const handleAddToCart = () => {
  if (needsSize && !selectedSize) {
    setSizeError(true);
    return;
  }

  addToCart(
    { ...product, size: needsSize ? selectedSize : "" },
    quantity
  );

  setShowMessage(true);

  setTimeout(() => {
    setShowMessage(false);
  }, 2000);
};

  return (

    <div className="details-container">
      <Link to="/" className="details-back">
        ← Back to Shop
      </Link>

      <div className="details-layout">
        <img
          className="details-image"
          src={product.image}
          alt={product.name}
        />

        <div className="details-info">
          <p className="details-category">
            {product.category}
          </p>

          <h1>{product.name}</h1>

          <p className="details-price">
            ₹{product.price}
          </p>

          {product.rating != null && (
            <p>⭐ {product.rating}</p>
          )}

          <p className="details-description">
            {product.description ||
              `Explore ${product.name} in our ${product.category} collection.`}
          </p>

              {needsSize && (
                <div className="details-size">
                    <p>Select Size</p>

                    <div className="details-size-options">
                    {sizes.map((size) => (
                        <button
                        key={size}
                        type="button"
                        className={selectedSize === size ? "size-selected" : ""}
                        aria-pressed={selectedSize === size}
                        onClick={() => {
                            setSelectedSize(size);
                            setSizeError(false);
                        }}
                        >
                        {size}
                        </button>
                    ))}
                    </div>

                    {sizeError && (
                    <p className="size-error">Please select a size first.</p>
                    )}
                </div>
                )}


                    <div className="details-quantity">
            <span>Quantity</span>

            <div className="details-quantity-controls">
                <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity === 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                −
                </button>

                <span>{quantity}</span>

                <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => q + 1)}
                >
                +
                </button>
            </div>
            </div>

          <div className="details-actions">
            <button onClick={handleAddToCart}>
              Add to Cart
            </button>

            <button
              className="details-wishlist"
              onClick={() => toggleWishlist(product)}
            >
              {isInWishlist(product.id) ? "❤️" : "🤍"}
            </button>
          </div>

          {showMessage && (
            <p className="details-message">
              ✅ Added to cart!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductDetails;