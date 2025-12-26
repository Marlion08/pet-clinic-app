'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, collection, query, where, orderBy, getDocs, Timestamp as FirestoreTimestamp } from '@pet-clinic/firebase';
import type { Pet, PetJournal } from '@pet-clinic/types';

type RiskColorRing = 'green' | 'yellow' | 'orange' | 'red';

const riskColorMap: Record<RiskColorRing, string> = {
  green: 'ring-green-500 bg-green-50',
  yellow: 'ring-yellow-500 bg-yellow-50',
  orange: 'ring-orange-500 bg-orange-50',
  red: 'ring-red-500 bg-red-50',
};

const riskLabelMap: Record<RiskColorRing, string> = {
  green: 'Healthy',
  yellow: 'Mild Concern',
  orange: 'Moderate Risk',
  red: 'Critical',
};

export default function JournalsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [journals, setJournals] = useState<PetJournal[]>([]);
  const [loading, setLoading] = useState(true);
  const [journalLoading, setJournalLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    const fetchPets = async () => {
      if (!user?.id) return;
      
      try {
        const petsRef = collection(db, 'pets');
        const q = query(petsRef, where('ownerId', '==', user.id));
        const snapshot = await getDocs(q);
        const petsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet));
        setPets(petsData);
        
        if (petsData.length > 0 && petsData[0]) {
          setSelectedPet(petsData[0]);
        }
      } catch (error) {
        console.error('Error fetching pets:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user?.id) {
      fetchPets();
    }
  }, [user?.id]);

  useEffect(() => {
    const fetchJournals = async () => {
      if (!selectedPet?.id || !user?.id) return;
      
      setJournalLoading(true);
      try {
        const journalsRef = collection(db, 'journals');
        const q = query(
          journalsRef, 
          where('petId', '==', selectedPet.id),
          where('ownerId', '==', user.id)
        );
        const snapshot = await getDocs(q);
        const journalsData = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as PetJournal))
          .sort((a, b) => {
            const aTime = a.createdAt?.seconds || 0;
            const bTime = b.createdAt?.seconds || 0;
            return bTime - aTime;
          });
        setJournals(journalsData);
      } catch (error) {
        console.error('Error fetching journals:', error);
      } finally {
        setJournalLoading(false);
      }
    };

    fetchJournals();
  }, [selectedPet?.id, user?.id]);

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp.seconds * 1000);
    return date.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRiskBadge = (riskLevel?: string) => {
    const colors: Record<string, string> = {
      low: 'bg-green-100 text-green-800',
      mild: 'bg-yellow-100 text-yellow-800',
      moderate: 'bg-orange-100 text-orange-800',
      high: 'bg-red-100 text-red-800',
      critical: 'bg-red-200 text-red-900',
    };
    return colors[riskLevel || 'low'] || colors.low;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-800">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-xl font-bold text-gray-800">🐾 Pet Journal</h1>
            </div>
            {selectedPet && (
              <Link
                href={`/journals/new?petId=${selectedPet.id}`}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New Entry
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Pet Selection with Health Ring */}
        {pets.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-medium text-gray-600 mb-3">Select Pet</h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {pets.map(pet => (
                <button
                  key={pet.id}
                  onClick={() => setSelectedPet(pet)}
                  className={`flex flex-col items-center p-3 rounded-xl transition ${
                    selectedPet?.id === pet.id 
                      ? 'bg-blue-50 border-2 border-blue-500' 
                      : 'bg-white border-2 border-gray-200 hover:border-blue-300'
                  }`}
                >
                  {/* Health Ring Indicator */}
                  <div className={`relative w-16 h-16 rounded-full ring-4 ${riskColorMap[pet.riskColorRing || 'green']} flex items-center justify-center mb-2`}>
                    {pet.profilePhoto?.url ? (
                      <img 
                        src={pet.profilePhoto.url} 
                        alt={pet.name}
                        className="w-14 h-14 rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl">
                        {pet.category === 'dog' ? '🐕' : pet.category === 'cat' ? '🐱' : '🐾'}
                      </span>
                    )}
                    {/* Glowing effect for health status */}
                    <div className={`absolute inset-0 rounded-full ring-4 ${riskColorMap[pet.riskColorRing || 'green']} animate-pulse opacity-30`}></div>
                  </div>
                  <span className="font-medium text-gray-800 text-sm">{pet.name}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${riskColorMap[pet.riskColorRing || 'green']}`}>
                    {riskLabelMap[pet.riskColorRing || 'green']}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Prompt Card */}
        {selectedPet && (
          <div className="bg-gradient-to-r from-purple-500 to-blue-600 rounded-xl p-4 mb-6 text-white">
            <div className="flex items-start gap-4">
              <div className="bg-white/20 p-3 rounded-full">
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Weekly Check-in Time! 📝</h3>
                <p className="text-sm text-white/90 mb-3">
                  How is {selectedPet.name} doing this week? Share updates about their health, mood, and any concerns.
                </p>
                <Link
                  href={`/journals/new?petId=${selectedPet.id}`}
                  className="inline-flex items-center gap-2 bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50 transition"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Start Journaling
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Pet of the Week Banner */}
        <div className="bg-gradient-to-r from-amber-400 to-orange-500 rounded-xl p-4 mb-6 text-white">
          <div className="flex items-center gap-4">
            <div className="text-4xl">🏆</div>
            <div>
              <h3 className="font-bold">Pet of the Week Contest!</h3>
              <p className="text-sm text-white/90">
                Share cute photos in your journal entries for a chance to be featured & win prizes!
              </p>
            </div>
          </div>
        </div>

        {/* Journal Entries */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800">
            {selectedPet ? `${selectedPet.name}'s Journal Entries` : 'Select a pet to view journals'}
          </h2>

          {journalLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : journals.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center">
              <div className="text-6xl mb-4">📖</div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">No journal entries yet</h3>
              <p className="text-gray-600 mb-4">
                Start documenting {selectedPet?.name || 'your pet'}'s journey and let AI help monitor their health!
              </p>
              {selectedPet && (
                <Link
                  href={`/journals/new?petId=${selectedPet.id}`}
                  className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition"
                >
                  Create First Entry
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {journals.map(journal => (
                <Link
                  key={journal.id}
                  href={`/journals/${journal.id}`}
                  className="block bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2">
                      {journal.mood && (
                        <span className="text-xl">
                          {journal.mood === 'happy' ? '😊' : 
                           journal.mood === 'playful' ? '🎾' :
                           journal.mood === 'sad' ? '😢' :
                           journal.mood === 'sick' ? '🤒' : '😐'}
                        </span>
                      )}
                      <span className="text-sm text-gray-500">{formatDate(journal.createdAt)}</span>
                    </div>
                    {journal.riskAssessment && (
                      <span className={`text-xs px-2 py-1 rounded-full ${getRiskBadge(journal.riskAssessment.level)}`}>
                        {journal.riskAssessment.level}
                      </span>
                    )}
                  </div>
                  
                  <p className="text-gray-800 line-clamp-3 mb-3">{journal.content}</p>
                  
                  {journal.photos && journal.photos.length > 0 && (
                    <div className="flex gap-2 mb-3">
                      {journal.photos.slice(0, 3).map((photo, idx) => (
                        <img
                          key={idx}
                          src={photo.url}
                          alt="Journal photo"
                          className="w-16 h-16 rounded-lg object-cover"
                        />
                      ))}
                      {journal.photos.length > 3 && (
                        <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center text-sm text-gray-600">
                          +{journal.photos.length - 3}
                        </div>
                      )}
                    </div>
                  )}
                  
                  {journal.aiResponse && (
                    <div className="bg-blue-50 rounded-lg p-3 text-sm">
                      <div className="flex items-center gap-2 text-blue-700 font-medium mb-1">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                        </svg>
                        AI Response
                      </div>
                      <p className="text-gray-700 line-clamp-2">{journal.aiResponse}</p>
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* No Pets Message */}
        {pets.length === 0 && !loading && (
          <div className="bg-white rounded-xl p-8 text-center">
            <div className="text-6xl mb-4">🐾</div>
            <h3 className="text-lg font-medium text-gray-800 mb-2">No pets added yet</h3>
            <p className="text-gray-600 mb-4">Add a pet to start journaling their health and activities.</p>
            <Link
              href="/pets/add"
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition"
            >
              Add Your Pet
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
