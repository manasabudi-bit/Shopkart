
import React, { useContext, useState } from "react";
import { CartContext } from "../context/CartContext";
import "./checkout.css";
import { useNavigate } from "react-router-dom";

function Checkout() {
const { cart, cartTotal, clearCart } = useContext(CartContext);  
const navigate = useNavigate();

  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    pincode: "",
  });

  const handleChange = (e) => {
    setCustomer({
      ...customer,
      [e.target.name]: e.target.value,
    });
  };

const handleOrder = (e) => {
  e.preventDefault();

  if (cart.length === 0) {
    alert("Your cart is empty!");
    return;
  }

  // Generate order details
  const orderData = {
    orderId: "NOVA-" + Date.now(),
    customer: customer,
    items: cart,
    total: finalTotal,
    orderDate: new Date().toLocaleDateString(),
  };

  // Clear shopping cart
  clearCart();

  // Navigate to confirmation page
  navigate("/order-success", {
    state: orderData,
  });
};

  const deliveryCharge = cartTotal >= 1000 ? 0 : 50;
  const finalTotal = cartTotal + deliveryCharge;

  return (
    <div className="checkout-page">
      <h1>Checkout</h1>
      <p className="checkout-subtitle">
        Complete your details to place your order.
      </p>

      <div className="checkout-container">

        {/* Delivery Details */}
        <div className="delivery-section">
          <h2>Delivery Details</h2>

          <form onSubmit={handleOrder}>
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              placeholder="Enter your full name"
              value={customer.name}
              onChange={handleChange}
              required
            />

            <label>Phone Number</label>
            <input
              type="tel"
              name="phone"
              placeholder="Enter your phone number"
              value={customer.phone}
              onChange={handleChange}
              pattern="[0-9]{10}"
              title="Enter a valid 10-digit phone number"
              required
            />

            <label>Email Address</label>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={customer.email}
              onChange={handleChange}
              required
            />

            <label>Delivery Address</label>
            <textarea
              name="address"
              placeholder="House number, street and area"
              value={customer.address}
              onChange={handleChange}
              required
              />

            <div className="address-row">
              <div>
                <label>City</label>
                <input
                  type="text"
                  name="city"
                  placeholder="City"
                  value={customer.city}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label>PIN Code</label>
                <input
                  type="text"
                  name="pincode"
                  placeholder="PIN code"
                  value={customer.pincode}
                  onChange={handleChange}
                  pattern="[0-9]{6}"
                  title="Enter a valid 6-digit PIN code"
                  required
                />
              </div>
            </div>

            <button type="submit" className="place-order-btn">
              Place Order
            </button>
          </form>
        </div>

        {/* Order Summary */}
        <div className="order-summary">
          <h2>Order Summary</h2>

          {cart.length === 0 ? (
            <p>Your cart is empty.</p>
          ) : (
            <>
              {cart.map((item) => (
                <div className="checkout-item" key={item.id}>
                  <img src={item.image} alt={item.name} />

                  <div className="checkout-item-info">
                    <h4>{item.name}</h4>
                    <p>Quantity: {item.quantity}</p>
                    <p>₹{item.price * item.quantity}</p>
                  </div>
                </div>
              ))}

              <hr />

              <div className="summary-row">
                <span>Subtotal</span>
                <span>₹{cartTotal}</span>
              </div>

              <div className="summary-row">
                <span>Delivery Charge</span>
                <span>
                  {deliveryCharge === 0 ? "FREE" : `₹${deliveryCharge}`}
                </span>
              </div>

              <hr />

              <div className="summary-row final-total">
                <span>Total Amount</span>
                <span>₹{finalTotal}</span>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

export default Checkout;
