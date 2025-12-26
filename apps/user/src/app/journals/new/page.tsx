'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, storage, collection, doc, setDoc, getDoc, updateDoc, Timestamp as FirestoreTimestamp, ref, uploadBytes, getDownloadURL } from '@pet-clinic/firebase';
import type { Pet, PetJournal, MediaFile } from '@pet-clinic/types';

type Mood = 'happy' | 'normal' | 'sad' | 'sick' | 'playful';
type ActivityLevel = 'low' | 'normal' | 'high';

const moodOptions: { value: Mood; emoji: string; label: string }[] = [
  { value: 'happy', emoji: '😊', label: 'Happy' },
  { value: 'playful', emoji: '🎾', label: 'Playful' },
  { value: 'normal', emoji: '😐', label: 'Normal' },
  { value: 'sad', emoji: '😢', label: 'Sad' },
  { value: 'sick', emoji: '🤒', label: 'Sick' },
];

const activityOptions: { value: ActivityLevel; label: string; icon: string }[] = [
  { value: 'low', label: 'Low Activity', icon: '🐌' },
  { value: 'normal', label: 'Normal', icon: '🚶' },
  { value: 'high', label: 'Very Active', icon: '🏃' },
];

function NewJournalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const petId = searchParams.get('petId');
  const { user, isLoading: authLoading } = useAuth();
  
  const [pet, setPet] = useState<Pet | null>(null);
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<Mood>('normal');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('normal');
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [riskAssessment, setRiskAssessment] = useState<any>(null);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    const fetchPet = async () => {
      if (!petId || !user?.id) return;
      
      try {
        const petDoc = await getDoc(doc(db, 'pets', petId));
        if (petDoc.exists()) {
          const petData = { id: petDoc.id, ...petDoc.data() } as Pet;
          if (petData.ownerId === user.id) {
            setPet(petData);
          } else {
            router.push('/journals');
          }
        }
      } catch (error) {
        console.error('Error fetching pet:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user?.id && petId) {
      fetchPet();
    } else if (!petId) {
      router.push('/journals');
    }
  }, [petId, user?.id, router]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + photos.length > 5) {
      alert('Maximum 5 photos allowed');
      return;
    }
    
    setPhotos(prev => [...prev, ...files]);
    
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreviewUrls(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls(prev => prev.filter((_, i) => i !== index));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setAudioBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const analyzeWithAI = async () => {
    if (!content.trim() && !audioBlob) {
      alert('Please add some content before analyzing');
      return;
    }

    setAiProcessing(true);
    try {
      const response = await fetch('/api/journals/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          petData: {
            name: pet?.name,
            category: pet?.category,
            breed: pet?.breed,
            age: pet?.ageInMonths,
            ailments: pet?.ailments,
            medications: pet?.currentMedications,
          },
          mood,
          activityLevel,
          language,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setAiResponse(data.aiResponse);
        setRiskAssessment(data.riskAssessment);
      }
    } catch (error) {
      console.error('Error analyzing with AI:', error);
    } finally {
      setAiProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !pet?.id || !content.trim()) return;

    setSubmitting(true);
    try {
      // Upload photos
      const uploadedPhotos: MediaFile[] = [];
      for (const photo of photos) {
        const photoRef = ref(storage, `journals/${user.id}/${Date.now()}_${photo.name}`);
        await uploadBytes(photoRef, photo);
        const url = await getDownloadURL(photoRef);
        uploadedPhotos.push({
          id: `photo_${Date.now()}`,
          url,
          type: 'image',
          mimeType: photo.type,
          size: photo.size,
          uploadedAt: FirestoreTimestamp.now(),
        });
      }

      // Upload audio if exists
      let contentAudio: MediaFile | undefined;
      if (audioBlob) {
        const audioRef = ref(storage, `journals/${user.id}/${Date.now()}_audio.wav`);
        await uploadBytes(audioRef, audioBlob);
        const audioUrl = await getDownloadURL(audioRef);
        contentAudio = {
          id: `audio_${Date.now()}`,
          url: audioUrl,
          type: 'document',
          mimeType: 'audio/wav',
          size: audioBlob.size,
          uploadedAt: FirestoreTimestamp.now(),
        };
      }

      // Create journal entry
      const journalRef = doc(collection(db, 'journals'));
      const journalData: Omit<PetJournal, 'id'> = {
        petId: pet.id,
        ownerId: user.id,
        content,
        contentAudio,
        photos: uploadedPhotos,
        videos: [],
        aiResponse: aiResponse || undefined,
        riskAssessment: riskAssessment || undefined,
        mood,
        activityLevel,
        createdAt: FirestoreTimestamp.now(),
        updatedAt: FirestoreTimestamp.now(),
      };

      await setDoc(journalRef, journalData);

      // Update pet's risk level if AI assessment suggests change
      if (riskAssessment?.level) {
        const colorMap: Record<string, 'green' | 'yellow' | 'orange' | 'red'> = {
          low: 'green',
          mild: 'yellow',
          moderate: 'orange',
          high: 'red',
          critical: 'red',
        };
        
        await updateDoc(doc(db, 'pets', pet.id), {
          riskLevel: riskAssessment.level,
          riskColorRing: colorMap[riskAssessment.level] || 'green',
          updatedAt: FirestoreTimestamp.now(),
        });
      }

      router.push('/journals');
    } catch (error) {
      console.error('Error creating journal:', error);
      alert('Failed to save journal entry');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user || !pet) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/journals" className="text-gray-600 hover:text-gray-800">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-xl font-bold text-gray-800">New Journal Entry</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">for</span>
              <span className="font-medium text-blue-600">{pet.name}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Language Toggle */}
          <div className="bg-white rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Language</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-4 py-2 rounded-lg ${language === 'en' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-4 py-2 rounded-lg ${language === 'ta' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                தமிழ் (Tamil)
              </button>
            </div>
          </div>

          {/* Mood Selection */}
          <div className="bg-white rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {language === 'en' ? `How is ${pet.name} feeling today?` : `இன்று ${pet.name} எப்படி உணர்கிறார்?`}
            </label>
            <div className="flex flex-wrap gap-2">
              {moodOptions.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMood(option.value)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full transition ${
                    mood === option.value 
                      ? 'bg-blue-100 border-2 border-blue-500 text-blue-700' 
                      : 'bg-gray-100 border-2 border-transparent hover:bg-gray-200'
                  }`}
                >
                  <span className="text-xl">{option.emoji}</span>
                  <span className="text-sm font-medium">{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Activity Level */}
          <div className="bg-white rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              {language === 'en' ? 'Activity Level' : 'செயல்பாட்டு நிலை'}
            </label>
            <div className="flex gap-2">
              {activityOptions.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setActivityLevel(option.value)}
                  className={`flex-1 flex flex-col items-center gap-1 p-3 rounded-lg transition ${
                    activityLevel === option.value 
                      ? 'bg-blue-100 border-2 border-blue-500' 
                      : 'bg-gray-100 border-2 border-transparent hover:bg-gray-200'
                  }`}
                >
                  <span className="text-2xl">{option.icon}</span>
                  <span className="text-xs font-medium">{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Journal Content */}
          <div className="bg-white rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {language === 'en' ? `What's happening with ${pet.name}?` : `${pet.name} உடன் என்ன நடக்கிறது?`}
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={language === 'en' 
                ? "Share updates about health, behavior, diet, or anything notable..."
                : "ஆரோக்கியம், நடத்தை, உணவு அல்லது குறிப்பிடத்தக்க எதையும் பற்றிய புதுப்பிப்புகளைப் பகிரவும்..."
              }
              className="w-full h-40 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              required
            />
            
            {/* Voice Recording */}
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={isRecording ? stopRecording : startRecording}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                  isRecording 
                    ? 'bg-red-100 text-red-700 border border-red-300' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"/>
                </svg>
                {isRecording ? 'Stop Recording' : 'Voice Input'}
              </button>
              {audioBlob && (
                <span className="text-sm text-green-600 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                  </svg>
                  Audio recorded
                </span>
              )}
            </div>
          </div>

          {/* Photo Upload */}
          <div className="bg-white rounded-xl p-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {language === 'en' ? `Share photos of ${pet.name}` : `${pet.name} இன் புகைப்படங்களைப் பகிரவும்`}
            </label>
            <p className="text-xs text-gray-500 mb-3">
              {language === 'en' 
                ? '📸 Cute photos could get featured as Pet of the Week!'
                : '📸 அழகான புகைப்படங்கள் வாரத்தின் செல்லப்பிராணியாக இடம்பெறலாம்!'
              }
            </p>
            
            <div className="flex flex-wrap gap-3">
              {photoPreviewUrls.map((url, idx) => (
                <div key={idx} className="relative">
                  <img src={url} alt="Preview" className="w-20 h-20 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
              {photos.length < 5 && (
                <label className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-blue-500">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* AI Analysis Button */}
          <div className="bg-gradient-to-r from-purple-500 to-blue-600 rounded-xl p-4 text-white">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">🤖 AI Health Analysis</h3>
                <p className="text-sm text-white/80">
                  {language === 'en' 
                    ? 'Get AI insights on your entry'
                    : 'உங்கள் உள்ளீட்டில் AI நுண்ணறிவுகளைப் பெறுங்கள்'
                  }
                </p>
              </div>
              <button
                type="button"
                onClick={analyzeWithAI}
                disabled={aiProcessing || !content.trim()}
                className="bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {aiProcessing ? 'Analyzing...' : 'Analyze'}
              </button>
            </div>
          </div>

          {/* AI Response */}
          {aiResponse && (
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
              <div className="flex items-start gap-3">
                <div className="bg-blue-100 p-2 rounded-full">
                  <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-blue-800 mb-2">AI Response</h4>
                  <p className="text-gray-700 whitespace-pre-wrap">{aiResponse}</p>
                  
                  {riskAssessment && (
                    <div className="mt-4 p-3 bg-white rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          riskAssessment.level === 'low' ? 'bg-green-100 text-green-800' :
                          riskAssessment.level === 'mild' ? 'bg-yellow-100 text-yellow-800' :
                          riskAssessment.level === 'moderate' ? 'bg-orange-100 text-orange-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          Risk: {riskAssessment.level}
                        </span>
                      </div>
                      
                      {riskAssessment.concerns?.length > 0 && (
                        <div className="mb-2">
                          <h5 className="text-sm font-medium text-gray-700">Concerns:</h5>
                          <ul className="text-sm text-gray-600 list-disc list-inside">
                            {riskAssessment.concerns.map((c: string, i: number) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {riskAssessment.recommendations?.length > 0 && (
                        <div>
                          <h5 className="text-sm font-medium text-gray-700">Recommendations:</h5>
                          <ul className="text-sm text-gray-600 list-disc list-inside">
                            {riskAssessment.recommendations.map((r: string, i: number) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {(riskAssessment.level === 'high' || riskAssessment.level === 'critical') && (
                        <div className="mt-3 p-3 bg-red-50 rounded-lg border border-red-200">
                          <p className="text-red-700 text-sm font-medium">
                            ⚠️ Based on this assessment, we recommend scheduling a consultation.
                          </p>
                          <Link
                            href={`/consultations/book?petId=${pet.id}`}
                            className="inline-block mt-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700"
                          >
                            Book Consultation
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex gap-3">
            <Link
              href="/journals"
              className="flex-1 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 text-center"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}


export default function NewJournalPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <NewJournalContent />
    </Suspense>
  );
}
