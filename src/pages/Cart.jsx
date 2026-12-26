import { useContext } from "react";
import { CartContext } from "../context/CartContext";
import { useNavigate } from "react-router-dom";
import "./Cart.css";

function Cart() {
  const navigate = useNavigate();

  const {
    cart,
    removeFromCart,
    changeQuantity,
    cartTotal
  } = useContext(CartContext);

  return (
    <div className="cart-page">
      <h2>My Shopping Cart</h2>

      {cart.length === 0 ? (
        <h3>Your cart is empty!</h3>
      ) : (
        <>
          <div className="cart-layout">
          <div className="cart-items">
            {cart.map((item) => (
              <div
                className="cart-item"
                key={`${item.id}-${item.size ?? ""}`}
              >
                <img src={item.image} alt={item.name} />

                <div className="cart-details">
                  <h3>{item.name}</h3>
                  <p>₹{item.price}</p>

                  {item.size && (
                    <p>Size: {item.size}</p>
                  )}

                  <div className="quantity">
                    <button
                      onClick={() =>
                        changeQuantity(item.id, -1, item.size)
                      }
                    >
                      -
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      onClick={() =>
                        changeQuantity(item.id, 1, item.size)
                      }
                    >
                      +
                    </button>
                  </div>

                  <button
                    onClick={() =>
                      removeFromCart(item.id, item.size)
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="cart-summary">
            <h3>Order Summary</h3>

            <p>Subtotal: ₹{cartTotal}</p>

            <p>
              Delivery: {cartTotal >= 1000 ? "Free" : "₹50"}
            </p>

            <hr />

            <h3>
              Total: ₹{cartTotal + (cartTotal >= 1000 ? 0 : 50)}
            </h3>

            <button
              className="checkout-btn"
              onClick={() => navigate("/checkout")}
            >
              Proceed to Checkout →
            </button>
          </div>
          </div>
        </>
      )}
    </div>
  );
}

export default Cart;