
import ProductCard from "./ProductCard";
import "../css/ProductSection.css";
import { products } from "../data/products";

function ProductSection({
  selectedCategory,
  setSelectedCategory,
  searchTerm
}) {

  const filteredProducts = products.filter((product) => {

    const matchesCategory =
      selectedCategory === "All" ||
      product.category === selectedCategory;

    const matchesSearch =
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.category.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <section className="product-section">

      <h2>
        {searchTerm
          ? `Search Results for "${searchTerm}"`
          : selectedCategory === "All"
          ? "Featured Products"
          : `${selectedCategory} Products`}
      </h2>

      <div className="filter-buttons">

        {["All", "Women", "Men", "Kids"].map((category) => (
          <button
            key={category}
            className={selectedCategory === category ? "active" : ""}
            onClick={() => setSelectedCategory(category)}
          >
            {category === "All" ? "All Products" : category}
          </button>
        ))}

      </div>

      <div className="product-grid">

        {filteredProducts.length > 0 ? (

          filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
            />
          ))

        ) : (

          <h3>No products found! Try another search.</h3>

        )}

      </div>

    </section>
  );
}

export default ProductSection;
