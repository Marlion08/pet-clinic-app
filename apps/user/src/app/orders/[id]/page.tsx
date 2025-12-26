'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Order, ProductReview } from '@pet-clinic/types';

const { doc, getDoc, collection, addDoc, updateDoc, serverTimestamp } = firestoreOperations;

const STATUS_STEPS = [
  { key: 'confirmed', label: 'Confirmed', icon: '✓' },
  { key: 'processing', label: 'Processing', icon: '📦' },
  { key: 'dispatched', label: 'Dispatched', icon: '🚚' },
  { key: 'out_for_delivery', label: 'Out for Delivery', icon: '🏃' },
  { key: 'delivered', label: 'Delivered', icon: '✅' }
];

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewProductId, setReviewProductId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const isPendingPayment = searchParams.get('payment') === 'pending';

  const fetchOrder = useCallback(async () => {
    if (!params.id || !user) return;

    try {
      const orderRef = doc(db, 'orders', params.id as string);
      const orderSnap = await getDoc(orderRef);

      if (!orderSnap.exists()) {
        router.push('/orders');
        return;
      }

      const orderData = { id: orderSnap.id, ...orderSnap.data() } as Order;
      
      // Verify order belongs to user
      if (orderData.userId !== user.uid) {
        router.push('/orders');
        return;
      }

      setOrder(orderData);
    } catch (error) {
      console.error('Error fetching order:', error);
    } finally {
      setLoading(false);
    }
  }, [params.id, user, router]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const getCurrentStepIndex = () => {
    if (!order) return 0;
    const idx = STATUS_STEPS.findIndex(step => step.key === order.status);
    return idx >= 0 ? idx : 0;
  };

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

  const openReviewModal = (productId: string) => {
    setReviewProductId(productId);
    setReviewRating(5);
    setReviewTitle('');
    setReviewContent('');
    setShowReviewModal(true);
  };

  const submitReview = async () => {
    if (!order || !reviewProductId || !user) return;

    setSubmittingReview(true);
    try {
      const review: Omit<ProductReview, 'id'> = {
        productId: reviewProductId,
        userId: user.uid,
        orderId: order.id,
        rating: reviewRating,
        title: reviewTitle || undefined,
        content: reviewContent || undefined,
        isApproved: false, // Requires admin approval
        isFlagged: false,
        helpfulCount: 0,
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any
      };

      const reviewsRef = collection(db, 'productReviews');
      await addDoc(reviewsRef, review);

      alert('Thank you for your review! It will be visible after approval.');
      setShowReviewModal(false);
    } catch (error) {
      console.error('Error submitting review:', error);
      alert('Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Order not found</p>
      </div>
    );
  }

  const currentStepIndex = getCurrentStepIndex();
  const isDelivered = order.status === 'delivered';
  const isCancelled = ['cancelled', 'returned', 'refunded'].includes(order.status);

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 px-4 py-3 flex items-center gap-4 shadow-sm">
        <button onClick={() => router.back()} className="text-2xl">←</button>
        <div>
          <h1 className="font-semibold">Order #{order.orderNumber}</h1>
          <p className="text-xs text-gray-500">{formatDate(order.createdAt)}</p>
        </div>
      </div>

      {/* Payment Pending Banner */}
      {isPendingPayment && order.status === 'pending_payment' && (
        <div className="mx-4 mt-4 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <h3 className="font-semibold text-yellow-800 mb-2">💳 Payment Pending</h3>
          <p className="text-sm text-yellow-700 mb-3">
            Please complete your payment to confirm this order.
          </p>
          <div className="bg-white rounded-lg p-4 text-center">
            <p className="text-sm text-gray-600 mb-2">Scan QR to pay ₹{order.totalAmount}</p>
            <div className="w-40 h-40 bg-gray-200 mx-auto flex items-center justify-center rounded-lg">
              <span className="text-4xl">📱</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">UPI ID: sspetclinic@upi</p>
          </div>
        </div>
      )}

      {/* Order Status Tracker */}
      {!isCancelled && (
        <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
          <h2 className="font-semibold text-gray-800 mb-4">Order Status</h2>
          <div className="relative">
            {/* Progress Line */}
            <div className="absolute left-5 top-5 bottom-5 w-0.5 bg-gray-200"></div>
            <div 
              className="absolute left-5 top-5 w-0.5 bg-primary-600 transition-all"
              style={{ height: `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%` }}
            ></div>

            {/* Steps */}
            <div className="space-y-6">
              {STATUS_STEPS.map((step, idx) => {
                const isCompleted = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                const historyEntry = order.statusHistory?.find(h => h.status === step.key);

                return (
                  <div key={step.key} className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg z-10 ${
                      isCompleted 
                        ? 'bg-primary-600 text-white' 
                        : 'bg-gray-200 text-gray-500'
                    } ${isCurrent ? 'ring-4 ring-primary-100' : ''}`}>
                      {step.icon}
                    </div>
                    <div className="flex-1">
                      <p className={`font-medium ${isCompleted ? 'text-gray-800' : 'text-gray-400'}`}>
                        {step.label}
                      </p>
                      {historyEntry && (
                        <p className="text-xs text-gray-500">
                          {formatDate(historyEntry.timestamp)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Estimated Delivery */}
          {!isDelivered && order.estimatedDelivery && (
            <div className="mt-4 p-3 bg-primary-50 rounded-lg">
              <p className="text-sm text-primary-700">
                <span className="font-medium">Expected Delivery:</span>{' '}
                {formatDate(order.estimatedDelivery)}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Cancelled Status */}
      {isCancelled && (
        <div className="mx-4 mt-4 bg-red-50 rounded-xl p-4">
          <p className="text-red-700 font-medium">
            {order.status === 'cancelled' && '🚫 Order Cancelled'}
            {order.status === 'returned' && '↩️ Order Returned'}
            {order.status === 'refunded' && '💰 Order Refunded'}
          </p>
        </div>
      )}

      {/* Order Items */}
      <div className="mx-4 mt-4 bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold text-gray-800">Order Items</h2>
        </div>
        <div className="divide-y">
          {order.items.map((item, idx) => (
            <div key={idx} className="p-4 flex gap-4">
              <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
                {item.productSnapshot?.image ? (
                  <Image
                    src={item.productSnapshot.image}
                    alt={item.productName}
                    width={64}
                    height={64}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl">📦</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-800">{item.productName}</p>
                <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                <p className="text-primary-600 font-medium mt-1">₹{item.totalPrice}</p>
              </div>
              {isDelivered && (
                <button
                  onClick={() => openReviewModal(item.productId)}
                  className="text-sm text-primary-600 font-medium"
                >
                  Review
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Address */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">📍 Delivery Address</h2>
        <div className="text-sm text-gray-600 space-y-1">
          <p className="font-medium text-gray-800">{order.deliveryAddress.name}</p>
          <p>{order.deliveryAddress.addressLine1}</p>
          {order.deliveryAddress.addressLine2 && <p>{order.deliveryAddress.addressLine2}</p>}
          {order.deliveryAddress.landmark && <p>Landmark: {order.deliveryAddress.landmark}</p>}
          <p>{order.deliveryAddress.city}, {order.deliveryAddress.state} - {order.deliveryAddress.pincode}</p>
          <p>Phone: {order.deliveryAddress.phone}</p>
        </div>
      </div>

      {/* Payment Info */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">💳 Payment Details</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Payment Method</span>
            <span className="text-gray-800 capitalize">
              {order.paymentMethod === 'upi_qr' ? 'UPI' : order.paymentMethod.replace('_', ' ')}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Payment Status</span>
            <span className={`capitalize font-medium ${
              order.paymentStatus === 'paid' ? 'text-green-600' : 
              order.paymentStatus === 'failed' ? 'text-red-600' : 'text-yellow-600'
            }`}>
              {order.paymentStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Order Summary */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">Order Summary</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Subtotal</span>
            <span className="text-gray-800">₹{order.subtotal}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span className="text-green-600">Discount</span>
              <span className="text-green-600">-₹{order.discount}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gray-600">Delivery</span>
            <span className={order.deliveryCharge === 0 ? 'text-green-600' : 'text-gray-800'}>
              {order.deliveryCharge === 0 ? 'FREE' : `₹${order.deliveryCharge}`}
            </span>
          </div>
          <div className="border-t pt-2 mt-2 flex justify-between font-semibold">
            <span>Total</span>
            <span className="text-primary-600">₹{order.totalAmount}</span>
          </div>
        </div>
      </div>

      {/* Help Section */}
      <div className="mx-4 mt-4 mb-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">Need Help?</h2>
        <div className="flex gap-3">
          <Link
            href="/consultations/book"
            className="flex-1 text-center py-3 border border-primary-600 text-primary-600 rounded-lg text-sm font-medium"
          >
            Contact Support
          </Link>
          {!isDelivered && !isCancelled && (
            <button className="flex-1 py-3 border border-red-300 text-red-600 rounded-lg text-sm font-medium">
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* Review Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50">
          <div className="bg-white w-full rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Write a Review</h3>
              <button onClick={() => setShowReviewModal(false)} className="text-2xl">×</button>
            </div>

            {/* Rating */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    onClick={() => setReviewRating(star)}
                    className={`text-3xl ${star <= reviewRating ? 'text-yellow-400' : 'text-gray-300'}`}
                  >
                    ⭐
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Title (Optional)</label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Sum up your experience"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {/* Content */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Review (Optional)</label>
              <textarea
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                placeholder="Share your experience with this product..."
                rows={4}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <button
              onClick={submitReview}
              disabled={submittingReview}
              className="w-full bg-primary-600 text-white py-3 rounded-lg font-medium disabled:opacity-50"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
