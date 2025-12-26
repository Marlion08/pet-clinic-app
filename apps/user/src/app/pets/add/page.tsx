'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { useAuth } from '@pet-clinic/firebase';
import { petService } from '@pet-clinic/firebase';
import { 
  PET_CATEGORIES, 
  getBreedsForCategory, 
  getVaccinationsForCategory,
  type BreedInfo 
} from '@pet-clinic/utils';
import type { Pet, PetCategory, PetGender, NeuteringStatus, AgeAccuracy } from '@pet-clinic/types';

// Steps for the wizard
type WizardStep = 
  | 'basic' 
  | 'breed' 
  | 'age' 
  | 'gender' 
  | 'vaccination' 
  | 'photos'
  | 'ai-medical-history'
  | 'ai-ailments'
  | 'ai-temperament'
  | 'identification'
  | 'diet'
  | 'complete';

interface PetFormData {
  name: string;
  category: PetCategory | '';
  breed: string;
  isMixedBreed: boolean;
  mixedBreedDetails: string;
  dateOfBirth: string;
  ageInMonths: number;
  ageAccuracy: AgeAccuracy;
  gender: PetGender | '';
  neuteringStatus: NeuteringStatus;
  pregnancyCount: number;
  isVaccinated: boolean | null;
  vaccinations: Array<{
    vaccineName: string;
    vaccineType: string;
    nextDueDate: string;
  }>;
  photos: File[];
  photoUrls: string[];
  profilePhotoIndex: number;
  medicalHistory: string;
  selectedAilments: string[];
  selectedTemperament: string[];
  identificationMarks: string;
  identificationPhotos: File[];
  identificationPhotoUrls: string[];
  currentWeight: number;
  dietType: string;
  dietBrands: string[];
  feedingFrequency: number;
  currentMedications: string;
  supplements: string[];
}

const INITIAL_FORM_DATA: PetFormData = {
  name: '',
  category: '',
  breed: '',
  isMixedBreed: false,
  mixedBreedDetails: '',
  dateOfBirth: '',
  ageInMonths: 0,
  ageAccuracy: 'approximate',
  gender: '',
  neuteringStatus: 'unknown',
  pregnancyCount: 0,
  isVaccinated: null,
  vaccinations: [],
  photos: [],
  photoUrls: [],
  profilePhotoIndex: 0,
  medicalHistory: '',
  selectedAilments: [],
  selectedTemperament: [],
  identificationMarks: '',
  identificationPhotos: [],
  identificationPhotoUrls: [],
  currentWeight: 0,
  dietType: 'dry',
  dietBrands: [],
  feedingFrequency: 2,
  currentMedications: '',
  supplements: [],
};

export default function AddPetPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
      </div>
    }>
      <AddPetContent />
    </Suspense>
  );
}

function AddPetContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, firebaseUser, isLoading } = useAuth();
  const [step, setStep] = useState<WizardStep>('basic');
  const [formData, setFormData] = useState<PetFormData>(INITIAL_FORM_DATA);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [breeds, setBreeds] = useState<BreedInfo[]>([]);
  const [breedSearch, setBreedSearch] = useState('');
  const [availableVaccinations, setAvailableVaccinations] = useState<string[]>([]);
  const [chatSessionId] = useState(() => `chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
  
  // AI-generated lists
  const [aiAilments, setAiAilments] = useState<Array<{ name: string; description: string; riskLevel: string }>>([]);
  const [aiTemperaments, setAiTemperaments] = useState<Array<{ trait: string; description: string }>>([]);
  const [aiDietRecommendation, setAiDietRecommendation] = useState<{
    portionSize: string;
    recommendedFoods: string[];
    supplements: string[];
  } | null>(null);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  
  // Medical history chat
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [isChatComplete, setIsChatComplete] = useState(false);
  const [chatQuestionCount, setChatQuestionCount] = useState(0);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Pre-fill pet name from user registration or URL params
  useEffect(() => {
    const petNameFromUrl = searchParams.get('name') || searchParams.get('petName');
    if (petNameFromUrl && !formData.name) {
      setFormData(prev => ({ ...prev, name: petNameFromUrl }));
    } else if (user?.petName && !formData.name) {
      // Pre-fill from user registration data
      setFormData(prev => ({ ...prev, name: user.petName || '' }));
    }
  }, [searchParams, formData.name, user?.petName]);

  useEffect(() => {
    if (!isLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [isLoading, firebaseUser, router]);

  useEffect(() => {
    if (formData.category) {
      const categoryBreeds = getBreedsForCategory(formData.category);
      setBreeds(categoryBreeds);
      setAvailableVaccinations(getVaccinationsForCategory(formData.category));
    }
  }, [formData.category]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const updateFormData = useCallback((updates: Partial<PetFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'photos' | 'identificationPhotos') => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newUrls = files.map(file => URL.createObjectURL(file));
    
    if (type === 'photos') {
      updateFormData({
        photos: [...formData.photos, ...files],
        photoUrls: [...formData.photoUrls, ...newUrls],
      });
    } else {
      updateFormData({
        identificationPhotos: [...formData.identificationPhotos, ...files],
        identificationPhotoUrls: [...formData.identificationPhotoUrls, ...newUrls],
      });
    }
  };

  const removePhoto = (index: number, type: 'photos' | 'identificationPhotos') => {
    if (type === 'photos') {
      const newPhotos = [...formData.photos];
      const newUrls = [...formData.photoUrls];
      const urlToRevoke = newUrls[index];
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
      newPhotos.splice(index, 1);
      newUrls.splice(index, 1);
      updateFormData({
        photos: newPhotos,
        photoUrls: newUrls,
        profilePhotoIndex: formData.profilePhotoIndex >= index ? Math.max(0, formData.profilePhotoIndex - 1) : formData.profilePhotoIndex,
      });
    } else {
      const newPhotos = [...formData.identificationPhotos];
      const newUrls = [...formData.identificationPhotoUrls];
      const urlToRevoke = newUrls[index];
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
      newPhotos.splice(index, 1);
      newUrls.splice(index, 1);
      updateFormData({
        identificationPhotos: newPhotos,
        identificationPhotoUrls: newUrls,
      });
    }
  };

  const fetchAilments = async () => {
    if (!formData.category || !formData.breed) return;
    
    setIsLoadingAI(true);
    try {
      const response = await fetch('/api/ai/pet-onboarding/ailments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: formData.category,
          breed: formData.breed,
          ageMonths: formData.ageInMonths,
          gender: formData.gender,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAiAilments(data.ailments || []);
      }
    } catch (err) {
      console.error('Failed to fetch ailments:', err);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const fetchTemperaments = async () => {
    if (!formData.category || !formData.breed) return;
    
    setIsLoadingAI(true);
    try {
      const response = await fetch('/api/ai/pet-onboarding/temperaments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: formData.category,
          breed: formData.breed,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAiTemperaments(data.temperaments || []);
      }
    } catch (err) {
      console.error('Failed to fetch temperaments:', err);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const fetchDietRecommendations = async () => {
    setIsLoadingAI(true);
    try {
      const response = await fetch('/api/ai/pet-onboarding/diet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: formData.category,
          breed: formData.breed,
          ageMonths: formData.ageInMonths,
          weight: formData.currentWeight,
          ailments: formData.selectedAilments,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAiDietRecommendation(data);
      }
    } catch (err) {
      console.error('Failed to fetch diet recommendations:', err);
    } finally {
      setIsLoadingAI(false);
    }
  };

  const startMedicalChat = async () => {
    setIsChatting(true);
    try {
      const response = await fetch('/api/ai/pet-onboarding/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          sessionId: chatSessionId,
          petName: formData.name,
          language: 'en',
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setChatMessages([{ role: 'ai', content: data.message }]);
      } else {
        // Fallback greeting
        setChatMessages([{ 
          role: 'ai', 
          content: `Hello! I'd like to learn more about ${formData.name || 'your pet'}. Can you tell me about any past illnesses, surgeries, or health concerns?` 
        }]);
      }
    } catch (err) {
      console.error('Failed to start chat:', err);
      setChatMessages([{ 
        role: 'ai', 
        content: `Hello! I'd like to learn more about ${formData.name || 'your pet'}. Can you tell me about any past illnesses, surgeries, or health concerns?` 
      }]);
    }
    setIsChatting(false);
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim() || isChatting) return;
    
    const userMessage = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsChatting(true);
    
    try {
      const response = await fetch('/api/ai/pet-onboarding/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'continue',
          sessionId: chatSessionId,
          message: userMessage,
          petName: formData.name,
          language: 'en',
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setChatMessages(prev => [...prev, { role: 'ai', content: data.message }]);
        if (data.medicalHistory) {
          updateFormData({ medicalHistory: data.medicalHistory });
        }
        // Track question count and check if chat is complete (7 questions)
        const newCount = (data.messageCount || chatQuestionCount + 1);
        setChatQuestionCount(newCount);
        if (newCount >= 7 || data.message?.includes('Thank you for sharing all this')) {
          setIsChatComplete(true);
        }
      } else {
        throw new Error('Chat API failed');
      }
    } catch (err) {
      console.error('Chat error:', err);
      // Fallback response
      setChatMessages(prev => [...prev, { 
        role: 'ai', 
        content: 'Thank you for sharing. Is there anything else about their health history I should know?' 
      }]);
      updateFormData({
        medicalHistory: (formData.medicalHistory + '\n' + userMessage).trim(),
      });
      setChatQuestionCount(prev => prev + 1);
      if (chatQuestionCount >= 6) {
        setIsChatComplete(true);
      }
    }
    
    setIsChatting(false);
  };

  const nextStep = () => {
    const steps: WizardStep[] = [
      'basic', 'breed', 'age', 'gender', 'vaccination', 'photos',
      'ai-medical-history', 'ai-ailments', 'ai-temperament', 'identification', 'diet', 'complete'
    ];
    const currentIndex = steps.indexOf(step);
    if (currentIndex < steps.length - 1) {
      const nextStepValue = steps[currentIndex + 1] as WizardStep;
      if (nextStepValue) {
        setStep(nextStepValue);
        
        if (nextStepValue === 'ai-medical-history') {
          startMedicalChat();
        } else if (nextStepValue === 'ai-ailments') {
          fetchAilments();
        } else if (nextStepValue === 'ai-temperament') {
          fetchTemperaments();
        } else if (nextStepValue === 'diet') {
          fetchDietRecommendations();
        }
      }
    }
  };

  const prevStep = () => {
    const steps: WizardStep[] = [
      'basic', 'breed', 'age', 'gender', 'vaccination', 'photos',
      'ai-medical-history', 'ai-ailments', 'ai-temperament', 'identification', 'diet', 'complete'
    ];
    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      const prevStepValue = steps[currentIndex - 1] as WizardStep;
      if (prevStepValue) {
        setStep(prevStepValue);
      }
    }
  };

  const skipToComplete = () => {
    setStep('complete');
  };

  // Helper to remove undefined values from object
  const removeUndefined = <T extends Record<string, unknown>>(obj: T): T => {
    const result = {} as T;
    for (const key in obj) {
      const value = obj[key];
      if (value !== undefined) {
        if (Array.isArray(value)) {
          result[key] = value.map(item => 
            typeof item === 'object' && item !== null ? removeUndefined(item as Record<string, unknown>) : item
          ) as T[Extract<keyof T, string>];
        } else if (typeof value === 'object' && value !== null) {
          result[key] = removeUndefined(value as Record<string, unknown>) as T[Extract<keyof T, string>];
        } else {
          result[key] = value;
        }
      }
    }
    return result;
  };

  const handleSubmit = async () => {
    if (!user || !firebaseUser) return;
    
    setIsSubmitting(true);
    setError('');
    
    try {
      // Build pet data, ensuring no undefined values
      const vaccinations = formData.vaccinations
        .filter(v => v.vaccineName) // Only include valid vaccinations
        .map((v, idx) => {
          const vax: Record<string, unknown> = {
            id: `vax-${idx}`,
            vaccineName: v.vaccineName,
            vaccineType: v.vaccineType || v.vaccineName,
            administeredAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
          };
          if (v.nextDueDate) {
            vax.nextDueDate = { seconds: Math.floor(new Date(v.nextDueDate).getTime() / 1000), nanoseconds: 0 };
          }
          return vax;
        });

      const petData: Record<string, unknown> = {
        name: formData.name,
        category: formData.category,
        breed: formData.breed || 'unknown',
        isMixedBreed: formData.isMixedBreed,
        ageInMonths: formData.ageInMonths || 12,
        ageAccuracy: formData.ageAccuracy,
        gender: formData.gender || 'male',
        neuteringStatus: formData.neuteringStatus,
        isVaccinated: formData.isVaccinated ?? false,
        vaccinations,
        photos: [],
        ailments: formData.selectedAilments || [],
        temperament: formData.selectedTemperament || [],
        identificationPhotos: [],
        weightHistory: [],
        currentMedications: [],
        diet: {
          foodType: formData.dietType || 'mixed',
          brands: formData.dietBrands || [],
          feedingFrequency: formData.feedingFrequency || 2,
          supplements: formData.supplements || [],
        },
        isProfileComplete: step === 'complete',
      };

      // Add optional fields only if they have values
      if (formData.mixedBreedDetails) {
        petData.mixedBreedDetails = formData.mixedBreedDetails;
      }
      if (formData.gender === 'female' && formData.pregnancyCount > 0) {
        petData.pregnancyCount = formData.pregnancyCount;
      }
      if (formData.medicalHistory && formData.medicalHistory.trim()) {
        petData.medicalHistory = formData.medicalHistory.trim();
      }
      if (formData.identificationMarks) {
        petData.identificationMarks = formData.identificationMarks;
      }
      if (formData.currentWeight && formData.currentWeight > 0) {
        petData.currentWeight = formData.currentWeight;
        petData.weightHistory = [{
          weight: formData.currentWeight,
          recordedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
        }];
      }
      if (formData.currentMedications && formData.currentMedications.trim()) {
        petData.currentMedications = [{
          id: 'med-1',
          name: formData.currentMedications.trim(),
          dosage: '',
          frequency: '',
          startDate: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
          reminderEnabled: false,
        }];
      }
      if (formData.dateOfBirth) {
        petData.dateOfBirth = { seconds: Math.floor(new Date(formData.dateOfBirth).getTime() / 1000), nanoseconds: 0 };
      }

      // Clean the data to remove any remaining undefined values
      const cleanedPetData = removeUndefined(petData);
      
      await petService.createPet(firebaseUser.uid, cleanedPetData as Partial<Pet>);
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to create pet:', err);
      setError('Failed to save pet profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getProgress = () => {
    const steps: WizardStep[] = [
      'basic', 'breed', 'age', 'gender', 'vaccination', 'photos',
      'ai-medical-history', 'ai-ailments', 'ai-temperament', 'identification', 'diet', 'complete'
    ];
    return ((steps.indexOf(step) + 1) / steps.length) * 100;
  };

  const canProceed = () => {
    switch (step) {
      case 'basic':
        return formData.name.trim() && formData.category;
      case 'breed':
        return formData.breed || formData.isMixedBreed;
      case 'age':
        return formData.ageInMonths > 0 || formData.dateOfBirth;
      case 'gender':
        return formData.gender;
      case 'vaccination':
        return formData.isVaccinated !== null;
      case 'ai-medical-history':
        // Allow proceeding if chat is complete or user has answered at least 2 questions
        return isChatComplete || chatQuestionCount >= 2;
      case 'ai-ailments':
        return !isLoadingAI;
      case 'ai-temperament':
        return !isLoadingAI;
      default:
        return true;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => step === 'basic' ? router.back() : prevStep()}
              className="p-2 hover:bg-gray-100 rounded-full"
            >
              ←
            </button>
            <div className="flex-1">
              <h1 className="font-bold text-gray-900">Add New Pet</h1>
              <div className="mt-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${getProgress()}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Step: Basic Info */}
        {step === 'basic' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <div className="text-6xl mb-4">🐾</div>
              <h2 className="text-2xl font-bold text-gray-900">Let's get started!</h2>
              <p className="text-gray-600 mt-2">What's your pet's name and type?</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Pet's Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => updateFormData({ name: e.target.value })}
                placeholder="Enter your pet's name"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Pet Category *
              </label>
              <div className="grid grid-cols-4 gap-3">
                {PET_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateFormData({ category: cat.id, breed: '', isMixedBreed: false })}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      formData.category === cat.id
                        ? 'border-primary bg-primary/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="text-3xl mb-1">{cat.icon}</div>
                    <div className="text-xs font-medium text-gray-700">{cat.label}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step: Breed Selection */}
        {step === 'breed' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">What breed is {formData.name}?</h2>
              <p className="text-gray-600 mt-2">Select from the list or indicate mixed breed</p>
            </div>

            <div className="flex items-center gap-2 mb-4">
              <input
                type="checkbox"
                id="mixedBreed"
                checked={formData.isMixedBreed}
                onChange={(e) => updateFormData({ 
                  isMixedBreed: e.target.checked,
                  breed: e.target.checked ? 'mixed_breed' : '' 
                })}
                className="w-5 h-5 text-primary rounded"
              />
              <label htmlFor="mixedBreed" className="text-gray-700">
                Mixed Breed / Not sure
              </label>
            </div>

            {formData.isMixedBreed && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Describe the mix (optional)
                </label>
                <input
                  type="text"
                  value={formData.mixedBreedDetails}
                  onChange={(e) => updateFormData({ mixedBreedDetails: e.target.value })}
                  placeholder="e.g., Labrador + Indian Pariah"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>
            )}

            {!formData.isMixedBreed && (
              <>
                <div>
                  <input
                    type="text"
                    value={breedSearch}
                    onChange={(e) => setBreedSearch(e.target.value)}
                    placeholder="Search breeds..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 max-h-80 overflow-y-auto">
                  {breeds
                    .filter(b => 
                      b.name.toLowerCase().includes(breedSearch.toLowerCase()) ||
                      b.nameInTamil?.includes(breedSearch)
                    )
                    .map((breed) => (
                      <button
                        key={breed.id}
                        type="button"
                        onClick={() => updateFormData({ breed: breed.id })}
                        className={`p-3 rounded-xl border-2 text-left transition-all ${
                          formData.breed === breed.id
                            ? 'border-primary bg-primary/5'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="font-medium text-gray-900 text-sm">{breed.name}</div>
                        {breed.nameInTamil && (
                          <div className="text-xs text-gray-500">{breed.nameInTamil}</div>
                        )}
                        {breed.isPopularInIndia && (
                          <span className="text-xs text-primary">Popular in India</span>
                        )}
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Step: Age */}
        {step === 'age' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">How old is {formData.name}?</h2>
              <p className="text-gray-600 mt-2">Enter DOB if known, or approximate age</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-2 mb-3">
                  <input
                    type="radio"
                    name="ageAccuracy"
                    checked={formData.ageAccuracy === 'exact'}
                    onChange={() => updateFormData({ ageAccuracy: 'exact' })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-gray-700">I know the exact date of birth</span>
                </label>
                {formData.ageAccuracy === 'exact' && (
                  <input
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => {
                      const dob = new Date(e.target.value);
                      const today = new Date();
                      const months = (today.getFullYear() - dob.getFullYear()) * 12 + 
                        (today.getMonth() - dob.getMonth());
                      updateFormData({ 
                        dateOfBirth: e.target.value,
                        ageInMonths: Math.max(1, months)
                      });
                    }}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                )}
              </div>

              <div>
                <label className="flex items-center gap-2 mb-3">
                  <input
                    type="radio"
                    name="ageAccuracy"
                    checked={formData.ageAccuracy === 'approximate'}
                    onChange={() => updateFormData({ ageAccuracy: 'approximate', dateOfBirth: '' })}
                    className="w-4 h-4 text-primary"
                  />
                  <span className="text-gray-700">I know the approximate age</span>
                </label>
                {formData.ageAccuracy === 'approximate' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Years</label>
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
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-1">Months</label>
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
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step: Gender */}
        {step === 'gender' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">What's {formData.name}'s gender?</h2>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => updateFormData({ gender: 'male' })}
                className={`p-6 rounded-xl border-2 transition-all ${
                  formData.gender === 'male'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-4xl mb-2">♂️</div>
                <div className="font-medium text-gray-900">Male</div>
              </button>
              <button
                type="button"
                onClick={() => updateFormData({ gender: 'female' })}
                className={`p-6 rounded-xl border-2 transition-all ${
                  formData.gender === 'female'
                    ? 'border-pink-500 bg-pink-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-4xl mb-2">♀️</div>
                <div className="font-medium text-gray-900">Female</div>
              </button>
            </div>

            {formData.gender && (
              <div className="mt-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Neutering/Spaying Status
                </label>
                <div className="space-y-2">
                  {(['neutered', 'not_neutered', 'unknown'] as NeuteringStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => updateFormData({ neuteringStatus: status })}
                      className={`w-full p-3 rounded-xl border-2 text-left transition-all ${
                        formData.neuteringStatus === status
                          ? 'border-primary bg-primary/5'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {status === 'neutered' ? (formData.gender === 'male' ? 'Neutered' : 'Spayed') :
                       status === 'not_neutered' ? 'Not neutered/spayed' : "I don't know"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {formData.gender === 'female' && formData.neuteringStatus !== 'neutered' && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Number of pregnancies (if any)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.pregnancyCount}
                  onChange={(e) => updateFormData({ pregnancyCount: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>
            )}
          </div>
        )}

        {/* Step: Vaccination */}
        {step === 'vaccination' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Is {formData.name} vaccinated?</h2>
              <p className="text-gray-600 mt-2">This helps us track their health schedule</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => updateFormData({ isVaccinated: true })}
                className={`p-6 rounded-xl border-2 transition-all ${
                  formData.isVaccinated === true
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-4xl mb-2">💉</div>
                <div className="font-medium text-gray-900">Yes</div>
              </button>
              <button
                type="button"
                onClick={() => updateFormData({ isVaccinated: false, vaccinations: [] })}
                className={`p-6 rounded-xl border-2 transition-all ${
                  formData.isVaccinated === false
                    ? 'border-orange-500 bg-orange-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-4xl mb-2">❌</div>
                <div className="font-medium text-gray-900">No / Not sure</div>
              </button>
            </div>

            {formData.isVaccinated === true && (
              <div className="mt-6 space-y-4">
                <h3 className="font-medium text-gray-900">Select vaccinations received:</h3>
                {availableVaccinations.map((vax) => {
                  const isSelected = formData.vaccinations.some(v => v.vaccineName === vax);
                  return (
                    <div key={vax} className="border border-gray-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2">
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
                            className="w-5 h-5 text-primary rounded"
                          />
                          <span className="text-gray-700">{vax}</span>
                        </label>
                      </div>
                      {isSelected && (
                        <div className="mt-3">
                          <label className="block text-sm text-gray-600 mb-1">Next due date</label>
                          <input
                            type="date"
                            value={formData.vaccinations.find(v => v.vaccineName === vax)?.nextDueDate || ''}
                            onChange={(e) => {
                              updateFormData({
                                vaccinations: formData.vaccinations.map(v => 
                                  v.vaccineName === vax ? { ...v, nextDueDate: e.target.value } : v
                                )
                              });
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {formData.isVaccinated === false && (
              <div className="mt-6 p-4 bg-orange-50 border border-orange-200 rounded-xl">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">⚠️</span>
                  <div>
                    <h4 className="font-medium text-orange-800">Vaccination is important!</h4>
                    <p className="text-sm text-orange-700 mt-1">
                      Vaccinations protect your pet from serious diseases. We recommend booking 
                      a consultation to discuss vaccination options.
                    </p>
                    <button className="mt-3 text-sm font-medium text-primary hover:underline">
                      Book vaccination appointment →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step: Photos */}
        {step === 'photos' && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Add photos of {formData.name}</h2>
              <p className="text-gray-600 mt-2">Upload cute photos for their profile! (Optional)</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {formData.photoUrls.map((url, index) => (
                <div key={index} className="relative aspect-square">
                  <Image
                    src={url}
                    alt={`Pet photo ${index + 1}`}
                    fill
                    className="object-cover rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(index, 'photos')}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-sm"
                  >
                    ×
                  </button>
                  {index === formData.profilePhotoIndex && (
                    <div className="absolute bottom-2 left-2 bg-primary text-white text-xs px-2 py-1 rounded-full">
                      Profile
                    </div>
                  )}
                  {index !== formData.profilePhotoIndex && (
                    <button
                      type="button"
                      onClick={() => updateFormData({ profilePhotoIndex: index })}
                      className="absolute bottom-2 left-2 bg-white/80 text-gray-700 text-xs px-2 py-1 rounded-full"
                    >
                      Set as profile
                    </button>
                  )}
                </div>
              ))}
              
              {formData.photoUrls.length < 6 && (
                <label className="aspect-square border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                  <span className="text-3xl mb-1">📷</span>
                  <span className="text-xs text-gray-500">Add Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handlePhotoUpload(e, 'photos')}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        )}

        {/* Step: AI Medical History Chat */}
        {step === 'ai-medical-history' && (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Tell us about {formData.name}'s health</h2>
              <p className="text-gray-600 text-sm">Chat with our AI to record medical history</p>
              {chatQuestionCount > 0 && (
                <p className="text-xs text-primary mt-1">
                  {isChatComplete ? '✓ Chat complete! Click Next to continue' : `Question ${chatQuestionCount}/7`}
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl border border-gray-200 h-80 overflow-y-auto p-4 space-y-3">
              {chatMessages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-3 rounded-2xl ${
                      msg.role === 'user'
                        ? 'bg-primary text-white rounded-br-none'
                        : 'bg-gray-100 text-gray-800 rounded-bl-none'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 p-3 rounded-2xl rounded-bl-none">
                    <span className="animate-pulse">Typing...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendChatMessage()}
                placeholder={isChatComplete ? "Chat complete - click Next" : "Type your message..."}
                disabled={isChatComplete}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary disabled:bg-gray-100"
              />
              <button
                type="button"
                onClick={sendChatMessage}
                disabled={isChatting || !chatInput.trim() || isChatComplete}
                className="px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
              >
                Send
              </button>
            </div>
            
            {chatQuestionCount >= 2 && !isChatComplete && (
              <p className="text-center text-sm text-gray-500">
                You can continue chatting or click Next to proceed
              </p>
            )}
          </div>
        )}

        {/* Step: AI Ailments Checklist */}
        {step === 'ai-ailments' && (
          <div className="space-y-6">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Health Conditions</h2>
              <p className="text-gray-600 text-sm">
                Select any conditions {formData.name} has or has had
              </p>
            </div>

            {isLoadingAI ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="text-gray-500 mt-2">Generating personalized checklist...</p>
              </div>
            ) : (
              <div className="space-y-3">
                {aiAilments.map((ailment) => (
                  <button
                    key={ailment.name}
                    type="button"
                    onClick={() => {
                      const isSelected = formData.selectedAilments.includes(ailment.name);
                      updateFormData({
                        selectedAilments: isSelected
                          ? formData.selectedAilments.filter(a => a !== ailment.name)
                          : [...formData.selectedAilments, ailment.name]
                      });
                    }}
                    className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                      formData.selectedAilments.includes(ailment.name)
                        ? 'border-primary bg-primary/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-medium text-gray-900">{ailment.name}</div>
                        <div className="text-sm text-gray-600 mt-1">{ailment.description}</div>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        ailment.riskLevel === 'high' ? 'bg-red-100 text-red-700' :
                        ailment.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-green-100 text-green-700'
                      }`}>
                        {ailment.riskLevel}
                      </span>
                    </div>
                  </button>
                ))}
                
                {aiAilments.length === 0 && (
                  <p className="text-center text-gray-500 py-4">
                    No specific conditions to show. Click Next to continue.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step: AI Temperament Checklist */}
        {step === 'ai-temperament' && (
          <div className="space-y-6">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">{formData.name}'s Personality</h2>
              <p className="text-gray-600 text-sm">
                Select traits that describe your pet
              </p>
            </div>

            {isLoadingAI ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="text-gray-500 mt-2">Loading temperament traits...</p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {aiTemperaments.map((temp) => (
                  <button
                    key={temp.trait}
                    type="button"
                    onClick={() => {
                      const isSelected = formData.selectedTemperament.includes(temp.trait);
                      updateFormData({
                        selectedTemperament: isSelected
                          ? formData.selectedTemperament.filter(t => t !== temp.trait)
                          : [...formData.selectedTemperament, temp.trait]
                      });
                    }}
                    className={`px-4 py-2 rounded-full border-2 transition-all ${
                      formData.selectedTemperament.includes(temp.trait)
                        ? 'border-primary bg-primary text-white'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {temp.trait}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step: Identification */}
        {step === 'identification' && (
          <div className="space-y-6">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Identification Marks</h2>
              <p className="text-gray-600 text-sm">
                This helps identify {formData.name} if ever lost
              </p>
            </div>

            <div className="bg-blue-50 p-4 rounded-xl mb-4">
              <p className="text-sm text-blue-800">
                💡 Unique markings, scars, or features help identify your pet if they ever get lost. 
                Photos of these marks are invaluable for community alerts.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Describe any unique marks or features
              </label>
              <textarea
                value={formData.identificationMarks}
                onChange={(e) => updateFormData({ identificationMarks: e.target.value })}
                placeholder="e.g., White patch on chest, scar on left ear, spot on nose..."
                rows={3}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Photos of identification marks (optional)
              </label>
              <div className="grid grid-cols-3 gap-3">
                {formData.identificationPhotoUrls.map((url, index) => (
                  <div key={index} className="relative aspect-square">
                    <Image
                      src={url}
                      alt={`ID mark ${index + 1}`}
                      fill
                      className="object-cover rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(index, 'identificationPhotos')}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-sm"
                    >
                      ×
                    </button>
                  </div>
                ))}
                
                {formData.identificationPhotoUrls.length < 4 && (
                  <label className="aspect-square border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                    <span className="text-2xl mb-1">📷</span>
                    <span className="text-xs text-gray-500">Add Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePhotoUpload(e, 'identificationPhotos')}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step: Diet */}
        {step === 'diet' && (
          <div className="space-y-6">
            <div className="text-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Diet & Weight</h2>
              <p className="text-gray-600 text-sm">
                Help us understand {formData.name}'s nutrition
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Current Weight (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={formData.currentWeight || ''}
                onChange={(e) => updateFormData({ currentWeight: parseFloat(e.target.value) || 0 })}
                placeholder="Enter weight in kg"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Food Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['dry', 'wet', 'raw', 'homemade', 'mixed'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => updateFormData({ dietType: type })}
                    className={`p-3 rounded-xl border-2 text-sm capitalize ${
                      formData.dietType === type
                        ? 'border-primary bg-primary/5'
                        : 'border-gray-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Brand(s) used (comma separated)
              </label>
              <input
                type="text"
                value={formData.dietBrands.join(', ')}
                onChange={(e) => updateFormData({ 
                  dietBrands: e.target.value.split(',').map(b => b.trim()).filter(Boolean) 
                })}
                placeholder="e.g., Pedigree, Royal Canin"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Feeding Frequency (meals per day)
              </label>
              <input
                type="number"
                min="1"
                max="6"
                value={formData.feedingFrequency}
                onChange={(e) => updateFormData({ feedingFrequency: parseInt(e.target.value) || 2 })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Current Medications (if any)
              </label>
              <textarea
                value={formData.currentMedications}
                onChange={(e) => updateFormData({ currentMedications: e.target.value })}
                placeholder="List any medications your pet is currently taking"
                rows={2}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            {aiDietRecommendation && (
              <div className="bg-green-50 p-4 rounded-xl">
                <h4 className="font-medium text-green-800 mb-2">🤖 AI Recommendations</h4>
                <div className="text-sm text-green-700 space-y-2">
                  <p><strong>Portion Size:</strong> {aiDietRecommendation.portionSize}</p>
                  {aiDietRecommendation.recommendedFoods.length > 0 && (
                    <p><strong>Recommended Foods:</strong> {aiDietRecommendation.recommendedFoods.join(', ')}</p>
                  )}
                  {aiDietRecommendation.supplements.length > 0 && (
                    <p><strong>Suggested Supplements:</strong> {aiDietRecommendation.supplements.join(', ')}</p>
                  )}
                </div>
                <button className="mt-3 text-sm font-medium text-primary hover:underline">
                  Shop recommended products →
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step: Complete */}
        {step === 'complete' && (
          <div className="text-center py-8">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Almost Done!</h2>
            <p className="text-gray-600 mb-8">
              {formData.name}'s profile is ready to be saved.
            </p>

            <div className="bg-white rounded-xl p-6 text-left border border-gray-200 mb-6">
              <h3 className="font-medium text-gray-900 mb-4">Profile Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Name</span>
                  <span className="font-medium">{formData.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Category</span>
                  <span className="font-medium capitalize">{formData.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Breed</span>
                  <span className="font-medium">
                    {formData.isMixedBreed ? `Mixed (${formData.mixedBreedDetails || 'Unknown'})` : 
                     breeds.find(b => b.id === formData.breed)?.name || formData.breed}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Age</span>
                  <span className="font-medium">
                    {Math.floor(formData.ageInMonths / 12)} years {formData.ageInMonths % 12} months
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Gender</span>
                  <span className="font-medium capitalize">{formData.gender}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Vaccinated</span>
                  <span className="font-medium">{formData.isVaccinated ? 'Yes' : 'No'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Photos</span>
                  <span className="font-medium">{formData.photos.length} uploaded</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 safe-area-inset">
          <div className="max-w-2xl mx-auto flex gap-3">
            {step !== 'basic' && step !== 'complete' && (
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50"
              >
                Back
              </button>
            )}
            
            {step === 'complete' ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex-1 px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Save Pet Profile'}
              </button>
            ) : (
              <button
                type="button"
                onClick={nextStep}
                disabled={!canProceed()}
                className="flex-1 px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
              >
                {step === 'photos' ? 'Continue to AI Setup' : 'Next'}
              </button>
            )}
          </div>

          {['ai-medical-history', 'ai-ailments', 'ai-temperament', 'identification', 'diet'].includes(step) && (
            <div className="max-w-2xl mx-auto mt-2 text-center">
              <button
                type="button"
                onClick={skipToComplete}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Skip remaining steps & save basic profile
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
