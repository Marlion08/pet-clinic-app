'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Cart, CartItem, Product, Order, DeliveryAddress, User } from '@pet-clinic/types';

const { collection, query, where, getDocs, doc, getDoc, setDoc, deleteDoc, serverTimestamp, addDoc } = firestoreOperations;

type CartItemWithProduct = CartItem & {
  product: Product | null;
};

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState<CartItemWithProduct[]>([]);
  const [cartId, setCartId] = useState<string | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'upi_qr' | 'cod'>('upi_qr');
  const [address, setAddress] = useState<DeliveryAddress>({
    name: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: 'Madurai',
    state: 'Tamil Nadu',
    pincode: ''
  });
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);

  const fetchData = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch user data
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const uData = userSnap.data() as User;
        setUserData(uData);
        // Pre-fill address
        setAddress(prev => ({
          ...prev,
          name: uData.name || '',
          phone: uData.phone || '',
          city: uData.location || 'Madurai'
        }));
      }

      // Fetch cart
      const cartsRef = collection(db, 'carts');
      const cartQuery = query(cartsRef, where('userId', '==', user.uid));
      const cartSnapshot = await getDocs(cartQuery);

      if (cartSnapshot.empty) {
        router.push('/store/cart');
        return;
      }

      const cartDoc = cartSnapshot.docs[0];
      setCartId(cartDoc.id);
      const cartData = cartDoc.data() as Cart;

      // Fetch product details
      const itemsWithProducts = await Promise.all(
        cartData.items.map(async (item) => {
          try {
            const productRef = doc(db, 'products', item.productId);
            const productSnap = await getDoc(productRef);
            return {
              ...item,
              product: productSnap.exists() 
                ? { id: productSnap.id, ...productSnap.data() } as Product 
                : null
            };
          } catch {
            return { ...item, product: null };
          }
        })
      );

      const validItems = itemsWithProducts.filter(item => item.product !== null);
      if (validItems.length === 0) {
        router.push('/store/cart');
        return;
      }
      setCartItems(validItems);

    } catch (error) {
      console.error('Error fetching checkout data:', error);
    } finally {
      setLoading(false);
    }
  }, [user, router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const applyPromoCode = async () => {
    if (!promoCode.trim()) return;

    try {
      const offersRef = collection(db, 'offers');
      const offerQuery = query(offersRef, where('promoCode', '==', promoCode.toUpperCase()));
      const offerSnapshot = await getDocs(offerQuery);

      if (offerSnapshot.empty) {
        alert('Invalid promo code');
        return;
      }

      const offer = offerSnapshot.docs[0].data();
      const now = new Date();
      const endDate = offer.endDate?.toDate?.() || new Date(offer.endDate);
      
      if (!offer.isActive || endDate < now) {
        alert('This promo code has expired');
        return;
      }

      if (offer.minOrderValue && subtotal < offer.minOrderValue) {
        alert(`Minimum order value of ₹${offer.minOrderValue} required`);
        return;
      }

      let discount = 0;
      if (offer.discountType === 'percentage') {
        discount = Math.round((subtotal * offer.discountValue) / 100);
        if (offer.maxDiscount) {
          discount = Math.min(discount, offer.maxDiscount);
        }
      } else {
        discount = offer.discountValue;
      }

      setPromoDiscount(discount);
      alert(`Promo code applied! You save ₹${discount}`);
    } catch (error) {
      console.error('Error applying promo:', error);
      alert('Failed to apply promo code');
    }
  };

  const generateOrderNumber = () => {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `SS${timestamp}${random}`;
  };

  const placeOrder = async () => {
    if (!user || !cartId) return;

    // Validate address
    if (!address.name || !address.phone || !address.addressLine1 || !address.city || !address.pincode) {
      alert('Please fill in all required address fields');
      return;
    }

    setProcessing(true);
    try {
      const orderNumber = generateOrderNumber();
      const isMadurai = address.city.toLowerCase().includes('madurai');
      const deliveryType = isMadurai ? 'same_day' : 'standard';
      
      // Calculate estimated delivery
      const estimatedDate = new Date();
      if (isMadurai) {
        const currentHour = estimatedDate.getHours();
        if (currentHour >= 14) {
          estimatedDate.setDate(estimatedDate.getDate() + 1);
        }
      } else {
        estimatedDate.setDate(estimatedDate.getDate() + 2);
      }

      const order: Omit<Order, 'id'> = {
        userId: user.uid,
        orderNumber,
        items: cartItems.map(item => ({
          productId: item.productId,
          productName: item.product?.name || 'Product',
          quantity: item.quantity,
          unitPrice: item.product?.price || item.price,
          totalPrice: (item.product?.price || item.price) * item.quantity,
          productSnapshot: {
            name: item.product?.name || 'Product',
            image: item.product?.primaryImage?.url || '',
            sku: item.product?.sku || ''
          }
        })),
        subtotal,
        discount: promoDiscount,
        deliveryCharge,
        totalAmount: total,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'pending' : 'pending',
        deliveryAddress: address,
        deliveryType,
        estimatedDelivery: estimatedDate as any,
        status: paymentMethod === 'cod' ? 'confirmed' : 'pending_payment',
        statusHistory: [{
          status: paymentMethod === 'cod' ? 'confirmed' : 'pending_payment',
          timestamp: serverTimestamp() as any,
          note: 'Order placed'
        }],
        orderType: 'online',
        createdAt: serverTimestamp() as any,
        updatedAt: serverTimestamp() as any
      };

      // Create order
      const ordersRef = collection(db, 'orders');
      const orderDoc = await addDoc(ordersRef, order);

      // Update user tag if guest
      if (userData?.tag === 'guest') {
        await setDoc(doc(db, 'users', user.uid), { tag: 'online' }, { merge: true });
      }

      // Clear cart
      await deleteDoc(doc(db, 'carts', cartId));

      // For UPI payment, show QR or redirect
      if (paymentMethod === 'upi_qr') {
        // In production, integrate with payment gateway
        // For now, redirect to order confirmation
        router.push(`/orders/${orderDoc.id}?payment=pending`);
      } else {
        router.push(`/orders/${orderDoc.id}`);
      }

    } catch (error) {
      console.error('Error placing order:', error);
      alert('Failed to place order. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const subtotal = cartItems.reduce(
    (sum, item) => sum + ((item.product?.price || item.price) * item.quantity), 0
  );
  const deliveryCharge = subtotal >= 500 ? 0 : 50;
  const total = subtotal - promoDiscount + deliveryCharge;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 px-4 py-3 flex items-center gap-4 shadow-sm">
        <button onClick={() => router.back()} className="text-2xl">←</button>
        <h1 className="font-semibold">Checkout</h1>
      </div>

      {/* Order Items Summary */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">
          Order Items ({cartItems.length})
        </h2>
        <div className="space-y-3 max-h-48 overflow-y-auto">
          {cartItems.map(item => (
            <div key={item.productId} className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gray-100 rounded overflow-hidden relative flex-shrink-0">
                {item.product?.primaryImage?.url ? (
                  <Image
                    src={item.product.primaryImage.url}
                    alt={item.product.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">📦</div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">
                  {item.product?.name}
                </p>
                <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
              </div>
              <p className="font-medium text-gray-800">
                ₹{(item.product?.price || item.price) * item.quantity}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Address */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">📍 Delivery Address</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Full Name *"
              value={address.name}
              onChange={(e) => setAddress(prev => ({ ...prev, name: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <input
              type="tel"
              placeholder="Phone Number *"
              value={address.phone}
              onChange={(e) => setAddress(prev => ({ ...prev, phone: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <input
            type="text"
            placeholder="Address Line 1 *"
            value={address.addressLine1}
            onChange={(e) => setAddress(prev => ({ ...prev, addressLine1: e.target.value }))}
            className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
          <input
            type="text"
            placeholder="Address Line 2 (Optional)"
            value={address.addressLine2}
            onChange={(e) => setAddress(prev => ({ ...prev, addressLine2: e.target.value }))}
            className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Landmark"
              value={address.landmark}
              onChange={(e) => setAddress(prev => ({ ...prev, landmark: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <input
              type="text"
              placeholder="Pincode *"
              value={address.pincode}
              onChange={(e) => setAddress(prev => ({ ...prev, pincode: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="City *"
              value={address.city}
              onChange={(e) => setAddress(prev => ({ ...prev, city: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <input
              type="text"
              placeholder="State"
              value={address.state}
              onChange={(e) => setAddress(prev => ({ ...prev, state: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </div>
        
        {address.city.toLowerCase().includes('madurai') && (
          <div className="mt-3 p-2 bg-green-50 rounded-lg">
            <p className="text-sm text-green-700">
              ⚡ Same day delivery available!
            </p>
          </div>
        )}
      </div>

      {/* Payment Method */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">💳 Payment Method</h2>
        <div className="space-y-2">
          <label className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer ${
            paymentMethod === 'upi_qr' ? 'border-primary-600 bg-primary-50' : ''
          }`}>
            <input
              type="radio"
              name="payment"
              checked={paymentMethod === 'upi_qr'}
              onChange={() => setPaymentMethod('upi_qr')}
              className="text-primary-600"
            />
            <div className="flex-1">
              <p className="font-medium text-gray-800">UPI / QR Code</p>
              <p className="text-xs text-gray-500">Pay via any UPI app</p>
            </div>
            <span className="text-2xl">📱</span>
          </label>
          <label className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer ${
            paymentMethod === 'cod' ? 'border-primary-600 bg-primary-50' : ''
          }`}>
            <input
              type="radio"
              name="payment"
              checked={paymentMethod === 'cod'}
              onChange={() => setPaymentMethod('cod')}
              className="text-primary-600"
            />
            <div className="flex-1">
              <p className="font-medium text-gray-800">Cash on Delivery</p>
              <p className="text-xs text-gray-500">Pay when you receive</p>
            </div>
            <span className="text-2xl">💵</span>
          </label>
        </div>
      </div>

      {/* Promo Code */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">🎁 Promo Code</h2>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Enter promo code"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            className="flex-1 px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-primary-500"
          />
          <button
            onClick={applyPromoCode}
            disabled={!promoCode.trim()}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg font-medium disabled:opacity-50"
          >
            Apply
          </button>
        </div>
        {promoDiscount > 0 && (
          <p className="text-sm text-green-600 mt-2">
            ✓ Promo applied! Saving ₹{promoDiscount}
          </p>
        )}
      </div>

      {/* Order Summary */}
      <div className="mx-4 mt-4 bg-white rounded-xl p-4 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-3">Order Summary</h2>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Subtotal</span>
            <span className="text-gray-800">₹{subtotal}</span>
          </div>
          {promoDiscount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-green-600">Promo Discount</span>
              <span className="text-green-600">-₹{promoDiscount}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Delivery</span>
            <span className={deliveryCharge === 0 ? 'text-green-600' : ''}>
              {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
            </span>
          </div>
          <div className="border-t pt-2 mt-2 flex justify-between font-semibold text-lg">
            <span>Total</span>
            <span className="text-primary-600">₹{total}</span>
          </div>
        </div>
      </div>

      {/* Place Order Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4">
        <button
          onClick={placeOrder}
          disabled={processing}
          className="w-full bg-primary-600 text-white py-4 rounded-xl font-semibold text-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {processing ? (
            <span className="flex items-center justify-center gap-2">
              <span className="animate-spin">⏳</span>
              Processing...
            </span>
          ) : (
            `Place Order • ₹${total}`
          )}
        </button>
      </div>
    </div>
  );
}
