
import "../css/category.css";

function Categories({ setSelectedCategory }) {
  return (
    <section className="categories">
      <h2>Shop by Category</h2>

      <div className="category-container">

        {/* Women Category */}
        <div
          className="category-card"
          onClick={() => setSelectedCategory("Women")}
        >
          <div className="category-icon">👩</div>
          <p>Women</p>
        </div>

        {/* Men Category */}
        <div
          className="category-card"
          onClick={() => setSelectedCategory("Men")}
        >
          <div className="category-icon">👨</div>
          <p>Men</p>
        </div>

        {/* Kids Category */}
        <div
          className="category-card"
          onClick={() => setSelectedCategory("Kids")}
        >
          <div className="category-icon">👦</div>
          <p>Kids</p>
        </div>

      </div>
    </section>
  );
}

export default Categories;
