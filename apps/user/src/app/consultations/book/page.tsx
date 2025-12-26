'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { 
  useAuth, 
  db, 
  collection, 
  doc, 
  getDoc, 
  addDoc, 
  query, 
  where, 
  getDocs,
  Timestamp 
} from '@pet-clinic/firebase';
import type { Pet, ConsultationType, DoctorSchedule } from '@pet-clinic/types';

const CONSULTATION_PRICES: Record<ConsultationType, number> = {
  'ai': 0,
  'online_video': 500,
  'online_voice': 300,
  'offline_booking': 400,
  'offline_walkin': 400
};

const CONSULTATION_DURATIONS: Record<ConsultationType, number> = {
  'ai': 0,
  'online_video': 30,
  'online_voice': 20,
  'offline_booking': 45,
  'offline_walkin': 45
};

export default function BookConsultationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
      </div>
    }>
      <BookConsultationContent />
    </Suspense>
  );
}

function BookConsultationContent() {
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const petId = searchParams.get('petId');
  const type = (searchParams.get('type') || 'offline_booking') as ConsultationType;

  const [step, setStep] = useState(1);
  const [pet, setPet] = useState<Pet | null>(null);
  const [doctors, setDoctors] = useState<DoctorSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form data
  const [selectedDoctor, setSelectedDoctor] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [symptomPhotos, setSymptomPhotos] = useState<File[]>([]);

  // Available slots
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, authLoading, router]);

  useEffect(() => {
    if (firebaseUser && petId) {
      fetchData();
    }
  }, [firebaseUser, petId]);

  useEffect(() => {
    if (selectedDoctor && selectedDate) {
      generateAvailableSlots();
    }
  }, [selectedDoctor, selectedDate]);

  const fetchData = async () => {
    if (!firebaseUser || !petId || !db) return;

    try {
      // Fetch pet
      const petDoc = await getDoc(doc(db, 'pets', petId));
      if (petDoc.exists()) {
        setPet({ id: petDoc.id, ...petDoc.data() } as Pet);
      }

      // Fetch doctors
      const doctorsQuery = query(
        collection(db, 'doctor_schedules'),
        where('isActive', '==', true)
      );
      const doctorsSnapshot = await getDocs(doctorsQuery);
      const doctorsData = doctorsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as DoctorSchedule[];
      
      setDoctors(doctorsData);
      
      // Set default doctor if available
      if (doctorsData.length > 0 && doctorsData[0]) {
        setSelectedDoctor(doctorsData[0].doctorId);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateAvailableSlots = () => {
    // Generate time slots for selected date
    const slots: string[] = [];
    const isOnline = type === 'online_video' || type === 'online_voice';
    
    const startHour = 9; // 9 AM
    const endHour = isOnline ? 20 : 18; // 8 PM for online, 6 PM for offline
    
    for (let hour = startHour; hour < endHour; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
      if (hour < endHour - 1 || isOnline) {
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    
    setAvailableSlots(slots);
  };

  const getMinDate = () => {
    const today = new Date();
    today.setDate(today.getDate() + 1); // Tomorrow
    return today.toISOString().split('T')[0];
  };

  const getMaxDate = () => {
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 30); // 30 days from now
    return maxDate.toISOString().split('T')[0];
  };

  const handleSymptomToggle = (symptom: string) => {
    if (symptoms.includes(symptom)) {
      setSymptoms(symptoms.filter(s => s !== symptom));
    } else {
      setSymptoms([...symptoms, symptom]);
    }
  };

  const commonSymptoms = [
    'Not eating', 'Vomiting', 'Diarrhea', 'Lethargy', 'Coughing',
    'Sneezing', 'Limping', 'Scratching', 'Hair loss', 'Eye discharge',
    'Ear infection', 'Bad breath', 'Weight loss', 'Drinking more water',
    'Urinating frequently', 'Skin rash', 'Swelling', 'Fever'
  ];

  const handleSubmit = async () => {
    if (!firebaseUser || !pet || !selectedDate || !selectedSlot || !chiefComplaint.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    setSubmitting(true);

    try {
      // Create scheduled timestamp
      const [hours, minutes] = selectedSlot.split(':');
      const scheduledDate = new Date(selectedDate);
      scheduledDate.setHours(parseInt(hours || '0'), parseInt(minutes || '0'), 0, 0);

      const appointment = {
        userId: firebaseUser.uid,
        petId: pet.id,
        type,
        status: 'pending_payment',
        scheduledAt: Timestamp.fromDate(scheduledDate),
        duration: CONSULTATION_DURATIONS[type],
        slotId: `${selectedDate}_${selectedSlot}`,
        doctorId: selectedDoctor || null,
        doctorName: doctors.find(d => d.doctorId === selectedDoctor)?.doctorName || null,
        chiefComplaint: chiefComplaint.trim(),
        symptoms,
        symptomPhotos: [], // TODO: Upload photos to storage
        additionalNotes: additionalNotes.trim() || null,
        paymentStatus: 'pending',
        amount: CONSULTATION_PRICES[type],
        isFollowUp: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      const docRef = await addDoc(collection(db, 'appointments'), appointment);

      // Redirect to payment or confirmation
      if (CONSULTATION_PRICES[type] > 0) {
        router.push(`/consultations/payment?appointmentId=${docRef.id}`);
      } else {
        router.push(`/consultations/${docRef.id}`);
      }
    } catch (error) {
      console.error('Error creating appointment:', error);
      alert('Failed to book appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const getTypeIcon = () => {
    switch (type) {
      case 'online_video': return '📹';
      case 'online_voice': return '📞';
      case 'offline_booking': return '🏥';
      default: return '📅';
    }
  };

  const getTypeLabel = () => {
    switch (type) {
      case 'online_video': return 'Video Consultation';
      case 'online_voice': return 'Voice Consultation';
      case 'offline_booking': return 'Clinic Visit';
      default: return 'Consultation';
    }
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
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/consultations" className="text-gray-600 hover:text-teal-600">
              ← Back
            </Link>
            <div className="flex items-center gap-2">
              <span className="text-2xl">{getTypeIcon()}</span>
              <h1 className="font-semibold text-gray-800">Book {getTypeLabel()}</h1>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500">For</p>
            <p className="font-medium text-gray-800">{pet?.name}</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-medium ${
                  step >= s ? 'bg-teal-600 text-white' : 'bg-gray-200 text-gray-500'
                }`}
              >
                {s}
              </div>
              {s < 3 && (
                <div className={`w-16 h-1 ${step > s ? 'bg-teal-600' : 'bg-gray-200'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Describe Problem */}
        {step === 1 && (
          <div className="bg-white rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Describe the Problem</h2>
              <p className="text-gray-500 text-sm">Tell us what's concerning you about {pet?.name}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Chief Complaint *
              </label>
              <textarea
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="Describe the main reason for this consultation..."
                rows={4}
                className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Symptoms (if any)
              </label>
              <div className="flex flex-wrap gap-2">
                {commonSymptoms.map((symptom) => (
                  <button
                    key={symptom}
                    type="button"
                    onClick={() => handleSymptomToggle(symptom)}
                    className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                      symptoms.includes(symptom)
                        ? 'bg-teal-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {symptom}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Additional Notes (optional)
              </label>
              <textarea
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="Any other information that might be helpful..."
                rows={3}
                className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Upload Photos (optional)
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setSymptomPhotos(Array.from(e.target.files || []))}
                className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-gray-500 mt-1">Upload photos of symptoms, injuries, or affected areas</p>
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!chiefComplaint.trim()}
              className="w-full bg-teal-600 text-white py-3 rounded-xl font-medium hover:bg-teal-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              Continue →
            </button>
          </div>
        )}

        {/* Step 2: Select Date & Time */}
        {step === 2 && (
          <div className="bg-white rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Select Date & Time</h2>
              <p className="text-gray-500 text-sm">Choose a convenient slot for your consultation</p>
            </div>

            {doctors.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Doctor (optional)
                </label>
                <select
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                  className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">Any available doctor</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.doctorId} value={doctor.doctorId}>
                      Dr. {doctor.doctorName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Date *
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedSlot('');
                }}
                min={getMinDate()}
                max={getMaxDate()}
                className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {selectedDate && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Time Slot *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        selectedSlot === slot
                          ? 'bg-teal-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-200 transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={() => setStep(3)}
                disabled={!selectedDate || !selectedSlot}
                className="flex-1 bg-teal-600 text-white py-3 rounded-xl font-medium hover:bg-teal-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Review & Confirm */}
        {step === 3 && (
          <div className="bg-white rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Review & Confirm</h2>
              <p className="text-gray-500 text-sm">Please review your appointment details</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between py-3 border-b">
                <span className="text-gray-600">Consultation Type</span>
                <span className="font-medium text-gray-800">{getTypeIcon()} {getTypeLabel()}</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b">
                <span className="text-gray-600">Pet</span>
                <span className="font-medium text-gray-800">{pet?.name}</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b">
                <span className="text-gray-600">Date & Time</span>
                <span className="font-medium text-gray-800">
                  {new Date(selectedDate).toLocaleDateString('en-IN', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })} at {selectedSlot}
                </span>
              </div>
              {selectedDoctor && (
                <div className="flex items-center justify-between py-3 border-b">
                  <span className="text-gray-600">Doctor</span>
                  <span className="font-medium text-gray-800">
                    Dr. {doctors.find(d => d.doctorId === selectedDoctor)?.doctorName}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between py-3 border-b">
                <span className="text-gray-600">Duration</span>
                <span className="font-medium text-gray-800">{CONSULTATION_DURATIONS[type]} minutes</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b">
                <span className="text-gray-600">Chief Complaint</span>
                <span className="font-medium text-gray-800 text-right max-w-xs">{chiefComplaint}</span>
              </div>
              {symptoms.length > 0 && (
                <div className="py-3 border-b">
                  <span className="text-gray-600 block mb-2">Symptoms</span>
                  <div className="flex flex-wrap gap-1">
                    {symptoms.map((symptom) => (
                      <span key={symptom} className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-sm">
                        {symptom}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Price */}
            <div className="bg-gradient-to-r from-teal-50 to-cyan-50 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-medium text-gray-800">Total Amount</span>
                <span className="text-2xl font-bold text-teal-600">
                  {CONSULTATION_PRICES[type] > 0 ? `₹${CONSULTATION_PRICES[type]}` : 'Free'}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-200 transition-colors"
              >
                ← Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex-1 bg-teal-600 text-white py-3 rounded-xl font-medium hover:bg-teal-700 disabled:bg-gray-300 transition-colors"
              >
                {submitting ? 'Booking...' : CONSULTATION_PRICES[type] > 0 ? 'Proceed to Payment' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        )}

        {/* Pet Info Card */}
        {pet && (
          <div className="mt-6 bg-white rounded-2xl p-4">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Pet Information</h3>
            <div className="flex items-center gap-4">
              <div className="text-4xl">
                {pet.category === 'dog' ? '🐕' : pet.category === 'cat' ? '🐱' : '🐾'}
              </div>
              <div>
                <p className="font-medium text-gray-800">{pet.name}</p>
                <p className="text-sm text-gray-500">
                  {pet.breed} • {pet.gender} • {pet.ageInMonths ? `${Math.floor(pet.ageInMonths / 12)}y ${pet.ageInMonths % 12}m` : 'Age unknown'}
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
