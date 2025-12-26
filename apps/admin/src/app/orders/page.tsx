'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAdminAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Order, User } from '@pet-clinic/types';

const { collection, query, getDocs, doc, updateDoc, getDoc, serverTimestamp, addDoc } = firestoreOperations;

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

const PAYMENT_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700' },
  paid: { label: 'Paid', color: 'bg-green-100 text-green-700' },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-700' },
  refunded: { label: 'Refunded', color: 'bg-gray-100 text-gray-700' }
};

export default function AdminOrdersPage() {
  const { user, role } = useAdminAuth();
  const [orders, setOrders] = useState<(Order & { userName?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      const ordersRef = collection(db, 'orders');
      const ordersSnapshot = await getDocs(ordersRef);
      
      const ordersData = await Promise.all(
        ordersSnapshot.docs.map(async (orderDoc) => {
          const orderData = { id: orderDoc.id, ...orderDoc.data() } as Order;
          
          // Fetch user name
          try {
            const userRef = doc(db, 'users', orderData.userId);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              const userData = userSnap.data() as User;
              return { ...orderData, userName: userData.name };
            }
          } catch {
            // Ignore user fetch errors
          }
          
          return orderData;
        })
      );

      // Sort by date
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
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      const statusHistory = [
        ...(order.statusHistory || []),
        {
          status: newStatus,
          timestamp: serverTimestamp(),
          note: `Status updated to ${newStatus}`,
          updatedBy: user?.email || 'admin'
        }
      ];

      await updateDoc(doc(db, 'orders', orderId), {
        status: newStatus,
        statusHistory,
        updatedAt: serverTimestamp()
      });

      setOrders(prev => prev.map(o => 
        o.id === orderId 
          ? { ...o, status: newStatus as Order['status'], statusHistory: statusHistory as any } 
          : o
      ));
    } catch (error) {
      console.error('Error updating order status:', error);
      alert('Failed to update order status');
    }
  };

  const updatePaymentStatus = async (orderId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        paymentStatus: newStatus,
        updatedAt: serverTimestamp()
      });

      setOrders(prev => prev.map(o => 
        o.id === orderId 
          ? { ...o, paymentStatus: newStatus as Order['paymentStatus'] } 
          : o
      ));
    } catch (error) {
      console.error('Error updating payment status:', error);
      alert('Failed to update payment status');
    }
  };

  const filteredOrders = orders.filter(order => {
    const matchesFilter = filter === 'all' || order.status === filter;
    const matchesSearch = searchQuery === '' ||
      order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.userName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.deliveryAddress.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate?.() || new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Stats
  const stats = {
    total: orders.length,
    pending: orders.filter(o => ['pending_payment', 'confirmed', 'processing'].includes(o.status)).length,
    dispatched: orders.filter(o => ['dispatched', 'out_for_delivery'].includes(o.status)).length,
    delivered: orders.filter(o => o.status === 'delivered').length,
    revenue: orders
      .filter(o => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.totalAmount, 0)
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
        <h1 className="text-2xl font-bold text-gray-800">📦 Order Management</h1>
        <p className="text-gray-500 text-sm">Manage and fulfill orders</p>
      </div>

      <div className="p-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Total Orders</p>
            <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Processing</p>
            <p className="text-2xl font-bold text-blue-600">{stats.pending}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">In Transit</p>
            <p className="text-2xl font-bold text-purple-600">{stats.dispatched}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Delivered</p>
            <p className="text-2xl font-bold text-green-600">{stats.delivered}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-gray-500 text-sm">Revenue</p>
            <p className="text-2xl font-bold text-primary-600">₹{stats.revenue.toLocaleString()}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by order number, customer name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto">
              <button
                onClick={() => setFilter('all')}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
                  filter === 'all' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700'
                }`}
              >
                All
              </button>
              {Object.entries(STATUS_LABELS).map(([key, { label }]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
                    filter === key ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-4">
          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center">
              <p className="text-gray-500">No orders found</p>
            </div>
          ) : (
            filteredOrders.map(order => {
              const statusInfo = STATUS_LABELS[order.status] || STATUS_LABELS.confirmed;
              const paymentInfo = PAYMENT_STATUS_LABELS[order.paymentStatus] || PAYMENT_STATUS_LABELS.pending;

              return (
                <div key={order.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                  <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-800">Order #{order.orderNumber}</p>
                      <p className="text-sm text-gray-500">{formatDate(order.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${paymentInfo.color}`}>
                        {paymentInfo.label}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.icon} {statusInfo.label}
                      </span>
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Customer Info */}
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Customer</p>
                        <p className="font-medium text-gray-800">{order.userName || order.deliveryAddress.name}</p>
                        <p className="text-sm text-gray-600">{order.deliveryAddress.phone}</p>
                        <p className="text-sm text-gray-600">
                          {order.deliveryAddress.city}, {order.deliveryAddress.pincode}
                        </p>
                      </div>

                      {/* Order Items */}
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Items ({order.items.length})</p>
                        <div className="text-sm text-gray-800">
                          {order.items.slice(0, 2).map((item, idx) => (
                            <p key={idx} className="truncate">
                              {item.quantity}x {item.productName}
                            </p>
                          ))}
                          {order.items.length > 2 && (
                            <p className="text-gray-500">+{order.items.length - 2} more</p>
                          )}
                        </div>
                      </div>

                      {/* Order Total */}
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Total</p>
                        <p className="text-xl font-bold text-primary-600">₹{order.totalAmount}</p>
                        <p className="text-sm text-gray-500 capitalize">{order.paymentMethod.replace('_', ' ')}</p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 pt-4 border-t flex flex-wrap items-center justify-between gap-4">
                      <Link
                        href={`/orders/${order.id}`}
                        className="text-primary-600 text-sm font-medium"
                      >
                        View Details →
                      </Link>

                      <div className="flex items-center gap-2">
                        {/* Payment Status Update */}
                        {order.paymentStatus === 'pending' && (
                          <button
                            onClick={() => updatePaymentStatus(order.id, 'paid')}
                            className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200"
                          >
                            Mark Paid
                          </button>
                        )}

                        {/* Order Status Update */}
                        {order.status === 'confirmed' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'processing')}
                            className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-200"
                          >
                            Start Processing
                          </button>
                        )}
                        {order.status === 'processing' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'dispatched')}
                            className="px-3 py-1 bg-purple-100 text-purple-700 rounded-lg text-sm font-medium hover:bg-purple-200"
                          >
                            Mark Dispatched
                          </button>
                        )}
                        {order.status === 'dispatched' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'out_for_delivery')}
                            className="px-3 py-1 bg-primary-100 text-primary-700 rounded-lg text-sm font-medium hover:bg-primary-200"
                          >
                            Out for Delivery
                          </button>
                        )}
                        {order.status === 'out_for_delivery' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'delivered')}
                            className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm font-medium hover:bg-green-200"
                          >
                            Mark Delivered
                          </button>
                        )}
                        {!['delivered', 'cancelled', 'returned', 'refunded'].includes(order.status) && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'cancelled')}
                            className="px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
