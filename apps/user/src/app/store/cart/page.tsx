'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Cart, CartItem, Product } from '@pet-clinic/types';

const { collection, query, where, getDocs, doc, getDoc, updateDoc, deleteDoc, serverTimestamp } = firestoreOperations;

type CartItemWithProduct = CartItem & {
  product: Product | null;
};

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState<CartItemWithProduct[]>([]);
  const [cartId, setCartId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user) return;

    try {
      const cartsRef = collection(db, 'carts');
      const cartQuery = query(cartsRef, where('userId', '==', user.uid));
      const cartSnapshot = await getDocs(cartQuery);

      if (cartSnapshot.empty) {
        setCartItems([]);
        setLoading(false);
        return;
      }

      const cartDoc = cartSnapshot.docs[0];
      setCartId(cartDoc.id);
      const cartData = cartDoc.data() as Cart;

      // Fetch product details for each item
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

      setCartItems(itemsWithProducts.filter(item => item.product !== null));
    } catch (error) {
      console.error('Error fetching cart:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const updateQuantity = async (productId: string, newQuantity: number) => {
    if (!cartId || newQuantity < 0 || newQuantity > 10) return;
    
    setUpdating(true);
    try {
      const updatedItems = newQuantity === 0
        ? cartItems.filter(item => item.productId !== productId)
        : cartItems.map(item => 
            item.productId === productId 
              ? { ...item, quantity: newQuantity }
              : item
          );

      const totalAmount = updatedItems.reduce(
        (sum, item) => sum + ((item.product?.price || item.price) * item.quantity), 0
      );

      await updateDoc(doc(db, 'carts', cartId), {
        items: updatedItems.map(({ productId, quantity, price }) => ({ productId, quantity, price })),
        totalAmount,
        updatedAt: serverTimestamp()
      });

      setCartItems(updatedItems);
    } catch (error) {
      console.error('Error updating cart:', error);
    } finally {
      setUpdating(false);
    }
  };

  const removeItem = async (productId: string) => {
    await updateQuantity(productId, 0);
  };

  const clearCart = async () => {
    if (!cartId) return;
    
    if (!confirm('Are you sure you want to clear your cart?')) return;

    try {
      await deleteDoc(doc(db, 'carts', cartId));
      setCartItems([]);
      setCartId(null);
    } catch (error) {
      console.error('Error clearing cart:', error);
    }
  };

  const subtotal = cartItems.reduce(
    (sum, item) => sum + ((item.product?.price || item.price) * item.quantity), 0
  );
  const deliveryCharge = subtotal >= 500 ? 0 : 50;
  const total = subtotal + deliveryCharge;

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
        <h1 className="font-semibold flex-1">Shopping Cart</h1>
        {cartItems.length > 0 && (
          <button 
            onClick={clearCart}
            className="text-red-500 text-sm"
          >
            Clear All
          </button>
        )}
      </div>

      {cartItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20">
          <span className="text-6xl mb-4">🛒</span>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Your cart is empty</h2>
          <p className="text-gray-500 mb-6">Add some products to get started</p>
          <Link
            href="/store"
            className="bg-primary-600 text-white px-6 py-3 rounded-lg font-medium"
          >
            Browse Store
          </Link>
        </div>
      ) : (
        <>
          {/* Cart Items */}
          <div className="p-4 space-y-4">
            {cartItems.map(item => (
              <div key={item.productId} className="bg-white rounded-xl p-4 shadow-sm">
                <div className="flex gap-4">
                  {/* Product Image */}
                  <div className="w-24 h-24 bg-gray-100 rounded-lg overflow-hidden relative flex-shrink-0">
                    {item.product?.primaryImage?.url ? (
                      <Image
                        src={item.product.primaryImage.url}
                        alt={item.product.name}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-3xl">📦</div>
                    )}
                  </div>

                  {/* Product Details */}
                  <div className="flex-1 min-w-0">
                    <Link href={`/store/${item.productId}`}>
                      <h3 className="font-medium text-gray-800 line-clamp-2">
                        {item.product?.name || 'Product'}
                      </h3>
                    </Link>
                    <p className="text-gray-500 text-sm mt-1">{item.product?.brand}</p>
                    
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-primary-600 font-bold">
                          ₹{item.product?.price || item.price}
                        </span>
                        {item.product && item.product.mrp > item.product.price && (
                          <span className="text-gray-400 text-sm line-through">
                            ₹{item.product.mrp}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border rounded-lg">
                        <button
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          disabled={updating}
                          className="px-3 py-1 text-lg hover:bg-gray-100 disabled:opacity-50"
                        >
                          −
                        </button>
                        <span className="px-3 py-1 font-medium">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          disabled={updating || item.quantity >= 10}
                          className="px-3 py-1 text-lg hover:bg-gray-100 disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.productId)}
                        className="text-red-500 text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary */}
          <div className="mx-4 bg-white rounded-xl p-4 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-3">Order Summary</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal ({cartItems.length} items)</span>
                <span className="text-gray-800">₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Delivery Charge</span>
                <span className={deliveryCharge === 0 ? 'text-green-600' : 'text-gray-800'}>
                  {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
                </span>
              </div>
              {subtotal < 500 && (
                <p className="text-xs text-primary-600">
                  Add ₹{500 - subtotal} more for free delivery
                </p>
              )}
              <div className="border-t pt-2 mt-2 flex justify-between font-semibold">
                <span>Total</span>
                <span className="text-primary-600">₹{total}</span>
              </div>
            </div>
          </div>

          {/* Delivery Info */}
          <div className="mx-4 mt-4 bg-primary-50 rounded-xl p-4">
            <p className="text-sm text-primary-800">
              <span className="font-medium">⚡ Same Day Delivery</span> available for Madurai city orders placed before 2 PM
            </p>
            <p className="text-sm text-primary-700 mt-1">
              <span className="font-medium">🚚 Standard Delivery</span>: 2 days for other locations
            </p>
          </div>
        </>
      )}

      {/* Bottom Checkout Button */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm text-gray-500">Total Amount</p>
              <p className="text-xl font-bold text-gray-900">₹{total}</p>
            </div>
            <Link
              href="/store/checkout"
              className="bg-primary-600 text-white px-8 py-3 rounded-lg font-medium hover:bg-primary-700"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
