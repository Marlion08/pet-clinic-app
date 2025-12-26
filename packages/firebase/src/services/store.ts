// ============================================
// Store Service
// ============================================

import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp,
  increment,
  runTransaction,
  Firestore,
} from 'firebase/firestore';
import { db } from '../config';
import type { 
  Product, 
  Cart, 
  Order, 
  ProductReview,
  InventoryLog,
  SpecialOffer,
} from '@pet-clinic/types';

// Helper to get db instance with null check
function getDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore not initialized. This function can only be called on the client side.');
  }
  return db;
}

const PRODUCTS_COLLECTION = 'products';
const CARTS_COLLECTION = 'carts';
const ORDERS_COLLECTION = 'orders';
const REVIEWS_COLLECTION = 'productReviews';
const INVENTORY_LOGS_COLLECTION = 'inventoryLogs';
const OFFERS_COLLECTION = 'specialOffers';

class StoreService {
  // Get all active products
  async getProducts(
    category?: string,
    petCategory?: string,
    limitCount: number = 50
  ): Promise<Product[]> {
    let q = query(
      collection(getDb(), PRODUCTS_COLLECTION),
      where('isActive', '==', true),
      orderBy('name'),
      limit(limitCount)
    );

    const snapshot = await getDocs(q);
    let products = snapshot.docs.map(doc => doc.data() as Product);

    if (category) {
      products = products.filter(p => p.category === category);
    }

    if (petCategory) {
      products = products.filter(p => p.forPetCategories.includes(petCategory));
    }

    return products;
  }

  // Get product by ID
  async getProductById(productId: string): Promise<Product | null> {
    const productRef = doc(getDb(), PRODUCTS_COLLECTION, productId);
    const snapshot = await getDoc(productRef);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as Product;
  }

  // Create/Update product (admin)
  async saveProduct(data: Partial<Product>): Promise<string> {
    const productRef = data.id 
      ? doc(getDb(), PRODUCTS_COLLECTION, data.id)
      : doc(collection(getDb(), PRODUCTS_COLLECTION));

    const productData: Partial<Product> = {
      id: productRef.id,
      images: [],
      tags: [],
      forPetCategories: [],
      averageRating: 0,
      reviewCount: 0,
      isActive: true,
      isFeatured: false,
      requiresPrescription: false,
      createdAt: data.id ? undefined : Timestamp.now() as unknown as Product['createdAt'],
      updatedAt: Timestamp.now() as unknown as Product['updatedAt'],
      ...data,
    };

    if (data.id) {
      await updateDoc(productRef, productData);
    } else {
      await setDoc(productRef, productData);
    }

    return productRef.id;
  }

  // Get user cart
  async getCart(userId: string): Promise<Cart | null> {
    const cartRef = doc(getDb(), CARTS_COLLECTION, userId);
    const snapshot = await getDoc(cartRef);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as Cart;
  }

  // Update cart
  async updateCart(userId: string, cart: Partial<Cart>): Promise<void> {
    const cartRef = doc(getDb(), CARTS_COLLECTION, userId);
    
    await setDoc(cartRef, {
      id: userId,
      userId,
      items: [],
      totalAmount: 0,
      ...cart,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  // Clear cart
  async clearCart(userId: string): Promise<void> {
    const cartRef = doc(getDb(), CARTS_COLLECTION, userId);
    await updateDoc(cartRef, {
      items: [],
      totalAmount: 0,
      updatedAt: serverTimestamp(),
    });
  }

  // Create order
  async createOrder(data: Partial<Order>): Promise<string> {
    const orderRef = doc(collection(getDb(), ORDERS_COLLECTION));
    const orderNumber = `SS${Date.now().toString(36).toUpperCase()}`;
    
    const orderData: Partial<Order> = {
      id: orderRef.id,
      orderNumber,
      status: 'pending_payment',
      paymentStatus: 'pending',
      statusHistory: [{
        status: 'pending_payment',
        timestamp: Timestamp.now() as unknown as Order['createdAt'],
      }],
      createdAt: Timestamp.now() as unknown as Order['createdAt'],
      updatedAt: Timestamp.now() as unknown as Order['updatedAt'],
      ...data,
    };

    await setDoc(orderRef, orderData);
    return orderRef.id;
  }

  // Get orders by user
  async getOrdersByUser(userId: string): Promise<Order[]> {
    const q = query(
      collection(getDb(), ORDERS_COLLECTION),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Order);
  }

  // Update order status
  async updateOrderStatus(
    orderId: string, 
    status: Order['status'],
    note?: string,
    updatedBy?: string
  ): Promise<void> {
    const orderRef = doc(getDb(), ORDERS_COLLECTION, orderId);
    const snapshot = await getDoc(orderRef);
    
    if (!snapshot.exists()) throw new Error('Order not found');
    
    const order = snapshot.data() as Order;
    const statusHistory = [...order.statusHistory, {
      status,
      timestamp: Timestamp.now() as unknown as Order['createdAt'],
      note,
      updatedBy,
    }];

    const updates: Record<string, unknown> = {
      status,
      statusHistory,
      updatedAt: serverTimestamp(),
    };

    if (status === 'delivered') {
      updates.actualDelivery = serverTimestamp();
    }

    await updateDoc(orderRef, updates);
  }

  // Update inventory (with transaction)
  async updateInventory(
    productId: string,
    quantityChange: number,
    type: InventoryLog['type'],
    reason?: string,
    referenceId?: string,
    performedBy?: string
  ): Promise<void> {
    await runTransaction(getDb(), async (transaction) => {
      const productRef = doc(getDb(), PRODUCTS_COLLECTION, productId);
      const productSnapshot = await transaction.get(productRef);
      
      if (!productSnapshot.exists()) {
        throw new Error('Product not found');
      }

      const product = productSnapshot.data() as Product;
      const previousStock = product.stockQuantity;
      const newStock = previousStock + quantityChange;

      if (newStock < 0) {
        throw new Error('Insufficient stock');
      }

      // Update product stock
      transaction.update(productRef, {
        stockQuantity: newStock,
        isInStock: newStock > 0,
        updatedAt: serverTimestamp(),
      });

      // Create inventory log
      const logRef = doc(collection(getDb(), INVENTORY_LOGS_COLLECTION));
      transaction.set(logRef, {
        id: logRef.id,
        productId,
        type,
        quantity: Math.abs(quantityChange),
        previousStock,
        newStock,
        reason,
        referenceId,
        performedBy,
        createdAt: Timestamp.now(),
      });
    });
  }

  // Submit product review
  async submitReview(data: Partial<ProductReview>): Promise<string> {
    const reviewRef = doc(collection(getDb(), REVIEWS_COLLECTION));
    
    const reviewData: Partial<ProductReview> = {
      id: reviewRef.id,
      photos: [],
      isApproved: false,
      isFlagged: false,
      helpfulCount: 0,
      createdAt: Timestamp.now() as unknown as ProductReview['createdAt'],
      updatedAt: Timestamp.now() as unknown as ProductReview['updatedAt'],
      ...data,
    };

    await setDoc(reviewRef, reviewData);

    // Update product review count and average rating
    if (data.productId && data.rating) {
      const productRef = doc(getDb(), PRODUCTS_COLLECTION, data.productId);
      const productSnapshot = await getDoc(productRef);
      
      if (productSnapshot.exists()) {
        const product = productSnapshot.data() as Product;
        const newReviewCount = product.reviewCount + 1;
        const newAverageRating = (
          (product.averageRating * product.reviewCount) + data.rating
        ) / newReviewCount;

        await updateDoc(productRef, {
          reviewCount: newReviewCount,
          averageRating: Math.round(newAverageRating * 10) / 10,
        });
      }
    }

    return reviewRef.id;
  }

  // Get active offers
  async getActiveOffers(): Promise<SpecialOffer[]> {
    const now = Timestamp.now();
    const q = query(
      collection(getDb(), OFFERS_COLLECTION),
      where('isActive', '==', true),
      where('startDate', '<=', now),
      where('endDate', '>=', now)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as SpecialOffer);
  }
}

export const storeService = new StoreService();
