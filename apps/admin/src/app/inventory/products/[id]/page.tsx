'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAdminAuth, db, firestoreOperations, storage, storageOperations } from '@pet-clinic/firebase';
import type { Product, ProductCategory, InventoryLog } from '@pet-clinic/types';

const { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } = firestoreOperations;
const { ref, uploadBytes, getDownloadURL } = storageOperations;

const CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'food_dry', label: 'Dry Food' },
  { value: 'food_wet', label: 'Wet Food' },
  { value: 'food_treats', label: 'Treats' },
  { value: 'supplements', label: 'Supplements' },
  { value: 'medicines', label: 'Medicines' },
  { value: 'grooming', label: 'Grooming' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'toys', label: 'Toys' },
  { value: 'beds_furniture', label: 'Beds & Furniture' },
  { value: 'hygiene', label: 'Hygiene' },
  { value: 'travel', label: 'Travel' },
  { value: 'other', label: 'Other' }
];

const PET_CATEGORIES = ['dog', 'cat', 'bird', 'fish', 'rabbit', 'hamster', 'other'];

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const { user, role } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [stockAdjustment, setStockAdjustment] = useState({ type: 'add' as 'add' | 'remove', quantity: 0, reason: '' });
  const [showStockModal, setShowStockModal] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    shortDescription: '',
    category: 'food_dry' as ProductCategory,
    subcategory: '',
    tags: [] as string[],
    forPetCategories: [] as string[],
    price: 0,
    mrp: 0,
    sku: '',
    stockQuantity: 0,
    lowStockThreshold: 10,
    brand: '',
    manufacturer: '',
    weight: '',
    dimensions: '',
    ingredients: '',
    nutritionalInfo: '',
    usageInstructions: '',
    requiresPrescription: false,
    isActive: true,
    isFeatured: false
  });

  const fetchProduct = useCallback(async () => {
    if (!params.id) return;

    try {
      const productRef = doc(db, 'products', params.id as string);
      const productSnap = await getDoc(productRef);

      if (!productSnap.exists()) {
        router.push('/inventory');
        return;
      }

      const productData = { id: productSnap.id, ...productSnap.data() } as Product;
      setProduct(productData);

      setFormData({
        name: productData.name || '',
        description: productData.description || '',
        shortDescription: productData.shortDescription || '',
        category: productData.category || 'food_dry',
        subcategory: productData.subcategory || '',
        tags: productData.tags || [],
        forPetCategories: productData.forPetCategories || [],
        price: productData.price || 0,
        mrp: productData.mrp || 0,
        sku: productData.sku || '',
        stockQuantity: productData.stockQuantity || 0,
        lowStockThreshold: productData.lowStockThreshold || 10,
        brand: productData.brand || '',
        manufacturer: productData.manufacturer || '',
        weight: productData.weight || '',
        dimensions: productData.dimensions || '',
        ingredients: productData.ingredients || '',
        nutritionalInfo: productData.nutritionalInfo || '',
        usageInstructions: productData.usageInstructions || '',
        requiresPrescription: productData.requiresPrescription || false,
        isActive: productData.isActive ?? true,
        isFeatured: productData.isFeatured || false
      });
    } catch (error) {
      console.error('Error fetching product:', error);
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !user) return;

    setSaving(true);
    try {
      const updateData = {
        ...formData,
        isInStock: formData.stockQuantity > 0,
        discount: formData.mrp > formData.price 
          ? Math.round(((formData.mrp - formData.price) / formData.mrp) * 100)
          : 0,
        updatedAt: serverTimestamp()
      };

      await updateDoc(doc(db, 'products', product.id), updateData);
      alert('Product updated successfully!');
      router.push('/inventory');
    } catch (error) {
      console.error('Error updating product:', error);
      alert('Failed to update product');
    } finally {
      setSaving(false);
    }
  };

  const handleStockAdjustment = async () => {
    if (!product || !user || stockAdjustment.quantity <= 0) return;

    try {
      const previousStock = formData.stockQuantity;
      const newStock = stockAdjustment.type === 'add'
        ? previousStock + stockAdjustment.quantity
        : Math.max(0, previousStock - stockAdjustment.quantity);

      // Update product stock
      await updateDoc(doc(db, 'products', product.id), {
        stockQuantity: newStock,
        isInStock: newStock > 0,
        updatedAt: serverTimestamp()
      });

      // Log inventory change
      const inventoryLog: Omit<InventoryLog, 'id'> = {
        productId: product.id,
        type: stockAdjustment.type === 'add' ? 'stock_in' : 'stock_out',
        quantity: stockAdjustment.quantity,
        previousStock,
        newStock,
        reason: stockAdjustment.reason || undefined,
        performedBy: user.email || user.uid,
        createdAt: serverTimestamp() as any
      };

      await addDoc(collection(db, 'inventoryLogs'), inventoryLog);

      setFormData(prev => ({ ...prev, stockQuantity: newStock }));
      setShowStockModal(false);
      setStockAdjustment({ type: 'add', quantity: 0, reason: '' });
      alert('Stock updated successfully!');
    } catch (error) {
      console.error('Error adjusting stock:', error);
      alert('Failed to adjust stock');
    }
  };

  const togglePetCategory = (cat: string) => {
    setFormData(prev => ({
      ...prev,
      forPetCategories: prev.forPetCategories.includes(cat)
        ? prev.forPetCategories.filter(c => c !== cat)
        : [...prev.forPetCategories, cat]
    }));
  };

  if (!user || !['super_admin', 'doctor', 'staff'].includes(role || '')) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Access denied</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Product not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm px-6 py-4">
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="text-2xl">←</button>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Edit Product</h1>
            <p className="text-gray-500 text-sm">{product.name}</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 max-w-4xl mx-auto">
        {/* Basic Info */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Basic Information</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Brand *</label>
              <input
                type="text"
                required
                value={formData.brand}
                onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">SKU *</label>
              <input
                type="text"
                required
                value={formData.sku}
                onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
              <select
                required
                value={formData.category}
                onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value as ProductCategory }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Manufacturer</label>
              <input
                type="text"
                value={formData.manufacturer}
                onChange={(e) => setFormData(prev => ({ ...prev, manufacturer: e.target.value }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Short Description</label>
              <input
                type="text"
                value={formData.shortDescription}
                onChange={(e) => setFormData(prev => ({ ...prev, shortDescription: e.target.value }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                maxLength={200}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={4}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Pet Categories */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">For Pet Types</h2>
          <div className="flex flex-wrap gap-2">
            {PET_CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => togglePetCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  formData.forPetCategories.includes(cat)
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Pricing</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={formData.price}
                onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">MRP (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={formData.mrp}
                onChange={(e) => setFormData(prev => ({ ...prev, mrp: parseFloat(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="flex items-end">
              {formData.mrp > formData.price && (
                <p className="text-green-600 font-medium">
                  {Math.round(((formData.mrp - formData.price) / formData.mrp) * 100)}% off
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Stock */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Stock & Inventory</h2>
            <button
              type="button"
              onClick={() => setShowStockModal(true)}
              className="text-primary-600 text-sm font-medium"
            >
              Adjust Stock
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Current Stock</label>
              <input
                type="number"
                readOnly
                value={formData.stockQuantity}
                className="w-full px-4 py-2 border rounded-lg bg-gray-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Low Stock Threshold</label>
              <input
                type="number"
                min="0"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData(prev => ({ ...prev, lowStockThreshold: parseInt(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Additional Details */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Additional Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Weight</label>
              <input
                type="text"
                value={formData.weight}
                onChange={(e) => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                placeholder="e.g., 1kg, 500g"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Dimensions</label>
              <input
                type="text"
                value={formData.dimensions}
                onChange={(e) => setFormData(prev => ({ ...prev, dimensions: e.target.value }))}
                placeholder="e.g., 20x10x5 cm"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Ingredients</label>
              <textarea
                value={formData.ingredients}
                onChange={(e) => setFormData(prev => ({ ...prev, ingredients: e.target.value }))}
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Nutritional Information</label>
              <textarea
                value={formData.nutritionalInfo}
                onChange={(e) => setFormData(prev => ({ ...prev, nutritionalInfo: e.target.value }))}
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Usage Instructions</label>
              <textarea
                value={formData.usageInstructions}
                onChange={(e) => setFormData(prev => ({ ...prev, usageInstructions: e.target.value }))}
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Status Toggles */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Status</h2>
          
          <div className="space-y-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                className="w-5 h-5 text-primary-600 rounded"
              />
              <div>
                <p className="font-medium text-gray-800">Active</p>
                <p className="text-sm text-gray-500">Product is visible in the store</p>
              </div>
            </label>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={formData.isFeatured}
                onChange={(e) => setFormData(prev => ({ ...prev, isFeatured: e.target.checked }))}
                className="w-5 h-5 text-primary-600 rounded"
              />
              <div>
                <p className="font-medium text-gray-800">Featured</p>
                <p className="text-sm text-gray-500">Show in featured products section</p>
              </div>
            </label>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={formData.requiresPrescription}
                onChange={(e) => setFormData(prev => ({ ...prev, requiresPrescription: e.target.checked }))}
                className="w-5 h-5 text-primary-600 rounded"
              />
              <div>
                <p className="font-medium text-gray-800">Requires Prescription</p>
                <p className="text-sm text-gray-500">Only available with valid prescription</p>
              </div>
            </label>
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Stock Adjustment Modal */}
      {showStockModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Adjust Stock</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Adjustment Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStockAdjustment(prev => ({ ...prev, type: 'add' }))}
                    className={`flex-1 py-2 rounded-lg font-medium ${
                      stockAdjustment.type === 'add'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Add Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockAdjustment(prev => ({ ...prev, type: 'remove' }))}
                    className={`flex-1 py-2 rounded-lg font-medium ${
                      stockAdjustment.type === 'remove'
                        ? 'bg-red-600 text-white'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    Remove Stock
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={stockAdjustment.quantity}
                  onChange={(e) => setStockAdjustment(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <input
                  type="text"
                  value={stockAdjustment.reason}
                  onChange={(e) => setStockAdjustment(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="e.g., New shipment, Damaged goods"
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  Current stock: <span className="font-medium">{formData.stockQuantity}</span>
                </p>
                <p className="text-sm text-gray-600">
                  New stock: <span className="font-medium">
                    {stockAdjustment.type === 'add'
                      ? formData.stockQuantity + stockAdjustment.quantity
                      : Math.max(0, formData.stockQuantity - stockAdjustment.quantity)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowStockModal(false)}
                className="flex-1 py-2 border rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStockAdjustment}
                disabled={stockAdjustment.quantity <= 0}
                className="flex-1 py-2 bg-primary-600 text-white rounded-lg font-medium disabled:opacity-50"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
