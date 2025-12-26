'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  useAdminAuth, 
  db,
  collection, 
  query, 
  orderBy, 
  getDocs, 
  where, 
  doc, 
  updateDoc,
  limit,
  startAfter,
} from '@pet-clinic/firebase';
import type { QueryDocumentSnapshot, DocumentData } from '@pet-clinic/firebase';
import type { Pet } from '@pet-clinic/types';

type PetFilter = 'all' | 'incomplete' | 'unsanitized' | 'vaccinated' | 'unvaccinated';
type PetSort = 'newest' | 'oldest' | 'name' | 'risk';

export default function AdminPetsPage() {
  const router = useRouter();
  const { admin, isLoading: authLoading } = useAdminAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<PetFilter>('all');
  const [sort, setSort] = useState<PetSort>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    incomplete: 0,
    unsanitized: 0,
    unvaccinated: 0,
  });

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [authLoading, admin, router]);

  useEffect(() => {
    if (admin) {
      fetchPets();
      fetchStats();
    }
  }, [admin, filter, sort]);

  const fetchStats = async () => {
    if (!db) return;
    
    try {
      const allPetsQuery = query(collection(db, 'pets'));
      const allSnapshot = await getDocs(allPetsQuery);
      
      let incomplete = 0;
      let unsanitized = 0;
      let unvaccinated = 0;
      
      allSnapshot.docs.forEach(doc => {
        const pet = doc.data() as Pet;
        if (!pet.isProfileComplete) incomplete++;
        if (!pet.sanitizedByAdmin) unsanitized++;
        if (!pet.isVaccinated) unvaccinated++;
      });
      
      setStats({
        total: allSnapshot.size,
        incomplete,
        unsanitized,
        unvaccinated,
      });
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  const fetchPets = async (loadMore = false) => {
    if (!db) return;
    
    setIsLoading(true);
    try {
      let petsQuery = query(
        collection(db, 'pets'),
        orderBy(sort === 'name' ? 'name' : 'createdAt', sort === 'oldest' ? 'asc' : 'desc'),
        limit(20)
      );
      
      // Apply filters
      if (filter === 'incomplete') {
        petsQuery = query(
          collection(db, 'pets'),
          where('isProfileComplete', '==', false),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
      } else if (filter === 'unsanitized') {
        petsQuery = query(
          collection(db, 'pets'),
          where('sanitizedByAdmin', '==', false),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
      } else if (filter === 'unvaccinated') {
        petsQuery = query(
          collection(db, 'pets'),
          where('isVaccinated', '==', false),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
      } else if (filter === 'vaccinated') {
        petsQuery = query(
          collection(db, 'pets'),
          where('isVaccinated', '==', true),
          orderBy('createdAt', 'desc'),
          limit(20)
        );
      }
      
      if (loadMore && lastDoc) {
        petsQuery = query(petsQuery, startAfter(lastDoc));
      }
      
      const snapshot = await getDocs(petsQuery);
      const fetchedPets = snapshot.docs.map(doc => doc.data() as Pet);
      
      if (loadMore) {
        setPets(prev => [...prev, ...fetchedPets]);
      } else {
        setPets(fetchedPets);
      }
      
      setLastDoc(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === 20);
    } catch (err) {
      console.error('Failed to fetch pets:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSanitize = async (petId: string) => {
    if (!db || !admin) return;
    
    try {
      await updateDoc(doc(db, 'pets', petId), {
        sanitizedByAdmin: true,
        sanitizedAt: new Date(),
        sanitizedBy: admin.email,
      });
      
      setPets(prev => prev.map(p => 
        p.id === petId 
          ? { ...p, sanitizedByAdmin: true, sanitizedBy: admin.email } 
          : p
      ));
      
      fetchStats();
    } catch (err) {
      console.error('Failed to sanitize pet:', err);
    }
  };

  const filteredPets = pets.filter(pet => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      pet.name?.toLowerCase().includes(query) ||
      pet.breed?.toLowerCase().includes(query) ||
      pet.category?.toLowerCase().includes(query)
    );
  });

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'green': return 'bg-green-500';
      case 'yellow': return 'bg-yellow-500';
      case 'orange': return 'bg-orange-500';
      case 'red': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-gray-500 hover:text-gray-700">
              ← Back
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Pet Management</h1>
          </div>
          <Link
            href="/pets/create"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            + Add Pet
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-xl shadow-sm">
            <div className="text-3xl font-bold text-gray-900">{stats.total}</div>
            <div className="text-sm text-gray-500">Total Pets</div>
          </div>
          <div 
            className={`bg-white p-4 rounded-xl shadow-sm cursor-pointer border-2 ${filter === 'incomplete' ? 'border-orange-500' : 'border-transparent'}`}
            onClick={() => setFilter(filter === 'incomplete' ? 'all' : 'incomplete')}
          >
            <div className="text-3xl font-bold text-orange-600">{stats.incomplete}</div>
            <div className="text-sm text-gray-500">Incomplete Profiles</div>
          </div>
          <div 
            className={`bg-white p-4 rounded-xl shadow-sm cursor-pointer border-2 ${filter === 'unsanitized' ? 'border-yellow-500' : 'border-transparent'}`}
            onClick={() => setFilter(filter === 'unsanitized' ? 'all' : 'unsanitized')}
          >
            <div className="text-3xl font-bold text-yellow-600">{stats.unsanitized}</div>
            <div className="text-sm text-gray-500">Unsanitized</div>
          </div>
          <div 
            className={`bg-white p-4 rounded-xl shadow-sm cursor-pointer border-2 ${filter === 'unvaccinated' ? 'border-red-500' : 'border-transparent'}`}
            onClick={() => setFilter(filter === 'unvaccinated' ? 'all' : 'unvaccinated')}
          >
            <div className="text-3xl font-bold text-red-600">{stats.unvaccinated}</div>
            <div className="text-sm text-gray-500">Unvaccinated</div>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white p-4 rounded-xl shadow-sm mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search pets by name, breed, or category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as PetFilter)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Pets</option>
                <option value="incomplete">Incomplete Profiles</option>
                <option value="unsanitized">Unsanitized</option>
                <option value="vaccinated">Vaccinated</option>
                <option value="unvaccinated">Unvaccinated</option>
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as PetSort)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">By Name</option>
              </select>
            </div>
          </div>
        </div>

        {/* Pets Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pet</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Breed</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Age</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Risk</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {isLoading && pets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      Loading pets...
                    </td>
                  </tr>
                ) : filteredPets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                      No pets found
                    </td>
                  </tr>
                ) : (
                  filteredPets.map((pet) => (
                    <tr key={pet.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl bg-gray-100 relative`}>
                            {pet.category === 'dog' ? '🐕' : 
                             pet.category === 'cat' ? '🐈' :
                             pet.category === 'bird' ? '🦜' :
                             pet.category === 'rabbit' ? '🐰' :
                             pet.category === 'hamster' ? '🐹' :
                             pet.category === 'fish' ? '🐠' :
                             pet.category === 'reptile' ? '🦎' : '🐾'}
                            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${getRiskColor(pet.riskColorRing)}`} />
                          </div>
                          <div>
                            <div className="font-medium text-gray-900">{pet.name}</div>
                            <div className="text-xs text-gray-500">
                              {pet.gender === 'male' ? '♂' : '♀'} • {pet.neuteringStatus === 'neutered' ? 'Neutered' : 'Intact'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 capitalize">{pet.category}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {pet.isMixedBreed ? `Mixed (${pet.mixedBreedDetails || 'Unknown'})` : pet.breed}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {pet.ageInMonths ? `${Math.floor(pet.ageInMonths / 12)}y ${pet.ageInMonths % 12}m` : 'Unknown'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {!pet.isProfileComplete && (
                            <span className="px-2 py-0.5 text-xs rounded-full bg-orange-100 text-orange-700">
                              Incomplete
                            </span>
                          )}
                          {!pet.sanitizedByAdmin && (
                            <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-100 text-yellow-700">
                              Unsanitized
                            </span>
                          )}
                          {!pet.isVaccinated && (
                            <span className="px-2 py-0.5 text-xs rounded-full bg-red-100 text-red-700">
                              Unvaccinated
                            </span>
                          )}
                          {pet.isProfileComplete && pet.sanitizedByAdmin && pet.isVaccinated && (
                            <span className="px-2 py-0.5 text-xs rounded-full bg-green-100 text-green-700">
                              Complete
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block w-6 h-6 rounded-full ${getRiskColor(pet.riskColorRing)}`} title={`Risk: ${pet.riskLevel}`} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Link
                            href={`/pets/${pet.id}`}
                            className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                          >
                            View
                          </Link>
                          {!pet.sanitizedByAdmin && (
                            <button
                              onClick={() => handleSanitize(pet.id)}
                              className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200"
                            >
                              Sanitize
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Load More */}
          {hasMore && filteredPets.length > 0 && (
            <div className="p-4 text-center border-t">
              <button
                onClick={() => fetchPets(true)}
                disabled={isLoading}
                className="px-6 py-2 text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                {isLoading ? 'Loading...' : 'Load More'}
              </button>
            </div>
          )}
        </div>

        {/* Bulk Actions Panel */}
        {filter === 'incomplete' && stats.incomplete > 0 && (
          <div className="mt-6 bg-orange-50 border border-orange-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-orange-800">
                  {stats.incomplete} users have incomplete pet profiles
                </h3>
                <p className="text-sm text-orange-700 mt-1">
                  Send bulk reminders to encourage profile completion and unlock store offers.
                </p>
              </div>
              <button className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700">
                Send Bulk Reminder
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
