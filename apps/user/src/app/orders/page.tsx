'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Order } from '@pet-clinic/types';

const { collection, query, where, getDocs, orderBy } = firestoreOperations;

const STATUS_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  pending_payment: { label: 'Pending Payment', color: 'bg-yellow-100 text-yellow-800', icon: '💳' },
  payment_failed: { label: 'Payment Failed', color: 'bg-red-100 text-red-800', icon: '❌' },
  confirmed: { label: 'Confirmed', color: 'bg-blue-100 text-blue-800', icon: '✓' },
  processing: { label: 'Processing', color: 'bg-blue-100 text-blue-800', icon: '📦' },
  dispatched: { label: 'Dispatched', color: 'bg-purple-100 text-purple-800', icon: '🚚' },
  out_for_delivery: { label: 'Out for Delivery', color: 'bg-primary-100 text-primary-800', icon: '🏃' },
  delivered: { label: 'Delivered', color: 'bg-green-100 text-green-800', icon: '✅' },
  cancelled: { label: 'Cancelled', color: 'bg-gray-100 text-gray-800', icon: '🚫' },
  returned: { label: 'Returned', color: 'bg-orange-100 text-orange-800', icon: '↩️' },
  refunded: { label: 'Refunded', color: 'bg-gray-100 text-gray-800', icon: '💰' }
};

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  const fetchOrders = useCallback(async () => {
    if (!user) return;

    try {
      const ordersRef = collection(db, 'orders');
      const ordersQuery = query(
        ordersRef,
        where('userId', '==', user.uid)
      );
      const ordersSnapshot = await getDocs(ordersQuery);
      
      const ordersData = ordersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Order[];

      // Sort by createdAt manually since we can't use orderBy with where on different fields without index
      ordersData.sort((a, b) => {
        const dateA = a.createdAt?.toDate?.() || new Date(0);
        const dateB = b.createdAt?.toDate?.() || new Date(0);
        return dateB.getTime() - dateA.getTime();
      });

      setOrders(ordersData);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = orders.filter(order => {
    if (filter === 'all') return true;
    if (filter === 'active') {
      return !['delivered', 'cancelled', 'returned', 'refunded'].includes(order.status);
    }
    return ['delivered', 'cancelled', 'returned', 'refunded'].includes(order.status);
  });

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate?.() || new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-4">
        <h1 className="text-xl font-bold">📦 My Orders</h1>
        <p className="text-primary-100 text-sm">Track and manage your orders</p>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white px-4 py-2 flex gap-2 sticky top-0 z-10 shadow-sm">
        {(['all', 'active', 'completed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="p-4 space-y-4">
        {filteredOrders.length === 0 ? (
          <div className="text-center py-12">
            <span className="text-6xl mb-4 block">📦</span>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">No orders yet</h2>
            <p className="text-gray-500 mb-6">Start shopping to see your orders here</p>
            <Link
              href="/store"
              className="bg-primary-600 text-white px-6 py-3 rounded-lg font-medium inline-block"
            >
              Browse Store
            </Link>
          </div>
        ) : (
          filteredOrders.map(order => {
            const statusInfo = STATUS_LABELS[order.status] || STATUS_LABELS.confirmed;
            return (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="block bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-4">
                  {/* Order Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-sm text-gray-500">Order #{order.orderNumber}</p>
                      <p className="text-xs text-gray-400">{formatDate(order.createdAt)}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                      {statusInfo.icon} {statusInfo.label}
                    </span>
                  </div>

                  {/* Order Items Preview */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex -space-x-2">
                      {order.items.slice(0, 3).map((item, idx) => (
                        <div
                          key={idx}
                          className="w-10 h-10 bg-gray-100 rounded-lg border-2 border-white overflow-hidden flex items-center justify-center text-lg"
                        >
                          {item.productSnapshot?.image ? (
                            <img
                              src={item.productSnapshot.image}
                              alt={item.productName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            '📦'
                          )}
                        </div>
                      ))}
                      {order.items.length > 3 && (
                        <div className="w-10 h-10 bg-gray-200 rounded-lg border-2 border-white flex items-center justify-center text-xs font-medium text-gray-600">
                          +{order.items.length - 3}
                        </div>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>

                  {/* Order Total */}
                  <div className="flex items-center justify-between pt-3 border-t">
                    <div>
                      <span className="text-sm text-gray-500">Total: </span>
                      <span className="font-bold text-gray-800">₹{order.totalAmount}</span>
                    </div>
                    <span className="text-primary-600 text-sm font-medium">View Details →</span>
                  </div>

                  {/* Delivery Info for Active Orders */}
                  {!['delivered', 'cancelled', 'returned', 'refunded'].includes(order.status) && order.estimatedDelivery && (
                    <div className="mt-3 p-2 bg-primary-50 rounded-lg">
                      <p className="text-sm text-primary-700">
                        Expected delivery: <span className="font-medium">{formatDate(order.estimatedDelivery)}</span>
                      </p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-2 flex justify-around">
        <Link href="/dashboard" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">🏠</span>
          <span className="text-xs">Home</span>
        </Link>
        <Link href="/store" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">🛒</span>
          <span className="text-xs">Store</span>
        </Link>
        <Link href="/orders" className="flex flex-col items-center py-2 text-primary-600">
          <span className="text-xl">📦</span>
          <span className="text-xs font-medium">Orders</span>
        </Link>
        <Link href="/consultations" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">📋</span>
          <span className="text-xs">Consult</span>
        </Link>
      </div>
    </div>
  );
}
