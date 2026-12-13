import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';

export function AdminStorePanel({ onToast }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState('');
  const [productType, setProductType] = useState('fertilizer');
  const [category, setCategory] = useState('Compost');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [benefits, setBenefits] = useState('');
  const [applications, setApplications] = useState('');
  const [unit, setUnit] = useState('kg');
  const [pricePerUnit, setPricePerUnit] = useState('40');
  const [stock, setStock] = useState('100');
  const [imageFile, setImageFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadProducts = useCallback(() => {
    return api.getStoreProducts({ all: true })
      .then((res) => setProducts(res.products || []))
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load store catalog.', 'error');
      })
      .finally(() => setLoading(false));
  }, [onToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetForm = () => {
    setEditingId('');
    setProductType('fertilizer');
    setCategory('Compost');
    setName('');
    setDescription('');
    setBenefits('');
    setApplications('');
    setUnit('kg');
    setPricePerUnit('40');
    setStock('100');
    setImageFile(null);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setProductType(p.productType || 'fertilizer');
    setCategory(p.category || 'Compost');
    setName(p.name);
    setDescription(p.description);
    setBenefits((p.benefits || []).join(', '));
    setApplications((p.applications || []).join(', '));
    setUnit(p.unit);
    setPricePerUnit(String(p.pricePerUnit));
    setStock(String(p.stock));
    setImageFile(null);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const fd = new FormData();
      fd.append('productType', productType);
      fd.append('category', category.trim());
      fd.append('name', name.trim());
      fd.append('description', description.trim());
      fd.append('benefits', benefits);
      fd.append('applications', applications);
      fd.append('unit', unit);
      fd.append('pricePerUnit', pricePerUnit);
      fd.append('stock', stock);
      if (imageFile) fd.append('image', imageFile);

      if (editingId) {
        await api.adminUpdateProduct(editingId, fd);
        if (onToast) onToast('Product updated successfully.', 'success');
      } else {
        await api.adminCreateProduct(fd);
        if (onToast) onToast('New product added to store catalog.', 'success');
      }
      resetForm();
      await loadProducts();
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not save product.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleProductActive = async (p) => {
    try {
      const fd = new FormData();
      fd.append('isActive', String(!p.isActive));
      await api.adminUpdateProduct(p.id, fd);
      await loadProducts();
      if (onToast) onToast(`${p.name} ${p.isActive ? 'deactivated' : 'activated'}.`, 'success');
    } catch (error) {
      if (onToast) onToast(error.message, 'error');
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Store Catalog Management</h2>
          <p>Add, edit, restock, and toggle visibility of Biogas Store and Organic Fertilizer Store products.</p>
        </div>
      </div>

      <div className="tracker-card mb-20">
        <div className="card-header-flex">
          <h3>{editingId ? 'Edit Product' : 'Add New Store Product'}</h3>
          {editingId && (
            <button type="button" className="tbl-btn reject" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>
        <form onSubmit={handleSaveProduct} className="add-waste-form">
          <div className="form-row-3col">
            <div className="form-group-block">
              <label htmlFor="prd-type">Store Section</label>
              <select
                id="prd-type"
                value={productType}
                onChange={(e) => setProductType(e.target.value)}
                className="custom-form-select"
              >
                <option value="fertilizer">Fertilizer Store</option>
                <option value="biogas">Biogas Store</option>
              </select>
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-cat">Product Category</label>
              <input
                id="prd-cat"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Compost, Vermicompost, Household Biogas..."
                required
                className="custom-form-input"
              />
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-name">Product Name</label>
              <input
                id="prd-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="custom-form-input"
              />
            </div>
          </div>

          <div className="form-row-3col">
            <div className="form-group-block">
              <label htmlFor="prd-unit">Unit</label>
              <select
                id="prd-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="custom-form-select"
              >
                <option value="kg">kg</option>
                <option value="litre">litre</option>
                <option value="cylinder">cylinder</option>
                <option value="unit">unit</option>
              </select>
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-price">Price (₹ / unit)</label>
              <input
                id="prd-price"
                type="number"
                min="1"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                required
                className="custom-form-input"
              />
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-stock">Available Stock</label>
              <input
                id="prd-stock"
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
                className="custom-form-input"
              />
            </div>
          </div>

          <div className="form-row-2col">
            <div className="form-group-block">
              <label htmlFor="prd-desc">Description</label>
              <input
                id="prd-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="custom-form-input"
              />
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-img">Product Image (JPEG/PNG/WebP)</label>
              <input
                id="prd-img"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="custom-form-input file-input"
              />
            </div>
          </div>

          <div className="form-row-2col">
            <div className="form-group-block">
              <label htmlFor="prd-ben">Benefits (comma-separated)</label>
              <input
                id="prd-ben"
                type="text"
                value={benefits}
                onChange={(e) => setBenefits(e.target.value)}
                className="custom-form-input"
              />
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-app">Applications (comma-separated)</label>
              <input
                id="prd-app"
                type="text"
                value={applications}
                onChange={(e) => setApplications(e.target.value)}
                className="custom-form-input"
              />
            </div>
          </div>

          <button type="submit" className="add-waste-submit-btn" disabled={isSaving}>
            <span>{isSaving ? 'Saving...' : editingId ? 'Update Product' : 'Add Product'}</span>
          </button>
        </form>
      </div>

      <div className="tracker-card">
        <div className="card-header-flex">
          <h3>Product Inventory</h3>
          <span className="count-tag">{products.length} Products</span>
        </div>
        {loading ? (
          <p className="timeline-empty">Loading inventory...</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Store / Category</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="user-cell">
                        {p.imageUrl && (
                          <img src={resolveImageUrl(p.imageUrl)} alt={p.name} className="table-thumb" />
                        )}
                        <div>
                          <strong>{p.name}</strong>
                          <div className="text-dim small-text">{p.description}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="timeline-type-pill">{p.productType}</span>
                      <div className="small-text">{p.category}</div>
                    </td>
                    <td className="text-right"><strong>₹{p.pricePerUnit}/{p.unit}</strong></td>
                    <td className="text-right">{p.stock} {p.unit}</td>
                    <td>
                      <span className={`status-badge-chip ${p.isActive ? 'chip-green' : 'chip-red'}`}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons-row">
                        <button type="button" className="tbl-btn collect" onClick={() => startEdit(p)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`tbl-btn ${p.isActive ? 'reject' : 'approve'}`}
                          onClick={() => toggleProductActive(p)}
                        >
                          {p.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminStorePanel;
