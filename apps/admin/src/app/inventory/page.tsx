'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAdminAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Product, Order, InventoryLog } from '@pet-clinic/types';

const { collection, query, where, getDocs, orderBy, doc, updateDoc, serverTimestamp } = firestoreOperations;

const CATEGORY_LABELS: Record<string, string> = {
  food_dry: 'Dry Food',
  food_wet: 'Wet Food',
  food_treats: 'Treats',
  supplements: 'Supplements',
  medicines: 'Medicines',
  grooming: 'Grooming',
  accessories: 'Accessories',
  toys: 'Toys',
  beds_furniture: 'Beds & Furniture',
  hygiene: 'Hygiene',
  travel: 'Travel',
  other: 'Other'
};

export default function InventoryPage() {
  const { user, role } = useAdminAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState({
    totalProducts: 0,
    lowStock: 0,
    outOfStock: 0,
    totalValue: 0
  });
  const [categoryStats, setCategoryStats] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<'all' | 'low_stock' | 'out_of_stock'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      // Fetch all products
      const productsRef = collection(db, 'products');
      const productsSnapshot = await getDocs(productsRef);
      const productsData = productsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];

      setProducts(productsData);

      // Calculate stats
      const lowStock = productsData.filter(p => p.isInStock && p.stockQuantity <= p.lowStockThreshold).length;
      const outOfStock = productsData.filter(p => !p.isInStock || p.stockQuantity === 0).length;
      const totalValue = productsData.reduce((sum, p) => sum + (p.price * p.stockQuantity), 0);

      setStats({
        totalProducts: productsData.length,
        lowStock,
        outOfStock,
        totalValue
      });

      // Calculate category distribution
      const catStats: Record<string, number> = {};
      productsData.forEach(p => {
        catStats[p.category] = (catStats[p.category] || 0) + 1;
      });
      setCategoryStats(catStats);

    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredProducts = products.filter(product => {
    const matchesFilter = filter === 'all' ||
      (filter === 'low_stock' && product.isInStock && product.stockQuantity <= product.lowStockThreshold) ||
      (filter === 'out_of_stock' && (!product.isInStock || product.stockQuantity === 0));
    
    const matchesSearch = searchQuery === '' ||
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.brand.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const toggleProductStatus = async (productId: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'products', productId), {
        isActive: !currentStatus,
        updatedAt: serverTimestamp()
      });
      setProducts(prev => prev.map(p => 
        p.id === productId ? { ...p, isActive: !currentStatus } : p
      ));
    } catch (error) {
      console.error('Error toggling status:', error);
    }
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">📦 Inventory Management</h1>
            <p className="text-gray-500 text-sm">Manage products and stock levels</p>
          </div>
          <Link
            href="/inventory/products/add"
            className="bg-primary-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-primary-700"
          >
            + Add Product
          </Link>
        </div>
      </div>

      <div className="p-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Total Products</p>
            <p className="text-2xl font-bold text-gray-800">{stats.totalProducts}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Low Stock Items</p>
            <p className="text-2xl font-bold text-yellow-600">{stats.lowStock}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Out of Stock</p>
            <p className="text-2xl font-bold text-red-600">{stats.outOfStock}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Inventory Value</p>
            <p className="text-2xl font-bold text-green-600">₹{stats.totalValue.toLocaleString()}</p>
          </div>
        </div>

        {/* Category Distribution */}
        <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Category Distribution</h2>
          <div className="flex flex-wrap gap-2">
            {Object.entries(categoryStats).map(([cat, count]) => (
              <div key={cat} className="bg-gray-100 px-3 py-1 rounded-full text-sm">
                <span className="text-gray-700">{CATEGORY_LABELS[cat] || cat}:</span>
                <span className="font-medium ml-1">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by name, SKU, or brand..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="flex gap-2">
              {(['all', 'low_stock', 'out_of_stock'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    filter === f
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {f === 'all' ? 'All' : f === 'low_stock' ? 'Low Stock' : 'Out of Stock'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Product</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">SKU</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Category</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Price</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Stock</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Status</th>
                  <th className="text-left px-6 py-3 text-sm font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                      No products found
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map(product => {
                    const isLowStock = product.stockQuantity <= product.lowStockThreshold;
                    const isOutOfStock = product.stockQuantity === 0;

                    return (
                      <tr key={product.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                              {product.primaryImage?.url ? (
                                <Image
                                  src={product.primaryImage.url}
                                  alt={product.name}
                                  width={48}
                                  height={48}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">📦</div>
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-gray-800">{product.name}</p>
                              <p className="text-sm text-gray-500">{product.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">{product.sku}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {CATEGORY_LABELS[product.category] || product.category}
                        </td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium text-gray-800">₹{product.price}</p>
                            {product.mrp > product.price && (
                              <p className="text-xs text-gray-400 line-through">₹{product.mrp}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm ${
                            isOutOfStock ? 'bg-red-100 text-red-700' :
                            isLowStock ? 'bg-yellow-100 text-yellow-700' :
                            'bg-green-100 text-green-700'
                          }`}>
                            <span className="font-medium">{product.stockQuantity}</span>
                            {isOutOfStock && <span>Out</span>}
                            {isLowStock && !isOutOfStock && <span>Low</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleProductStatus(product.id, product.isActive)}
                            className={`px-3 py-1 rounded-full text-xs font-medium ${
                              product.isActive
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {product.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            <Link
                              href={`/inventory/products/${product.id}`}
                              className="text-primary-600 hover:text-primary-800 text-sm font-medium"
                            >
                              Edit
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
