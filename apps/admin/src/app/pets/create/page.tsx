'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth, db, collection, query, where, getDocs, limit } from '@pet-clinic/firebase';
import { petService, userService } from '@pet-clinic/firebase';
import { 
  PET_CATEGORIES, 
  getBreedsForCategory, 
  getVaccinationsForCategory,
  type BreedInfo 
} from '@pet-clinic/utils';
import type { Pet, PetCategory, PetGender, NeuteringStatus, User } from '@pet-clinic/types';

interface PetFormData {
  name: string;
  category: PetCategory | '';
  breed: string;
  isMixedBreed: boolean;
  mixedBreedDetails: string;
  ageInMonths: number;
  gender: PetGender | '';
  neuteringStatus: NeuteringStatus;
  pregnancyCount: number;
  isVaccinated: boolean;
  vaccinations: Array<{
    vaccineName: string;
    vaccineType: string;
    nextDueDate: string;
  }>;
}

export default function AdminCreatePetPage() {
  const router = useRouter();
  const { admin, isLoading: authLoading } = useAdminAuth();
  
  // User selection
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [createNewUser, setCreateNewUser] = useState(false);
  const [newUserData, setNewUserData] = useState({
    name: '',
    phone: '',
    email: '',
  });
  
  // Pet form
  const [formData, setFormData] = useState<PetFormData>({
    name: '',
    category: '',
    breed: '',
    isMixedBreed: false,
    mixedBreedDetails: '',
    ageInMonths: 0,
    gender: '',
    neuteringStatus: 'unknown',
    pregnancyCount: 0,
    isVaccinated: false,
    vaccinations: [],
  });
  
  const [breeds, setBreeds] = useState<BreedInfo[]>([]);
  const [availableVaccinations, setAvailableVaccinations] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [authLoading, admin, router]);

  useEffect(() => {
    if (formData.category) {
      setBreeds(getBreedsForCategory(formData.category));
      setAvailableVaccinations(getVaccinationsForCategory(formData.category));
    }
  }, [formData.category]);

  const searchUsers = async () => {
    if (!db || !userSearchQuery.trim()) return;
    
    setIsSearchingUsers(true);
    try {
      // Search by phone or email
      const usersRef = collection(db, 'users');
      const results: User[] = [];
      
      // Search by phone
      const phoneQuery = query(
        usersRef,
        where('phone', '>=', userSearchQuery),
        where('phone', '<=', userSearchQuery + '\uf8ff'),
        limit(5)
      );
      const phoneSnapshot = await getDocs(phoneQuery);
      phoneSnapshot.docs.forEach(doc => {
        const user = doc.data() as User;
        if (!results.find(u => u.id === user.id)) {
          results.push(user);
        }
      });
      
      // Search by name
      const nameQuery = query(
        usersRef,
        where('name', '>=', userSearchQuery),
        where('name', '<=', userSearchQuery + '\uf8ff'),
        limit(5)
      );
      const nameSnapshot = await getDocs(nameQuery);
      nameSnapshot.docs.forEach(doc => {
        const user = doc.data() as User;
        if (!results.find(u => u.id === user.id)) {
          results.push(user);
        }
      });
      
      setUserSearchResults(results);
    } catch (err) {
      console.error('User search error:', err);
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const updateFormData = (updates: Partial<PetFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!admin) return;
    if (!selectedUser && !createNewUser) {
      setError('Please select an existing user or create a new one');
      return;
    }
    if (!formData.name || !formData.category || !formData.gender) {
      setError('Please fill in all required fields');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    
    try {
      let ownerId = selectedUser?.id;
      
      // Create new user if needed
      if (createNewUser) {
        if (!newUserData.phone) {
          setError('Phone number is required for new user');
          setIsSubmitting(false);
          return;
        }
        
        // Create user via admin
        const result = await userService.createUserByAdmin({
          name: newUserData.name,
          phone: newUserData.phone,
          email: newUserData.email || undefined,
        }, admin.email || 'admin');
        
        ownerId = result.userId;
        
        if (result.magicLinkSent) {
          console.log('Magic link sent to user:', newUserData.email);
        }
      }
      
      if (!ownerId) {
        setError('Failed to determine user ID');
        setIsSubmitting(false);
        return;
      }
      
      // Create pet
      const petData: Partial<Pet> = {
        name: formData.name,
        category: formData.category as PetCategory,
        breed: formData.breed || 'unknown',
        isMixedBreed: formData.isMixedBreed,
        mixedBreedDetails: formData.mixedBreedDetails || undefined,
        ageInMonths: formData.ageInMonths,
        ageAccuracy: 'approximate',
        gender: formData.gender as PetGender,
        neuteringStatus: formData.neuteringStatus,
        pregnancyCount: formData.gender === 'female' ? formData.pregnancyCount : undefined,
        isVaccinated: formData.isVaccinated,
        vaccinations: formData.vaccinations.map((v, idx) => ({
          id: `vax-${idx}`,
          vaccineName: v.vaccineName,
          vaccineType: v.vaccineType,
          administeredAt: { seconds: Date.now() / 1000, nanoseconds: 0 } as any,
          nextDueDate: v.nextDueDate ? { seconds: new Date(v.nextDueDate).getTime() / 1000, nanoseconds: 0 } as any : undefined,
        })),
        photos: [],
        ailments: [],
        temperament: [],
        identificationPhotos: [],
        weightHistory: [],
        currentMedications: [],
        riskLevel: 'low',
        riskColorRing: 'green',
        isProfileComplete: false, // Basic info only from admin
        sanitizedByAdmin: true, // Admin-created pets are pre-sanitized
        sanitizedAt: { seconds: Date.now() / 1000, nanoseconds: 0 } as any,
        sanitizedBy: admin.email || 'admin',
        createdByAdmin: true,
        adminCreatorId: admin.email || 'admin',
      };
      
      await petService.createPet(ownerId, petData);
      
      setSuccess('Pet profile created successfully!');
      setTimeout(() => {
        router.push('/pets');
      }, 1500);
    } catch (err) {
      console.error('Failed to create pet:', err);
      setError('Failed to create pet profile. Please try again.');
    } finally {
      setIsSubmitting(false);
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
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/pets" className="text-gray-500 hover:text-gray-700">
            ← Back
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Add New Pet (Admin)</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg">
            {error}
          </div>
        )}
        
        {success && (
          <div className="mb-4 p-3 bg-green-50 text-green-600 rounded-lg">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* User Selection */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Pet Owner</h2>
            
            {!selectedUser && !createNewUser && (
              <>
                <div className="flex gap-2 mb-4">
                  <input
                    type="text"
                    placeholder="Search by phone or name..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), searchUsers())}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={searchUsers}
                    disabled={isSearchingUsers}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isSearchingUsers ? 'Searching...' : 'Search'}
                  </button>
                </div>
                
                {userSearchResults.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {userSearchResults.map(user => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => setSelectedUser(user)}
                        className="w-full p-3 border border-gray-200 rounded-lg text-left hover:border-blue-500 hover:bg-blue-50"
                      >
                        <div className="font-medium">{user.name}</div>
                        <div className="text-sm text-gray-500">
                          {user.phone} • {user.email || 'No email'} • Tag: {user.tag}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                
                <button
                  type="button"
                  onClick={() => setCreateNewUser(true)}
                  className="text-blue-600 hover:text-blue-700 text-sm"
                >
                  + Create new user instead
                </button>
              </>
            )}
            
            {selectedUser && (
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <div>
                  <div className="font-medium">{selectedUser.name}</div>
                  <div className="text-sm text-gray-600">
                    {selectedUser.phone} • {selectedUser.email || 'No email'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="text-red-600 hover:text-red-700"
                >
                  Change
                </button>
              </div>
            )}
            
            {createNewUser && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">New User Details</h3>
                  <button
                    type="button"
                    onClick={() => setCreateNewUser(false)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      value={newUserData.name}
                      onChange={(e) => setNewUserData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                    <input
                      type="tel"
                      value={newUserData.phone}
                      onChange={(e) => setNewUserData(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email (for magic link)</label>
                    <input
                      type="email"
                      value={newUserData.email}
                      onChange={(e) => setNewUserData(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <p className="text-sm text-gray-500">
                  A magic link will be sent to the user's email if provided. They can set their password on first login.
                </p>
              </div>
            )}
          </div>

          {/* Pet Basic Info */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Pet Information (Points 1-6)</h2>
            
            <div className="space-y-4">
              {/* 1. Pet Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pet Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => updateFormData({ name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {/* 1. Pet Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Pet Category *</label>
                <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
                  {PET_CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => updateFormData({ category: cat.id, breed: '' })}
                      className={`p-3 rounded-lg border-2 text-center transition-all ${
                        formData.category === cat.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-2xl">{cat.icon}</div>
                      <div className="text-xs mt-1">{cat.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. Breed */}
              {formData.category && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Breed *</label>
                  <div className="flex items-center gap-4 mb-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.isMixedBreed}
                        onChange={(e) => updateFormData({ 
                          isMixedBreed: e.target.checked,
                          breed: e.target.checked ? 'mixed_breed' : ''
                        })}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm text-gray-700">Mixed Breed</span>
                    </label>
                  </div>
                  
                  {formData.isMixedBreed ? (
                    <input
                      type="text"
                      value={formData.mixedBreedDetails}
                      onChange={(e) => updateFormData({ mixedBreedDetails: e.target.value })}
                      placeholder="Describe the mix (e.g., Labrador + Indie)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  ) : (
                    <select
                      value={formData.breed}
                      onChange={(e) => updateFormData({ breed: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select breed...</option>
                      {breeds.map(breed => (
                        <option key={breed.id} value={breed.id}>
                          {breed.name} {breed.nameInTamil ? `(${breed.nameInTamil})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* 3. Age */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Age (Approximate)</label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Years</label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={Math.floor(formData.ageInMonths / 12)}
                      onChange={(e) => {
                        const years = parseInt(e.target.value) || 0;
                        const months = formData.ageInMonths % 12;
                        updateFormData({ ageInMonths: years * 12 + months });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Months</label>
                    <input
                      type="number"
                      min="0"
                      max="11"
                      value={formData.ageInMonths % 12}
                      onChange={(e) => {
                        const months = parseInt(e.target.value) || 0;
                        const years = Math.floor(formData.ageInMonths / 12);
                        updateFormData({ ageInMonths: years * 12 + months });
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Gender & Neutering */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Gender *</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => updateFormData({ gender: e.target.value as PetGender })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select gender...</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Neutering Status</label>
                  <select
                    value={formData.neuteringStatus}
                    onChange={(e) => updateFormData({ neuteringStatus: e.target.value as NeuteringStatus })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="unknown">Unknown</option>
                    <option value="neutered">{formData.gender === 'female' ? 'Spayed' : 'Neutered'}</option>
                    <option value="not_neutered">Not {formData.gender === 'female' ? 'Spayed' : 'Neutered'}</option>
                  </select>
                </div>
              </div>

              {formData.gender === 'female' && formData.neuteringStatus !== 'neutered' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Number of Pregnancies</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.pregnancyCount}
                    onChange={(e) => updateFormData({ pregnancyCount: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* 6. Vaccination */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Vaccination Status</label>
                <div className="flex gap-4 mb-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="vaccinated"
                      checked={formData.isVaccinated}
                      onChange={() => updateFormData({ isVaccinated: true })}
                      className="w-4 h-4 text-blue-600"
                    />
                    <span>Vaccinated</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="vaccinated"
                      checked={!formData.isVaccinated}
                      onChange={() => updateFormData({ isVaccinated: false, vaccinations: [] })}
                      className="w-4 h-4 text-blue-600"
                    />
                    <span>Not Vaccinated / Unknown</span>
                  </label>
                </div>

                {formData.isVaccinated && availableVaccinations.length > 0 && (
                  <div className="space-y-2 pl-4 border-l-2 border-gray-200">
                    <p className="text-sm text-gray-600">Select vaccinations received:</p>
                    {availableVaccinations.map(vax => {
                      const isSelected = formData.vaccinations.some(v => v.vaccineName === vax);
                      return (
                        <div key={vax} className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                updateFormData({
                                  vaccinations: [...formData.vaccinations, {
                                    vaccineName: vax,
                                    vaccineType: vax,
                                    nextDueDate: '',
                                  }]
                                });
                              } else {
                                updateFormData({
                                  vaccinations: formData.vaccinations.filter(v => v.vaccineName !== vax)
                                });
                              }
                            }}
                            className="w-4 h-4 text-blue-600 rounded"
                          />
                          <span className="text-sm">{vax}</span>
                          {isSelected && (
                            <input
                              type="date"
                              placeholder="Next due date"
                              value={formData.vaccinations.find(v => v.vaccineName === vax)?.nextDueDate || ''}
                              onChange={(e) => {
                                updateFormData({
                                  vaccinations: formData.vaccinations.map(v =>
                                    v.vaccineName === vax ? { ...v, nextDueDate: e.target.value } : v
                                  )
                                });
                              }}
                              className="px-2 py-1 border border-gray-300 rounded text-sm"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-4">
            <Link
              href="/pets"
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg text-center hover:bg-gray-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Pet Profile'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
