'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, doc, getDoc, updateDoc, Timestamp, collection, query, where, orderBy, getDocs, limit } from '@pet-clinic/firebase';
import type { Pet, Appointment } from '@pet-clinic/types';

export default function PetDetailPage() {
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const petId = params.id as string;

  const [pet, setPet] = useState<Pet | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'health' | 'history'>('overview');

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, authLoading, router]);

  useEffect(() => {
    if (firebaseUser && petId) {
      fetchPetData();
    }
  }, [firebaseUser, petId]);

  const fetchPetData = async () => {
    if (!firebaseUser || !petId || !db) return;

    try {
      // Fetch pet
      const petDoc = await getDoc(doc(db, 'pets', petId));
      if (petDoc.exists()) {
        const petData = { id: petDoc.id, ...petDoc.data() } as Pet;
        // Verify ownership using firebaseUser.uid
        if (petData.ownerId !== firebaseUser.uid) {
          router.push('/dashboard');
          return;
        }
        setPet(petData);
      } else {
        router.push('/dashboard');
        return;
      }

      // Fetch recent appointments
      const appointmentsQuery = query(
        collection(db, 'appointments'),
        where('petId', '==', petId),
        orderBy('createdAt', 'desc'),
        limit(5)
      );
      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      const appointmentsData = appointmentsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Appointment[];
      setAppointments(appointmentsData);
    } catch (error) {
      console.error('Error fetching pet:', error);
    } finally {
      setLoading(false);
    }
  };

  const getHealthRingColor = () => {
    if (!pet?.healthScore) return 'border-gray-300';
    if (pet.healthScore >= 80) return 'border-green-500';
    if (pet.healthScore >= 60) return 'border-yellow-500';
    if (pet.healthScore >= 40) return 'border-orange-500';
    return 'border-red-500';
  };

  const getHealthLabel = () => {
    if (!pet?.healthScore) return 'Not assessed';
    if (pet.healthScore >= 80) return 'Excellent';
    if (pet.healthScore >= 60) return 'Good';
    if (pet.healthScore >= 40) return 'Fair';
    return 'Needs attention';
  };

  const getPetEmoji = () => {
    switch (pet?.category) {
      case 'dog': return '🐕';
      case 'cat': return '🐱';
      case 'bird': return '🐦';
      case 'rabbit': return '🐰';
      case 'fish': return '🐠';
      case 'hamster': return '🐹';
      default: return '🐾';
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const calculateAge = () => {
    if (!pet) return 'Unknown';
    const ageInMonths = pet.ageInMonths || 0;
    const years = Math.floor(ageInMonths / 12);
    const months = ageInMonths % 12;
    
    if (years > 0 && months > 0) {
      return `${years} year${years > 1 ? 's' : ''} ${months} month${months > 1 ? 's' : ''}`;
    } else if (years > 0) {
      return `${years} year${years > 1 ? 's' : ''}`;
    } else if (months > 0) {
      return `${months} month${months > 1 ? 's' : ''}`;
    }
    return 'Unknown';
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (!pet) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Pet not found</p>
          <Link href="/dashboard" className="text-teal-600 hover:underline">
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-gray-600 hover:text-teal-600">
              ← Back
            </Link>
            <h1 className="font-semibold text-gray-800">{pet.name}'s Profile</h1>
          </div>
          <Link
            href={`/pets/${petId}/edit`}
            className="text-teal-600 hover:text-teal-700 font-medium"
          >
            Edit
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Pet Hero Card */}
        <div className="bg-white rounded-2xl p-6">
          <div className="flex items-center gap-6">
            {/* Pet Avatar with Health Ring */}
            <div className={`relative w-24 h-24 rounded-full border-4 ${getHealthRingColor()} flex items-center justify-center bg-gray-100`}>
              {pet.profilePhoto?.url ? (
                <img 
                  src={pet.profilePhoto.url} 
                  alt={pet.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="text-5xl">{getPetEmoji()}</span>
              )}
              {pet.healthScore && (
                <div className="absolute -bottom-1 -right-1 bg-white rounded-full px-2 py-0.5 text-xs font-bold shadow border">
                  {pet.healthScore}
                </div>
              )}
            </div>

            {/* Pet Info */}
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-800">{pet.name}</h2>
              <p className="text-gray-600">{pet.breed}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full text-sm">
                  {pet.gender === 'male' ? '♂️ Male' : '♀️ Female'}
                </span>
                <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-sm">
                  {calculateAge()}
                </span>
                {pet.neuteringStatus === 'neutered' && (
                  <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full text-sm">
                    {pet.gender === 'male' ? 'Neutered' : 'Spayed'}
                  </span>
                )}
              </div>
              <p className={`text-sm mt-2 ${
                pet.healthScore && pet.healthScore >= 60 ? 'text-green-600' : 'text-orange-600'
              }`}>
                Health: {getHealthLabel()}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-3">
          <Link
            href={`/consultations/book?petId=${petId}&type=ai`}
            className="bg-white rounded-xl p-4 text-center hover:shadow-md transition-shadow"
          >
            <span className="text-2xl block mb-1">🤖</span>
            <span className="text-sm text-gray-700">AI Consult</span>
          </Link>
          <Link
            href={`/consultations/book?petId=${petId}&type=online_video`}
            className="bg-white rounded-xl p-4 text-center hover:shadow-md transition-shadow"
          >
            <span className="text-2xl block mb-1">📹</span>
            <span className="text-sm text-gray-700">Video Call</span>
          </Link>
          <Link
            href={`/consultations/book?petId=${petId}&type=offline_booking`}
            className="bg-white rounded-xl p-4 text-center hover:shadow-md transition-shadow"
          >
            <span className="text-2xl block mb-1">🏥</span>
            <span className="text-sm text-gray-700">Visit Clinic</span>
          </Link>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-2xl overflow-hidden">
          <div className="flex border-b">
            {(['overview', 'health', 'history'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab
                    ? 'text-teal-600 border-b-2 border-teal-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Category</p>
                    <p className="font-medium text-gray-800 capitalize">{pet.category}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Breed</p>
                    <p className="font-medium text-gray-800">{pet.breed}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Weight</p>
                    <p className="font-medium text-gray-800">
                      {pet.currentWeight ? `${pet.currentWeight} kg` : 'Not recorded'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">DOB / Age</p>
                    <p className="font-medium text-gray-800">
                      {pet.dateOfBirth ? formatDate(pet.dateOfBirth) : calculateAge()}
                      {pet.ageAccuracy && ` (${pet.ageAccuracy})`}
                    </p>
                  </div>
                </div>

                {pet.identificationMarks && (
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Identification Marks</p>
                    <p className="text-gray-800">{pet.identificationMarks}</p>
                  </div>
                )}

                {pet.microchipId && (
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Microchip ID</p>
                    <p className="font-mono text-gray-800">{pet.microchipId}</p>
                  </div>
                )}
              </div>
            )}

            {/* Health Tab */}
            {activeTab === 'health' && (
              <div className="space-y-6">
                {/* Vaccination Status */}
                <div>
                  <h3 className="font-medium text-gray-800 mb-3">Vaccination Status</h3>
                  <div className={`p-4 rounded-xl ${
                    pet.isVaccinated ? 'bg-green-50' : 'bg-red-50'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{pet.isVaccinated ? '✅' : '⚠️'}</span>
                        <div>
                          <p className={`font-medium ${
                            pet.isVaccinated ? 'text-green-700' : 'text-red-700'
                          }`}>
                            {pet.isVaccinated ? 'Vaccinated' : 'Not Vaccinated'}
                          </p>
                          {pet.vaccineType && (
                            <p className="text-sm text-gray-600">{pet.vaccineType}</p>
                          )}
                        </div>
                      </div>
                      {pet.nextVaccineDate && (
                        <div className="text-right">
                          <p className="text-sm text-gray-500">Next Due</p>
                          <p className="font-medium text-gray-800">
                            {formatDate(pet.nextVaccineDate)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Known Ailments */}
                {pet.ailments && pet.ailments.length > 0 && (
                  <div>
                    <h3 className="font-medium text-gray-800 mb-3">Known Conditions</h3>
                    <div className="flex flex-wrap gap-2">
                      {pet.ailments.map((ailment, index) => (
                        <span key={index} className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-sm">
                          {ailment}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Diet */}
                {pet.diet && (
                  <div>
                    <h3 className="font-medium text-gray-800 mb-3">Diet & Nutrition</h3>
                    <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                      {pet.diet.brands && pet.diet.brands.length > 0 && (
                        <div>
                          <p className="text-sm text-gray-500">Brands</p>
                          <p className="text-gray-800">{pet.diet.brands.join(', ')}</p>
                        </div>
                      )}
                      {pet.diet.portionSize && (
                        <div>
                          <p className="text-sm text-gray-500">Portion Size</p>
                          <p className="text-gray-800">{pet.diet.portionSize}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Current Medications */}
                {pet.currentMedications && pet.currentMedications.length > 0 && (
                  <div>
                    <h3 className="font-medium text-gray-800 mb-3">Current Medications</h3>
                    <div className="space-y-2">
                      {pet.currentMedications.map((med, index) => (
                        <div key={index} className="bg-blue-50 rounded-lg p-3">
                          <p className="font-medium text-blue-800">{med.name}</p>
                          <p className="text-sm text-blue-600">{med.dosage} - {med.frequency}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* History Tab */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                {appointments.length === 0 ? (
                  <div className="text-center py-8">
                    <span className="text-4xl block mb-2">📋</span>
                    <p className="text-gray-500">No consultation history yet</p>
                    <Link
                      href={`/consultations/book?petId=${petId}&type=offline_booking`}
                      className="text-teal-600 hover:underline text-sm mt-2 inline-block"
                    >
                      Book first consultation
                    </Link>
                  </div>
                ) : (
                  appointments.map((appointment) => (
                    <Link
                      key={appointment.id}
                      href={`/consultations/${appointment.id}`}
                      className="block bg-gray-50 rounded-xl p-4 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">
                            {appointment.type === 'online_video' ? '📹' : 
                             appointment.type === 'online_voice' ? '📞' : 
                             appointment.type === 'ai' ? '🤖' : '🏥'}
                          </span>
                          <div>
                            <p className="font-medium text-gray-800">
                              {appointment.type === 'ai' ? 'AI Consultation' :
                               appointment.type === 'online_video' ? 'Video Consultation' :
                               appointment.type === 'online_voice' ? 'Voice Consultation' :
                               'Clinic Visit'}
                            </p>
                            <p className="text-sm text-gray-500">
                              {appointment.chiefComplaint?.substring(0, 50)}...
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-500">
                            {formatDate(appointment.scheduledAt || appointment.createdAt)}
                          </p>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            appointment.status === 'completed' ? 'bg-green-100 text-green-700' :
                            appointment.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                            appointment.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {appointment.status}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))
                )}

                {appointments.length > 0 && (
                  <Link
                    href={`/consultations?petId=${petId}`}
                    className="block text-center text-teal-600 hover:underline text-sm py-2"
                  >
                    View all history →
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Journal Entry Prompt */}
        <Link
          href={`/journal/add?petId=${petId}`}
          className="block bg-gradient-to-r from-teal-500 to-cyan-500 rounded-2xl p-6 text-white hover:shadow-lg transition-shadow"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-lg">📝 Add Journal Entry</h3>
              <p className="text-teal-100 text-sm mt-1">Track {pet.name}'s daily activities and health</p>
            </div>
            <span className="text-2xl">→</span>
          </div>
        </Link>
      </main>
    </div>
  );
}
