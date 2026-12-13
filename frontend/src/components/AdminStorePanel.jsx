import { useCallback, useEffect, useState } from 'react';
import { api, resolveImageUrl } from '../api.js';

export function AdminStorePanel({ onDashboardRefresh, onToast }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit Product Form
  const [editingId, setEditingId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [benefits, setBenefits] = useState('');
  const [applications, setApplications] = useState('');
  const [unit, setUnit] = useState('kg');
  const [pricePerUnit, setPricePerUnit] = useState('40');
  const [stock, setStock] = useState('100');
  const [imageFile, setImageFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadStoreData = useCallback(() => {
    return Promise.all([
      api.getStoreProducts(true),
      api.adminGetFertilizerOrders(),
    ])
      .then(([prodRes, ordRes]) => {
        setProducts(prodRes.products || []);
        setOrders(ordRes.orders || []);
      })
      .catch((error) => {
        if (onToast) onToast(error.message || 'Could not load store management data.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onToast]);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  const resetForm = () => {
    setEditingId('');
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
        if (onToast) onToast('New product added to store.', 'success');
      }
      resetForm();
      await loadStoreData();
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
      await loadStoreData();
      if (onToast) onToast(`${p.name} ${p.isActive ? 'deactivated' : 'activated'}.`, 'success');
    } catch (error) {
      if (onToast) onToast(error.message, 'error');
    }
  };

  const handleOrderStatusChange = async (orderId, newStatus) => {
    try {
      const res = await api.adminUpdateFertilizerOrderStatus(orderId, { status: newStatus });
      if (onToast) onToast(res.message || 'Order status updated.', 'success');
      await loadStoreData();
      if (onDashboardRefresh) await onDashboardRefresh();
    } catch (error) {
      if (onToast) onToast(error.message || 'Could not update order status.', 'error');
    }
  };

  return (
    <div className="page-section">
      <div className="section-header">
        <div>
          <h2>Fertilizer Store & Order Management</h2>
          <p>Manage EcoGas Organic Store catalog, prices, stock, product images, and customer fertilizer orders.</p>
        </div>
      </div>

      {/* Add / Edit Product Form */}
      <div className="tracker-card mb-20">
        <div className="card-header-flex">
          <h3>{editingId ? 'Edit Fertilizer Product' : 'Add New Fertilizer Product'}</h3>
          {editingId && (
            <button type="button" className="tbl-btn reject" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>
        <form onSubmit={handleSaveProduct} className="add-waste-form">
          <div className="form-row-3col">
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
          </div>

          <div className="form-row-2col">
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

          <div className="form-row-2col">
            <div className="form-group-block">
              <label htmlFor="prd-ben">Benefits (comma-separated)</label>
              <input
                id="prd-ben"
                type="text"
                value={benefits}
                onChange={(e) => setBenefits(e.target.value)}
                placeholder="Improves soil aeration, Chemical-free"
                className="custom-form-input"
              />
            </div>
            <div className="form-group-block">
              <label htmlFor="prd-app">Agricultural Applications (comma-separated)</label>
              <input
                id="prd-app"
                type="text"
                value={applications}
                onChange={(e) => setApplications(e.target.value)}
                placeholder="Kitchen gardens, Organic farming"
                className="custom-form-input"
              />
            </div>
          </div>

          <button type="submit" className="add-waste-submit-btn" disabled={isSaving}>
            <span>{isSaving ? 'Saving...' : editingId ? 'Update Product' : 'Add Product'}</span>
          </button>
        </form>
      </div>

      {/* Product Inventory Table */}
      <div className="tracker-card mb-20">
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

      {/* Fertilizer Orders Table */}
      <div className="tracker-card">
        <div className="card-header-flex">
          <h3>Customer Fertilizer Orders</h3>
          <span className="count-tag">{orders.length} Orders</span>
        </div>
        {orders.length === 0 ? (
          <p className="timeline-empty">No fertilizer orders placed yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Order / Customer</th>
                  <th>Items</th>
                  <th className="text-right">Total</th>
                  <th>Payment</th>
                  <th>Address</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="order-id-badge">{o.orderId}</span>
                      <div><strong>{o.userName}</strong></div>
                      <div className="text-dim small-text">{o.contactPhone}</div>
                    </td>
                    <td>
                      {o.items.map((it, idx) => (
                        <div key={idx} className="small-text">
                          {it.name} × {it.quantity} {it.unit}
                        </div>
                      ))}
                    </td>
                    <td className="text-right"><strong>₹{o.totalAmount}</strong></td>
                    <td>
                      <div>{o.paymentMethod}</div>
                      <div className="text-dim small-text">{o.paymentStatus}</div>
                    </td>
                    <td className="text-dim small-text">{o.deliveryAddress}</td>
                    <td>
                      <select
                        value={o.status}
                        onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                        className="status-select sel-green"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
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
