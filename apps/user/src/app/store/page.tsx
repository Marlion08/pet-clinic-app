'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth, db, firestoreOperations } from '@pet-clinic/firebase';
import type { Product, Pet, SpecialOffer } from '@pet-clinic/types';

const { collection, query, where, getDocs, orderBy, limit } = firestoreOperations;

const CATEGORY_LABELS: Record<string, string> = {
  all: 'All Products',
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

export default function StorePage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [featuredPet, setFeaturedPet] = useState<Pet | null>(null);
  const [offers, setOffers] = useState<SpecialOffer[]>([]);
  const [aiRecommendations, setAiRecommendations] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);

  const fetchData = useCallback(async () => {
    try {
      // Fetch products
      const productsRef = collection(db, 'products');
      const productsQuery = query(productsRef, where('isActive', '==', true));
      const productsSnapshot = await getDocs(productsQuery);
      const productsData = productsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];
      setProducts(productsData);

      // Fetch user's pets for recommendations
      if (user) {
        const petsRef = collection(db, 'pets');
        const petsQuery = query(petsRef, where('ownerId', '==', user.uid));
        const petsSnapshot = await getDocs(petsQuery);
        const petsData = petsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Pet[];
        setPets(petsData);

        // Fetch cart count
        const cartRef = collection(db, 'carts');
        const cartQuery = query(cartRef, where('userId', '==', user.uid));
        const cartSnapshot = await getDocs(cartQuery);
        if (!cartSnapshot.empty) {
          const cartData = cartSnapshot.docs[0].data();
          setCartCount(cartData.items?.length || 0);
        }
      }

      // Fetch pet of the week
      const featuredRef = collection(db, 'petOfTheWeek');
      const featuredQuery = query(featuredRef, orderBy('weekStart', 'desc'), limit(1));
      const featuredSnapshot = await getDocs(featuredQuery);
      if (!featuredSnapshot.empty) {
        const featuredData = featuredSnapshot.docs[0].data();
        // Fetch the actual pet
        const petRef = collection(db, 'pets');
        const petQuery = query(petRef, where('__name__', '==', featuredData.petId));
        const petSnapshot = await getDocs(petQuery);
        if (!petSnapshot.empty) {
          setFeaturedPet({
            id: petSnapshot.docs[0].id,
            ...petSnapshot.docs[0].data()
          } as Pet);
        }
      }

      // Fetch active offers
      const now = new Date();
      const offersRef = collection(db, 'offers');
      const offersQuery = query(offersRef, where('isActive', '==', true));
      const offersSnapshot = await getDocs(offersQuery);
      const offersData = offersSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as SpecialOffer))
        .filter(offer => {
          const endDate = offer.endDate?.toDate?.() || new Date(offer.endDate as unknown as string);
          return endDate > now;
        });
      setOffers(offersData);

    } catch (error) {
      console.error('Error fetching store data:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Fetch AI recommendations
  const fetchAiRecommendations = useCallback(async () => {
    if (!user || pets.length === 0 || products.length === 0) return;

    try {
      const response = await fetch('/api/ai/store/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pets: pets.map(p => ({
            category: p.category,
            breed: p.breed,
            age: p.age,
            healthConditions: p.selectedAilments || [],
            currentDiet: p.diet
          })),
          products: products.slice(0, 50).map(p => ({
            id: p.id,
            name: p.name,
            category: p.category,
            forPetCategories: p.forPetCategories,
            description: p.shortDescription
          }))
        })
      });

      if (response.ok) {
        const data = await response.json();
        const recommendedIds = data.recommendations || [];
        const recommended = products.filter(p => recommendedIds.includes(p.id));
        setAiRecommendations(recommended.slice(0, 6));
      }
    } catch (error) {
      console.error('Error fetching AI recommendations:', error);
    }
  }, [user, pets, products]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (pets.length > 0 && products.length > 0) {
      fetchAiRecommendations();
    }
  }, [pets, products, fetchAiRecommendations]);

  const filteredProducts = products.filter(product => {
    const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
    const matchesSearch = searchQuery === '' || 
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.brand.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getRiskColor = (pet: Pet) => {
    const level = pet.healthRiskLevel || 'green';
    const colors = {
      green: 'ring-green-500',
      yellow: 'ring-yellow-500',
      orange: 'ring-orange-500',
      red: 'ring-red-500'
    };
    return colors[level as keyof typeof colors] || colors.green;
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
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-4 sticky top-0 z-10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold">🛒 Pet Store</h1>
            <p className="text-primary-100 text-sm">Quality products for your furry friends</p>
          </div>
          <Link 
            href="/store/cart" 
            className="relative bg-white/20 p-2 rounded-full"
          >
            <span className="text-2xl">🛒</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>
        </div>

        {/* Search */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-2 pl-10 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-white"
          />
          <span className="absolute left-3 top-2.5">🔍</span>
        </div>
      </div>

      {/* Pet of the Week Banner */}
      {featuredPet && (
        <div className="mx-4 mt-4 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-xl p-4 text-white">
          <div className="flex items-center gap-4">
            <div className={`w-16 h-16 rounded-full ring-4 ${getRiskColor(featuredPet)} overflow-hidden bg-white`}>
              {featuredPet.photos?.[0] ? (
                <Image
                  src={featuredPet.photos[0].url}
                  alt={featuredPet.name}
                  width={64}
                  height={64}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl">
                  {featuredPet.category === 'dog' ? '🐕' : featuredPet.category === 'cat' ? '🐈' : '🐾'}
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className="text-yellow-100 text-xs font-medium">⭐ PET OF THE WEEK</p>
              <h3 className="text-lg font-bold">{featuredPet.name}</h3>
              <p className="text-yellow-100 text-sm">Celebrity greeter this week!</p>
            </div>
            <div className="text-4xl animate-bounce">🎉</div>
          </div>
        </div>
      )}

      {/* Active Offers */}
      {offers.length > 0 && (
        <div className="px-4 mt-4">
          <h2 className="text-lg font-semibold text-gray-800 mb-2">🎁 Special Offers</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {offers.map(offer => (
              <div 
                key={offer.id}
                className="min-w-[200px] bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg p-3 text-white"
              >
                <p className="font-bold">{offer.title}</p>
                <p className="text-primary-100 text-sm">{offer.description}</p>
                {offer.promoCode && (
                  <div className="mt-2 bg-white/20 rounded px-2 py-1 text-xs text-center">
                    Code: {offer.promoCode}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Recommendations */}
      {aiRecommendations.length > 0 && (
        <div className="px-4 mt-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xl">✨</span>
            <h2 className="text-lg font-semibold text-gray-800">Recommended for Your Pets</h2>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {aiRecommendations.map(product => (
              <Link
                key={product.id}
                href={`/store/${product.id}`}
                className="min-w-[160px] bg-white rounded-lg shadow-sm overflow-hidden"
              >
                <div className="h-32 bg-gray-100 relative">
                  {product.primaryImage?.url ? (
                    <Image
                      src={product.primaryImage.url}
                      alt={product.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">📦</div>
                  )}
                  <div className="absolute top-2 right-2 bg-primary-600 text-white text-xs px-2 py-0.5 rounded-full">
                    AI Pick
                  </div>
                </div>
                <div className="p-2">
                  <p className="text-sm font-medium text-gray-800 line-clamp-2">{product.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-primary-600 font-bold">₹{product.price}</span>
                    {product.mrp > product.price && (
                      <span className="text-gray-400 text-xs line-through">₹{product.mrp}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Categories */}
      <div className="px-4 mt-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Categories</h2>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSelectedCategory(key)}
              className={`px-4 py-2 rounded-full text-sm whitespace-nowrap transition-colors ${
                selectedCategory === key
                  ? 'bg-primary-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-gray-800">
            {CATEGORY_LABELS[selectedCategory]}
          </h2>
          <span className="text-gray-500 text-sm">{filteredProducts.length} products</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-2">📦</p>
            <p className="text-gray-500">No products found</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {filteredProducts.map(product => (
              <Link
                key={product.id}
                href={`/store/${product.id}`}
                className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="h-36 bg-gray-100 relative">
                  {product.primaryImage?.url ? (
                    <Image
                      src={product.primaryImage.url}
                      alt={product.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">📦</div>
                  )}
                  {!product.isInStock && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <span className="text-white font-medium">Out of Stock</span>
                    </div>
                  )}
                  {product.isFeatured && (
                    <div className="absolute top-2 left-2 bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">
                      Featured
                    </div>
                  )}
                  {product.discount && product.discount > 0 && (
                    <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                      {product.discount}% OFF
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-xs text-gray-500 mb-1">{product.brand}</p>
                  <p className="text-sm font-medium text-gray-800 line-clamp-2">{product.name}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-yellow-500 text-xs">⭐</span>
                    <span className="text-xs text-gray-600">{product.averageRating?.toFixed(1) || 'New'}</span>
                    {product.reviewCount > 0 && (
                      <span className="text-xs text-gray-400">({product.reviewCount})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-primary-600 font-bold">₹{product.price}</span>
                    {product.mrp > product.price && (
                      <span className="text-gray-400 text-xs line-through">₹{product.mrp}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-2 flex justify-around">
        <Link href="/dashboard" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">🏠</span>
          <span className="text-xs">Home</span>
        </Link>
        <Link href="/store" className="flex flex-col items-center py-2 text-primary-600">
          <span className="text-xl">🛒</span>
          <span className="text-xs font-medium">Store</span>
        </Link>
        <Link href="/consultations" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">📋</span>
          <span className="text-xs">Consult</span>
        </Link>
        <Link href="/journal" className="flex flex-col items-center py-2 text-gray-500">
          <span className="text-xl">📔</span>
          <span className="text-xs">Journal</span>
        </Link>
      </div>
    </div>
  );
}
