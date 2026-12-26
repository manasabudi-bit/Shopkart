
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./OrderSuccess.css";

function OrderSuccess() {
  const location = useLocation();
  const navigate = useNavigate();

  const order = location.state;

  // Prevent opening the page without order details
  if (!order) {
    return (
      <div className="success-page">
        <h2>No order details found!</h2>
        <button onClick={() => navigate("/")}>
          Go Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="success-page">

      <div className="success-card">

        <div className="success-icon">✓</div>

        <h1>Order Placed Successfully!</h1>

        <p className="success-message">
          Thank you for shopping with NovaShop.
          Your order has been confirmed!
        </p>

        <div className="order-info">
          <p>
            <strong>Order ID:</strong> {order.orderId}
          </p>

          <p>
            <strong>Order Date:</strong> {order.orderDate}
          </p>

          <p>
            <strong>Total Amount:</strong> ₹{order.total}
          </p>
        </div>

        <h3>Delivery Details</h3>

        <div className="customer-info">
          <p>{order.customer.name}</p>
          <p>{order.customer.phone}</p>
          <p>{order.customer.email}</p>
          <p>{order.customer.address}</p>
          <p>
            {order.customer.city} - {order.customer.pincode}
          </p>
        </div>

        <h3>Ordered Products</h3>

        <div className="ordered-products">
          {order.items.map((item) => (
            <div className="ordered-item" key={item.id}>
              <img src={item.image} alt={item.name} />

              <div>
                <h4>{item.name}</h4>
                <p>Quantity: {item.quantity}</p>
                <p>₹{item.price * item.quantity}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          className="continue-btn"
          onClick={() => navigate("/")}
        >
          Continue Shopping
        </button>

      </div>

    </div>
  );
}

export default OrderSuccess;
