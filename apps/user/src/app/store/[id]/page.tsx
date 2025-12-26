'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Product, ProductReview, Cart, CartItem } from '@pet-clinic/types';

const { doc, getDoc, collection, query, where, getDocs, setDoc, updateDoc, serverTimestamp, addDoc } = firestoreOperations;

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);

  const fetchData = useCallback(async () => {
    if (!params.id) return;

    try {
      // Fetch product
      const productRef = doc(db, 'products', params.id as string);
      const productSnap = await getDoc(productRef);
      
      if (!productSnap.exists()) {
        router.push('/store');
        return;
      }

      const productData = { id: productSnap.id, ...productSnap.data() } as Product;
      setProduct(productData);

      // Fetch reviews
      const reviewsRef = collection(db, 'productReviews');
      const reviewsQuery = query(
        reviewsRef, 
        where('productId', '==', params.id),
        where('isApproved', '==', true)
      );
      const reviewsSnapshot = await getDocs(reviewsQuery);
      const reviewsData = reviewsSnapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as ProductReview[];
      setReviews(reviewsData);

      // Fetch related products
      const productsRef = collection(db, 'products');
      const relatedQuery = query(
        productsRef,
        where('category', '==', productData.category),
        where('isActive', '==', true)
      );
      const relatedSnapshot = await getDocs(relatedQuery);
      const relatedData = relatedSnapshot.docs
        .map(d => ({ id: d.id, ...d.data() } as Product))
        .filter(p => p.id !== params.id)
        .slice(0, 4);
      setRelatedProducts(relatedData);

    } catch (error) {
      console.error('Error fetching product:', error);
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addToCart = async () => {
    if (!user || !product) return;
    
    setAddingToCart(true);
    try {
      // Get or create cart
      const cartsRef = collection(db, 'carts');
      const cartQuery = query(cartsRef, where('userId', '==', user.uid));
      const cartSnapshot = await getDocs(cartQuery);

      const newItem: CartItem = {
        productId: product.id,
        quantity,
        price: product.price,
        addedAt: serverTimestamp() as any
      };

      if (cartSnapshot.empty) {
        // Create new cart
        await addDoc(cartsRef, {
          userId: user.uid,
          items: [newItem],
          totalAmount: product.price * quantity,
          updatedAt: serverTimestamp()
        });
      } else {
        // Update existing cart
        const cartDoc = cartSnapshot.docs[0];
        const cartData = cartDoc.data() as Cart;
        const existingItemIndex = cartData.items.findIndex(
          item => item.productId === product.id
        );

        let updatedItems;
        if (existingItemIndex >= 0) {
          // Update quantity
          updatedItems = [...cartData.items];
          updatedItems[existingItemIndex].quantity += quantity;
        } else {
          // Add new item
          updatedItems = [...cartData.items, newItem];
        }

        const totalAmount = updatedItems.reduce(
          (sum, item) => sum + (item.price * item.quantity), 0
        );

        await updateDoc(doc(db, 'carts', cartDoc.id), {
          items: updatedItems,
          totalAmount,
          updatedAt: serverTimestamp()
        });
      }

      alert('Added to cart!');
    } catch (error) {
      console.error('Error adding to cart:', error);
      alert('Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const buyNow = async () => {
    await addToCart();
    router.push('/store/cart');
  };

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

  const images = product.images?.length > 0 ? product.images : (product.primaryImage ? [product.primaryImage] : []);
  const discountPercent = product.mrp > product.price 
    ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 px-4 py-3 flex items-center gap-4 shadow-sm">
        <button onClick={() => router.back()} className="text-2xl">←</button>
        <h1 className="font-semibold flex-1 truncate">{product.name}</h1>
        <Link href="/store/cart" className="text-2xl">🛒</Link>
      </div>

      {/* Image Gallery */}
      <div className="bg-white">
        <div className="relative h-72">
          {images.length > 0 && images[selectedImage]?.url ? (
            <Image
              src={images[selectedImage].url}
              alt={product.name}
              fill
              className="object-contain"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-6xl bg-gray-100">📦</div>
          )}
          {!product.isInStock && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white text-xl font-bold">Out of Stock</span>
            </div>
          )}
        </div>
        {images.length > 1 && (
          <div className="flex gap-2 p-4 overflow-x-auto">
            {images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedImage(idx)}
                className={`w-16 h-16 rounded-lg overflow-hidden border-2 ${
                  selectedImage === idx ? 'border-primary-600' : 'border-gray-200'
                }`}
              >
                <Image
                  src={img.url}
                  alt={`${product.name} ${idx + 1}`}
                  width={64}
                  height={64}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="bg-white mt-2 p-4">
        <p className="text-gray-500 text-sm">{product.brand}</p>
        <h2 className="text-xl font-semibold text-gray-800 mt-1">{product.name}</h2>
        
        {/* Rating */}
        <div className="flex items-center gap-2 mt-2">
          <div className="flex items-center gap-1 bg-green-600 text-white px-2 py-0.5 rounded text-sm">
            <span>{product.averageRating?.toFixed(1) || 'New'}</span>
            <span>⭐</span>
          </div>
          <span className="text-gray-500 text-sm">
            {product.reviewCount || 0} reviews
          </span>
        </div>

        {/* Price */}
        <div className="mt-4">
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-gray-900">₹{product.price}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-gray-400 line-through text-lg">₹{product.mrp}</span>
                <span className="text-green-600 font-medium">{discountPercent}% off</span>
              </>
            )}
          </div>
          <p className="text-gray-500 text-sm mt-1">Inclusive of all taxes</p>
        </div>

        {/* Delivery Info */}
        <div className="mt-4 p-3 bg-primary-50 rounded-lg">
          <p className="text-sm text-primary-800">
            <span className="font-medium">🚚 Free Delivery</span> for orders above ₹500
          </p>
          <p className="text-sm text-primary-700 mt-1">
            <span className="font-medium">⚡ Same Day Delivery</span> available in Madurai
          </p>
        </div>

        {/* Quantity */}
        {product.isInStock && (
          <div className="mt-4 flex items-center gap-4">
            <span className="text-gray-700">Quantity:</span>
            <div className="flex items-center border rounded-lg">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="px-4 py-2 text-xl hover:bg-gray-100"
              >
                −
              </button>
              <span className="px-4 py-2 font-medium">{quantity}</span>
              <button
                onClick={() => setQuantity(Math.min(10, quantity + 1))}
                className="px-4 py-2 text-xl hover:bg-gray-100"
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Description */}
      <div className="bg-white mt-2 p-4">
        <h3 className="font-semibold text-gray-800 mb-2">Description</h3>
        <p className="text-gray-600 text-sm whitespace-pre-line">{product.description}</p>
      </div>

      {/* Details */}
      <div className="bg-white mt-2 p-4">
        <h3 className="font-semibold text-gray-800 mb-3">Product Details</h3>
        <div className="space-y-2">
          {product.weight && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Weight</span>
              <span className="text-gray-800">{product.weight}</span>
            </div>
          )}
          {product.dimensions && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Dimensions</span>
              <span className="text-gray-800">{product.dimensions}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">SKU</span>
            <span className="text-gray-800">{product.sku}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">For</span>
            <span className="text-gray-800">{product.forPetCategories?.join(', ') || 'All pets'}</span>
          </div>
        </div>
      </div>

      {/* Ingredients/Nutritional Info */}
      {(product.ingredients || product.nutritionalInfo) && (
        <div className="bg-white mt-2 p-4">
          {product.ingredients && (
            <>
              <h3 className="font-semibold text-gray-800 mb-2">Ingredients</h3>
              <p className="text-gray-600 text-sm mb-4">{product.ingredients}</p>
            </>
          )}
          {product.nutritionalInfo && (
            <>
              <h3 className="font-semibold text-gray-800 mb-2">Nutritional Information</h3>
              <p className="text-gray-600 text-sm whitespace-pre-line">{product.nutritionalInfo}</p>
            </>
          )}
        </div>
      )}

      {/* Reviews */}
      <div className="bg-white mt-2 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800">Customer Reviews</h3>
          <span className="text-primary-600 text-sm">{reviews.length} reviews</span>
        </div>

        {reviews.length === 0 ? (
          <p className="text-gray-500 text-center py-4">No reviews yet</p>
        ) : (
          <div className="space-y-4">
            {reviews.slice(0, 3).map(review => (
              <div key={review.id} className="border-b pb-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map(star => (
                      <span
                        key={star}
                        className={`text-sm ${star <= review.rating ? 'text-yellow-500' : 'text-gray-300'}`}
                      >
                        ⭐
                      </span>
                    ))}
                  </div>
                  {review.title && (
                    <span className="font-medium text-gray-800">{review.title}</span>
                  )}
                </div>
                {review.content && (
                  <p className="text-gray-600 text-sm">{review.content}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="bg-white mt-2 p-4">
          <h3 className="font-semibold text-gray-800 mb-4">Related Products</h3>
          <div className="flex gap-3 overflow-x-auto">
            {relatedProducts.map(p => (
              <Link
                key={p.id}
                href={`/store/${p.id}`}
                className="min-w-[140px] bg-gray-50 rounded-lg overflow-hidden"
              >
                <div className="h-28 bg-gray-100 relative">
                  {p.primaryImage?.url ? (
                    <Image
                      src={p.primaryImage.url}
                      alt={p.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-3xl">📦</div>
                  )}
                </div>
                <div className="p-2">
                  <p className="text-xs font-medium text-gray-800 line-clamp-2">{p.name}</p>
                  <p className="text-primary-600 font-bold text-sm mt-1">₹{p.price}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Action Buttons */}
      {product.isInStock && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 flex gap-3">
          <button
            onClick={addToCart}
            disabled={addingToCart}
            className="flex-1 border-2 border-primary-600 text-primary-600 py-3 rounded-lg font-medium hover:bg-primary-50 disabled:opacity-50"
          >
            {addingToCart ? 'Adding...' : 'Add to Cart'}
          </button>
          <button
            onClick={buyNow}
            disabled={addingToCart}
            className="flex-1 bg-primary-600 text-white py-3 rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50"
          >
            Buy Now
          </button>
        </div>
      )}
    </div>
  );
}
