
import "../css/Navbar.css";
import { useContext } from "react";
import { CartContext } from "../context/CartContext";
import { Link } from "react-router-dom";

function Navbar({ searchTerm, setSearchTerm }) {
  const { cartCount } = useContext(CartContext);

  return (
    <nav className="navbar">

      <div className="logo">
        🛍️ NovaShop
      </div>

      <div className="search-box">
        <input
          type="text"
          placeholder="Search for products, brands and more..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <span>🔍</span>
      </div>

      <div className="nav-items">

        <Link to="/wishlist" className="nav-item">
  ♡
  <span>Wishlist</span>
</Link>

        <div className="nav-item">
          🔔
        </div>

        <Link to="/cart" className="nav-item">
          🛒
          <span>Cart ({cartCount})</span>
        </Link>

      </div>

    </nav>
  );
}

export default Navbar;
