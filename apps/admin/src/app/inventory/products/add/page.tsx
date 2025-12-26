'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminAuth, db, firestoreOperations, storage, storageOperations } from '@pet-clinic/firebase';
import type { Product, ProductCategory } from '@pet-clinic/types';

const { doc, setDoc, collection, serverTimestamp } = firestoreOperations;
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

export default function AddProductPage() {
  const router = useRouter();
  const { user, role } = useAdminAuth();
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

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

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!formData.name || !formData.sku || !formData.price) {
      alert('Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      let primaryImage = null;

      // Upload image if provided
      if (imageFile) {
        const imageRef = ref(storage, `products/${Date.now()}_${imageFile.name}`);
        await uploadBytes(imageRef, imageFile);
        const imageUrl = await getDownloadURL(imageRef);
        primaryImage = {
          url: imageUrl,
          type: 'image' as const,
          name: imageFile.name
        };
      }

      const productData: Omit<Product, 'id'> = {
        name: formData.name,
        description: formData.description,
        shortDescription: formData.shortDescription,
        category: formData.category,
        subcategory: formData.subcategory || undefined,
        tags: formData.tags,
        forPetCategories: formData.forPetCategories,
        price: formData.price,
        mrp: formData.mrp || formData.price,
        discount: formData.mrp > formData.price 
          ? Math.round(((formData.mrp - formData.price) / formData.mrp) * 100)
          : 0,
        sku: formData.sku,
        stockQuantity: formData.stockQuantity,
        lowStockThreshold: formData.lowStockThreshold,
        isInStock: formData.stockQuantity > 0,
        images: primaryImage ? [primaryImage] : [],
        primaryImage: primaryImage || { url: '', type: 'image', name: '' },
        brand: formData.brand,
        manufacturer: formData.manufacturer || undefined,
        weight: formData.weight || undefined,
        dimensions: formData.dimensions || undefined,
        ingredients: formData.ingredients || undefined,
        nutritionalInfo: formData.nutritionalInfo || undefined,
        usageInstructions: formData.usageInstructions || undefined,
        requiresPrescription: formData.requiresPrescription,
        isActive: formData.isActive,
        isFeatured: formData.isFeatured,
        averageRating: 0,
        reviewCount: 0,
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any
      };

      const productsRef = collection(db, 'products');
      const newProductRef = doc(productsRef);
      await setDoc(newProductRef, productData);

      alert('Product added successfully!');
      router.push('/inventory');
    } catch (error) {
      console.error('Error adding product:', error);
      alert('Failed to add product');
    } finally {
      setSaving(false);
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm px-6 py-4">
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="text-2xl">←</button>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Add New Product</h1>
            <p className="text-gray-500 text-sm">Fill in the product details</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 max-w-4xl mx-auto">
        {/* Image Upload */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Product Image</h2>
          <div className="flex items-center gap-6">
            <div className="w-32 h-32 bg-gray-100 rounded-xl overflow-hidden flex items-center justify-center">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl">📦</span>
              )}
            </div>
            <div>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
                id="product-image"
              />
              <label
                htmlFor="product-image"
                className="inline-block px-4 py-2 bg-primary-600 text-white rounded-lg cursor-pointer hover:bg-primary-700"
              >
                Upload Image
              </label>
              <p className="text-sm text-gray-500 mt-2">PNG, JPG up to 5MB</p>
            </div>
          </div>
        </div>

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
                placeholder="e.g., DOG-FOOD-001"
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
                placeholder="Brief product description for listings"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Description *</label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={4}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
                placeholder="Detailed product description"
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

        {/* Pricing & Stock */}
        <div className="bg-white rounded-xl p-6 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Pricing & Stock</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={formData.price || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">MRP (₹)</label>
              <input
                type="number"
                min="0"
                value={formData.mrp || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, mrp: parseFloat(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Initial Stock</label>
              <input
                type="number"
                min="0"
                value={formData.stockQuantity || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, stockQuantity: parseInt(e.target.value) || 0 }))}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Low Stock Alert</label>
              <input
                type="number"
                min="0"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData(prev => ({ ...prev, lowStockThreshold: parseInt(e.target.value) || 10 }))}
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
            {saving ? 'Adding Product...' : 'Add Product'}
          </button>
        </div>
      </form>
    </div>
  );
}
