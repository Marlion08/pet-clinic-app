'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, storage, collection, addDoc, getDocs, query, where, serverTimestamp, ref, uploadBytes, getDownloadURL } from '@pet-clinic/firebase';
import type { Pet, PostType } from '@pet-clinic/types';

export default function CreatePostPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, userData } = useAuth();
  
  const [postType, setPostType] = useState<PostType>((searchParams.get('type') as PostType) || 'moment');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedPet, setSelectedPet] = useState<string>('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreview, setPhotoPreview] = useState<string[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Adoption/Mating fields
  const [petCategory, setPetCategory] = useState('dog');
  const [breed, setBreed] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [isVaccinated, setIsVaccinated] = useState(false);
  const [adoptionFee, setAdoptionFee] = useState('');
  const [requirements, setRequirements] = useState('');

  // Fundraising fields
  const [targetAmount, setTargetAmount] = useState('');
  const [rescueDescription, setRescueDescription] = useState('');
  const [estimatedCosts, setEstimatedCosts] = useState([{ item: '', amount: '' }]);

  // Location fields (for lost/found)
  const [location, setLocation] = useState('');
  const [lastSeen, setLastSeen] = useState('');

  useEffect(() => {
    if (user) {
      fetchPets();
    }
  }, [user]);

  const fetchPets = async () => {
    if (!user) return;
    try {
      const petsQuery = query(
        collection(db, 'pets'),
        where('ownerId', '==', user.uid)
      );
      const petsSnap = await getDocs(petsQuery);
      setPets(petsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Pet[]);
    } catch (error) {
      console.error('Error fetching pets:', error);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + photos.length > 5) {
      alert('Maximum 5 photos allowed');
      return;
    }
    
    setPhotos(prev => [...prev, ...files]);
    
    // Create previews
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoPreview(prev => prev.filter((_, i) => i !== index));
  };

  const uploadPhotos = async (): Promise<{ url: string; type: string }[]> => {
    const uploadedPhotos: { url: string; type: string }[] = [];
    
    for (const photo of photos) {
      const fileRef = ref(storage, `posts/${user!.uid}/${Date.now()}_${photo.name}`);
      await uploadBytes(fileRef, photo);
      const url = await getDownloadURL(fileRef);
      uploadedPhotos.push({ url, type: photo.type });
    }
    
    return uploadedPhotos;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !content.trim()) return;

    try {
      setLoading(true);
      setUploading(true);

      // Upload photos
      const uploadedPhotos = photos.length > 0 ? await uploadPhotos() : [];
      setUploading(false);

      // Get selected pet details
      const selectedPetData = pets.find(p => p.id === selectedPet);

      // Build post data
      const postData: any = {
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Anonymous',
        authorPhoto: userData?.photoURL || user.photoURL || null,
        type: postType,
        title: title.trim() || null,
        content: content.trim(),
        photos: uploadedPhotos,
        videos: [],
        petId: selectedPet || null,
        petName: selectedPetData?.name || null,
        petPhoto: selectedPetData?.photoUrl || null,
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        isActive: true,
        isPinned: false,
        isFeatured: false,
        isApproved: ['moment', 'help_request', 'help_offer'].includes(postType), // Auto-approve simple posts
        isFlagged: false,
        isAdminPost: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // Add type-specific data
      if (postType === 'adoption') {
        postData.adoptionDetails = {
          petCategory,
          breed: breed || null,
          age: age || null,
          gender: gender || null,
          isVaccinated,
          adoptionFee: adoptionFee ? parseInt(adoptionFee) : null,
          requirements: requirements || null,
          status: 'available'
        };
      }

      if (postType === 'mating') {
        postData.matingDetails = {
          petCategory,
          breed,
          gender,
          age,
          pedigree: false,
          healthCertified: false,
          requirements: requirements || null,
          status: 'looking'
        };
      }

      if (postType === 'rescue') {
        const costs = estimatedCosts
          .filter(c => c.item && c.amount)
          .map(c => ({ item: c.item, amount: parseInt(c.amount) }));
        
        postData.fundraisingDetails = {
          targetAmount: parseInt(targetAmount) || 0,
          raisedAmount: 0,
          donorCount: 0,
          rescueDescription,
          estimatedCosts: costs,
          redeemableAtClinic: true,
          status: 'active'
        };
        postData.isApproved = false; // Requires admin approval
      }

      if (postType === 'lost_pet' || postType === 'found_pet') {
        postData.location = {
          address: location,
          latitude: 0,
          longitude: 0
        };
        if (postType === 'lost_pet' && lastSeen) {
          postData.lastSeen = lastSeen;
        }
      }

      await addDoc(collection(db, 'posts'), postData);
      
      router.push('/community');
    } catch (error) {
      console.error('Error creating post:', error);
      alert('Failed to create post. Please try again.');
    } finally {
      setLoading(false);
      setUploading(false);
    }
  };

  const postTypes: { key: PostType; label: string; icon: string }[] = [
    { key: 'moment', label: 'Share Moment', icon: '📸' },
    { key: 'help_request', label: 'Ask for Help', icon: '🆘' },
    { key: 'help_offer', label: 'Offer Help', icon: '🤝' },
    { key: 'adoption', label: 'Adoption', icon: '🏠' },
    { key: 'mating', label: 'Mating', icon: '💕' },
    { key: 'lost_pet', label: 'Lost Pet', icon: '🔍' },
    { key: 'found_pet', label: 'Found Pet', icon: '✅' },
    { key: 'rescue', label: 'Start Rescue', icon: '🚑' }
  ];

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Please sign in to create a post</p>
          <Link href="/login" className="text-blue-600 font-medium">Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/community" className="text-gray-600 hover:text-gray-900">
            ← Cancel
          </Link>
          <h1 className="text-lg font-bold text-gray-900">Create Post</h1>
          <button
            onClick={handleSubmit}
            disabled={loading || !content.trim()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? (uploading ? 'Uploading...' : 'Posting...') : 'Post'}
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Post Type Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              What would you like to share?
            </label>
            <div className="grid grid-cols-4 gap-2">
              {postTypes.map(type => (
                <button
                  key={type.key}
                  type="button"
                  onClick={() => setPostType(type.key)}
                  className={`p-3 rounded-xl text-center transition ${
                    postType === type.key
                      ? 'bg-blue-100 border-2 border-blue-500'
                      : 'bg-white border border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span className="text-2xl">{type.icon}</span>
                  <p className="text-xs mt-1 font-medium text-gray-700">{type.label}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Pet Selection (for moments) */}
          {['moment', 'lost_pet'].includes(postType) && pets.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Pet (optional)
              </label>
              <select
                value={selectedPet}
                onChange={(e) => setSelectedPet(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">No pet selected</option>
                {pets.map(pet => (
                  <option key={pet.id} value={pet.id}>{pet.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Title */}
          {['help_request', 'help_offer', 'adoption', 'mating', 'lost_pet', 'found_pet', 'rescue'].includes(postType) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  postType === 'lost_pet' ? "Help find my pet!" :
                  postType === 'adoption' ? "Looking for a loving home" :
                  postType === 'rescue' ? "Rescue operation needed" :
                  "Give your post a title"
                }
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
          )}

          {/* Content */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {postType === 'moment' ? 'Caption' : 'Description'} *
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                postType === 'moment' ? "Share what's happening..." :
                postType === 'lost_pet' ? "Describe your pet, when and where last seen..." :
                postType === 'rescue' ? "Describe the rescue situation, why help is needed..." :
                "Tell us more..."
              }
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              required
            />
          </div>

          {/* Photo Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Photos {postType === 'lost_pet' && '(Highly recommended!)'}
            </label>
            <div className="flex gap-2 flex-wrap">
              {photoPreview.map((preview, index) => (
                <div key={index} className="relative">
                  <img
                    src={preview}
                    alt=""
                    className="w-20 h-20 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 text-sm"
                  >
                    ×
                  </button>
                </div>
              ))}
              {photos.length < 5 && (
                <label className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-gray-400 transition">
                  <span className="text-2xl text-gray-400">+</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">Up to 5 photos</p>
          </div>

          {/* Adoption/Mating Fields */}
          {(postType === 'adoption' || postType === 'mating') && (
            <div className="space-y-4 bg-blue-50 rounded-xl p-4">
              <h3 className="font-medium text-gray-900">Pet Details</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Type *</label>
                  <select
                    value={petCategory}
                    onChange={(e) => setPetCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  >
                    <option value="dog">Dog</option>
                    <option value="cat">Cat</option>
                    <option value="bird">Bird</option>
                    <option value="rabbit">Rabbit</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Breed</label>
                  <input
                    type="text"
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    placeholder="e.g., Labrador"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Age</label>
                  <input
                    type="text"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g., 2 years"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>
              </div>

              {postType === 'adoption' && (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="vaccinated"
                      checked={isVaccinated}
                      onChange={(e) => setIsVaccinated(e.target.checked)}
                      className="rounded"
                    />
                    <label htmlFor="vaccinated" className="text-sm text-gray-700">
                      Vaccinated
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Adoption Fee (₹)</label>
                    <input
                      type="number"
                      value={adoptionFee}
                      onChange={(e) => setAdoptionFee(e.target.value)}
                      placeholder="0 for free adoption"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm text-gray-600 mb-1">Requirements</label>
                <textarea
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Any specific requirements for adopters/mating partners..."
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg resize-none"
                />
              </div>
            </div>
          )}

          {/* Lost/Found Location */}
          {(postType === 'lost_pet' || postType === 'found_pet') && (
            <div className="space-y-4 bg-orange-50 rounded-xl p-4">
              <h3 className="font-medium text-gray-900">Location Details</h3>
              
              <div>
                <label className="block text-sm text-gray-600 mb-1">
                  {postType === 'lost_pet' ? 'Last Seen Location *' : 'Found Location *'}
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Near Gandhi Park, Anna Nagar"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  required
                />
              </div>

              {postType === 'lost_pet' && (
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Last Seen Date/Time</label>
                  <input
                    type="datetime-local"
                    value={lastSeen}
                    onChange={(e) => setLastSeen(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              )}
            </div>
          )}

          {/* Rescue Fundraising */}
          {postType === 'rescue' && (
            <div className="space-y-4 bg-red-50 rounded-xl p-4">
              <h3 className="font-medium text-gray-900">Fundraising Details</h3>
              <p className="text-xs text-gray-600">
                ⚠️ Funds can only be redeemed at S.S Pet Clinic for verified rescue operations.
              </p>
              
              <div>
                <label className="block text-sm text-gray-600 mb-1">Target Amount (₹) *</label>
                <input
                  type="number"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  placeholder="5000"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-1">Rescue Description *</label>
                <textarea
                  value={rescueDescription}
                  onChange={(e) => setRescueDescription(e.target.value)}
                  placeholder="Describe the animal's condition, location, urgency..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg resize-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Estimated Costs</label>
                {estimatedCosts.map((cost, index) => (
                  <div key={index} className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={cost.item}
                      onChange={(e) => {
                        const updated = [...estimatedCosts];
                        updated[index].item = e.target.value;
                        setEstimatedCosts(updated);
                      }}
                      placeholder="Item (e.g., Surgery)"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    <input
                      type="number"
                      value={cost.amount}
                      onChange={(e) => {
                        const updated = [...estimatedCosts];
                        updated[index].amount = e.target.value;
                        setEstimatedCosts(updated);
                      }}
                      placeholder="₹"
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => setEstimatedCosts(prev => prev.filter((_, i) => i !== index))}
                        className="text-red-500 px-2"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setEstimatedCosts(prev => [...prev, { item: '', amount: '' }])}
                  className="text-blue-600 text-sm font-medium"
                >
                  + Add cost item
                </button>
              </div>
            </div>
          )}

          {/* Submit Button (Mobile) */}
          <button
            type="submit"
            disabled={loading || !content.trim()}
            className="w-full bg-blue-600 text-white py-4 rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (uploading ? 'Uploading photos...' : 'Creating post...') : 'Create Post'}
          </button>
        </form>
      </div>
    </div>
  );
}
