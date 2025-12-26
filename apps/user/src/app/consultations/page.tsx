'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, collection, query, where, getDocs } from '@pet-clinic/firebase';
import type { Pet, Appointment } from '@pet-clinic/types';

export default function ConsultationsPage() {
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [pets, setPets] = useState<Pet[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedPet, setSelectedPet] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'book' | 'history'>('book');

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, authLoading, router]);

  useEffect(() => {
    if (firebaseUser) {
      fetchPetsAndAppointments();
    }
  }, [firebaseUser]);

  const fetchPetsAndAppointments = async () => {
    if (!firebaseUser) return;
    
    try {
      // Fetch pets using firebaseUser.uid (the correct user ID)
      // Note: Using simple where query without orderBy to avoid composite index requirement
      const petsQuery = query(
        collection(db, 'pets'),
        where('ownerId', '==', firebaseUser.uid)
      );
      const petsSnapshot = await getDocs(petsQuery);
      const petsData = petsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Pet[];
      // Sort client-side by createdAt desc
      petsData.sort((a, b) => {
        const aTs = a.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
        const bTs = b.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
        const aTime = aTs?.toMillis?.() || (aTs?.seconds ? aTs.seconds * 1000 : 0);
        const bTime = bTs?.toMillis?.() || (bTs?.seconds ? bTs.seconds * 1000 : 0);
        return bTime - aTime;
      });
      setPets(petsData);

      if (petsData.length > 0 && petsData[0]) {
        setSelectedPet(petsData[0].id);
      }

      // Fetch appointments - simple where query
      const appointmentsQuery = query(
        collection(db, 'appointments'),
        where('userId', '==', firebaseUser.uid)
      );
      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      const appointmentsData = appointmentsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Appointment[];
      // Sort client-side by scheduledAt desc
      appointmentsData.sort((a, b) => {
        const aTs = a.scheduledAt as { toMillis?: () => number; seconds?: number } | undefined;
        const bTs = b.scheduledAt as { toMillis?: () => number; seconds?: number } | undefined;
        const aTime = aTs?.toMillis?.() || (aTs?.seconds ? aTs.seconds * 1000 : 0);
        const bTime = bTs?.toMillis?.() || (bTs?.seconds ? bTs.seconds * 1000 : 0);
        return bTime - aTime;
      });
      setAppointments(appointmentsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled':
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
      case 'no_show':
        return 'bg-red-100 text-red-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getConsultationTypeLabel = (type: string) => {
    switch (type) {
      case 'ai':
        return '🤖 AI Consultation';
      case 'online_video':
        return '📹 Video Call';
      case 'online_voice':
        return '📞 Voice Call';
      case 'offline_booking':
        return '🏥 Clinic Visit (Booked)';
      case 'offline_walkin':
        return '🚶 Walk-in';
      default:
        return type;
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-gray-600 hover:text-teal-600">
              ← Back
            </Link>
            <h1 className="text-xl font-bold text-gray-800">🩺 Consultations</h1>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('book')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'book'
                ? 'bg-teal-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            📅 Book Consultation
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'history'
                ? 'bg-teal-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            📋 History ({appointments.length})
          </button>
        </div>

        {activeTab === 'book' ? (
          <>
            {pets.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center">
                <div className="text-6xl mb-4">🐾</div>
                <h2 className="text-xl font-semibold text-gray-800 mb-2">No Pets Found</h2>
                <p className="text-gray-600 mb-4">Add a pet to book a consultation</p>
                <Link
                  href="/pets/add"
                  className="inline-block bg-teal-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-teal-700 transition-colors"
                >
                  + Add Pet
                </Link>
              </div>
            ) : (
              <>
                {/* Pet Selection */}
                <div className="bg-white rounded-2xl p-6 mb-6">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4">Select Pet</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {pets.map((pet) => (
                      <button
                        key={pet.id}
                        onClick={() => setSelectedPet(pet.id)}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          selectedPet === pet.id
                            ? 'border-teal-500 bg-teal-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="text-3xl mb-2">
                          {pet.category === 'dog' ? '🐕' : pet.category === 'cat' ? '🐱' : '🐾'}
                        </div>
                        <div className="font-medium text-gray-800">{pet.name}</div>
                        <div className="text-sm text-gray-500">{pet.breed}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Consultation Types */}
                <div className="space-y-4">
                  <h2 className="text-lg font-semibold text-gray-800">Choose Consultation Type</h2>
                  
                  {/* AI Consultation */}
                  <Link
                    href={`/consultations/ai?petId=${selectedPet}`}
                    className="block bg-white rounded-2xl p-6 hover:shadow-lg transition-shadow border-2 border-transparent hover:border-purple-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">🤖</div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">AI Consultation</h3>
                        <p className="text-gray-600 text-sm mb-2">
                          Get instant guidance for basic questions about diet, general care, and common concerns.
                        </p>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full">Free</span>
                          <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded-full">Instant</span>
                        </div>
                      </div>
                      <div className="text-gray-400">→</div>
                    </div>
                  </Link>

                  {/* Online Video Consultation */}
                  <Link
                    href={`/consultations/book?petId=${selectedPet}&type=online_video`}
                    className="block bg-white rounded-2xl p-6 hover:shadow-lg transition-shadow border-2 border-transparent hover:border-blue-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">📹</div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">Video Consultation</h3>
                        <p className="text-gray-600 text-sm mb-2">
                          Connect with our veterinarians through a video call from the comfort of your home.
                        </p>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full">₹500</span>
                          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full">20-30 mins</span>
                        </div>
                      </div>
                      <div className="text-gray-400">→</div>
                    </div>
                  </Link>

                  {/* Online Voice Consultation */}
                  <Link
                    href={`/consultations/book?petId=${selectedPet}&type=online_voice`}
                    className="block bg-white rounded-2xl p-6 hover:shadow-lg transition-shadow border-2 border-transparent hover:border-green-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">📞</div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">Voice Consultation</h3>
                        <p className="text-gray-600 text-sm mb-2">
                          Quick phone consultation with our veterinary team for advice and guidance.
                        </p>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full">₹300</span>
                          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full">15-20 mins</span>
                        </div>
                      </div>
                      <div className="text-gray-400">→</div>
                    </div>
                  </Link>

                  {/* Offline Clinic Visit */}
                  <Link
                    href={`/consultations/book?petId=${selectedPet}&type=offline_booking`}
                    className="block bg-white rounded-2xl p-6 hover:shadow-lg transition-shadow border-2 border-transparent hover:border-teal-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">🏥</div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-800 mb-1">Clinic Visit</h3>
                        <p className="text-gray-600 text-sm mb-2">
                          Book an appointment for an in-person visit at S.S Pet Clinic, Madurai.
                        </p>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="bg-teal-100 text-teal-700 px-2 py-1 rounded-full">₹400</span>
                          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full">30-45 mins</span>
                        </div>
                      </div>
                      <div className="text-gray-400">→</div>
                    </div>
                  </Link>
                </div>

                {/* Smart Suggestions */}
                <div className="mt-6 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">💡 Smart Suggestions</h3>
                  <div className="space-y-2">
                    <button className="w-full text-left p-3 bg-white rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">💉</span>
                        <div>
                          <div className="font-medium text-gray-800">Vaccination Due</div>
                          <div className="text-sm text-gray-500">Your pet may be due for vaccinations</div>
                        </div>
                      </div>
                    </button>
                    <button className="w-full text-left p-3 bg-white rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">✂️</span>
                        <div>
                          <div className="font-medium text-gray-800">Grooming Session</div>
                          <div className="text-sm text-gray-500">Schedule a grooming appointment</div>
                        </div>
                      </div>
                    </button>
                    <button className="w-full text-left p-3 bg-white rounded-xl hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">🔄</span>
                        <div>
                          <div className="font-medium text-gray-800">Regular Checkup</div>
                          <div className="text-sm text-gray-500">Recommended every 6 months</div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          /* History Tab */
          <div className="space-y-4">
            {appointments.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center">
                <div className="text-6xl mb-4">📋</div>
                <h2 className="text-xl font-semibold text-gray-800 mb-2">No Appointments Yet</h2>
                <p className="text-gray-600">Your consultation history will appear here</p>
              </div>
            ) : (
              appointments.map((appointment) => {
                const pet = pets.find(p => p.id === appointment.petId);
                return (
                  <Link
                    key={appointment.id}
                    href={`/consultations/${appointment.id}`}
                    className="block bg-white rounded-2xl p-6 hover:shadow-lg transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="text-3xl">
                          {pet?.category === 'dog' ? '🐕' : pet?.category === 'cat' ? '🐱' : '🐾'}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-800">{pet?.name || 'Unknown Pet'}</div>
                          <div className="text-sm text-gray-500">{getConsultationTypeLabel(appointment.type)}</div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(appointment.status)}`}>
                        {appointment.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-gray-600 text-sm mb-2">{appointment.chiefComplaint}</div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>📅 {formatDate(appointment.scheduledAt)}</span>
                      {appointment.doctorName && <span>👨‍⚕️ Dr. {appointment.doctorName}</span>}
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        )}
      </main>
    </div>
  );
}
