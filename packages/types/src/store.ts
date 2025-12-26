// ============================================
// Store & Inventory Types
// ============================================

import type { Timestamp, MediaFile } from './common';

export type ProductCategory = 
  | 'food_dry'
  | 'food_wet'
  | 'food_treats'
  | 'supplements'
  | 'medicines'
  | 'grooming'
  | 'accessories'
  | 'toys'
  | 'beds_furniture'
  | 'hygiene'
  | 'travel'
  | 'other';

export type Product = {
  id: string;
  
  // Basic Info
  name: string;
  description: string;
  shortDescription: string;
  
  // Categorization
  category: ProductCategory;
  subcategory?: string;
  tags: string[];
  
  // For which pets
  forPetCategories: string[]; // dog, cat, etc.
  forBreeds?: string[];
  forAgeRange?: { min: number; max: number }; // in months
  
  // Pricing
  price: number;
  mrp: number;
  discount?: number;
  
  // Inventory
  sku: string;
  stockQuantity: number;
  lowStockThreshold: number;
  isInStock: boolean;
  
  // Media
  images: MediaFile[];
  primaryImage: MediaFile;
  
  // Brand
  brand: string;
  manufacturer?: string;
  
  // Details
  weight?: string;
  dimensions?: string;
  ingredients?: string;
  nutritionalInfo?: string;
  usageInstructions?: string;
  
  // Prescription
  requiresPrescription: boolean;
  
  // Status
  isActive: boolean;
  isFeatured: boolean;
  
  // Ratings
  averageRating: number;
  reviewCount: number;
  
  // AI Recommendations
  aiRecommendationScore?: number;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type CartItem = {
  productId: string;
  quantity: number;
  price: number;
  addedAt: Timestamp;
};

export type Cart = {
  id: string;
  userId: string;
  items: CartItem[];
  totalAmount: number;
  updatedAt: Timestamp;
};

export type OrderStatus = 
  | 'pending_payment'
  | 'payment_failed'
  | 'confirmed'
  | 'processing'
  | 'dispatched'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded';

export type Order = {
  id: string;
  userId: string;
  orderNumber: string;
  
  // Items
  items: OrderItem[];
  
  // Pricing
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  totalAmount: number;
  
  // Payment
  paymentMethod: 'upi_qr' | 'upi_intent' | 'cod' | 'wallet' | 'offline';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentId?: string;
  paymentDetails?: Record<string, unknown>;
  
  // Delivery
  deliveryAddress: DeliveryAddress;
  deliveryType: 'same_day' | 'standard' | 'pickup';
  estimatedDelivery?: Timestamp;
  actualDelivery?: Timestamp;
  
  // Tracking
  status: OrderStatus;
  trackingId?: string;
  trackingUrl?: string;
  statusHistory: OrderStatusHistory[];
  
  // Type
  orderType: 'online' | 'offline'; // offline = in-store purchase
  
  // Prescription
  prescriptionId?: string;
  
  // Notes
  customerNotes?: string;
  adminNotes?: string;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type OrderItem = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  productSnapshot: {
    name: string;
    image: string;
    sku: string;
  };
};

export type OrderStatusHistory = {
  status: OrderStatus;
  timestamp: Timestamp;
  note?: string;
  updatedBy?: string;
};

export type DeliveryAddress = {
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
};

export type InventoryLog = {
  id: string;
  productId: string;
  
  type: 'stock_in' | 'stock_out' | 'adjustment' | 'return';
  quantity: number;
  previousStock: number;
  newStock: number;
  
  reason?: string;
  referenceId?: string; // order id, etc.
  
  performedBy: string;
  createdAt: Timestamp;
};

export type ProductReview = {
  id: string;
  productId: string;
  userId: string;
  orderId: string;
  
  rating: number; // 1-5
  title?: string;
  content?: string;
  photos?: MediaFile[];
  
  // Moderation
  isApproved: boolean;
  isFlagged: boolean;
  flagReason?: string;
  
  // Helpful
  helpfulCount: number;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type SpecialOffer = {
  id: string;
  
  title: string;
  description: string;
  
  // Discount
  discountType: 'percentage' | 'flat';
  discountValue: number;
  
  // Conditions
  minOrderValue?: number;
  maxDiscount?: number;
  applicableProducts?: string[];
  applicableCategories?: ProductCategory[];
  
  // Validity
  startDate: Timestamp;
  endDate: Timestamp;
  
  // Usage
  usageLimit?: number;
  usedCount: number;
  perUserLimit?: number;
  
  // Targeting
  forUserTags?: string[]; // guest, online, regular
  forNewUsers?: boolean;
  
  // Code
  promoCode?: string;
  
  isActive: boolean;
  createdAt: Timestamp;
};
