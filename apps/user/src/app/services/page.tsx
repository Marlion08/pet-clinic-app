'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth, db } from '@pet-clinic/firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs,
  addDoc,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import type { Pet } from '@pet-clinic/types';

interface Service {
  id: string;
  name: string;
  description: string;
  duration: string;
  price: number;
  category: 'grooming' | 'boarding' | 'training' | 'daycare';
  icon: string;
}

const SERVICES: Service[] = [
  // Grooming Services
  { id: 'basic-bath', name: 'Basic Bath', description: 'Shampoo, conditioning, blow dry', duration: '30-45 min', price: 500, category: 'grooming', icon: '🛁' },
  { id: 'full-grooming', name: 'Full Grooming', description: 'Bath, haircut, nail trim, ear cleaning', duration: '1-2 hours', price: 1200, category: 'grooming', icon: '✂️' },
  { id: 'nail-trim', name: 'Nail Trimming', description: 'Safe nail clipping and filing', duration: '15 min', price: 200, category: 'grooming', icon: '💅' },
  { id: 'deshedding', name: 'De-shedding Treatment', description: 'Reduce shedding by up to 80%', duration: '45-60 min', price: 800, category: 'grooming', icon: '🪮' },
  { id: 'teeth-clean', name: 'Teeth Cleaning', description: 'Non-anesthetic dental cleaning', duration: '30 min', price: 600, category: 'grooming', icon: '🦷' },
  
  // Boarding Services
  { id: 'day-boarding', name: 'Day Boarding', description: 'Full day care with activities', duration: '8 hours', price: 500, category: 'boarding', icon: '☀️' },
  { id: 'overnight', name: 'Overnight Boarding', description: 'Comfortable overnight stay', duration: '24 hours', price: 800, category: 'boarding', icon: '🌙' },
  { id: 'premium-suite', name: 'Premium Suite', description: 'Private room with webcam access', duration: '24 hours', price: 1500, category: 'boarding', icon: '🏠' },
  { id: 'extended-stay', name: 'Extended Stay (Weekly)', description: '7-day boarding package', duration: '7 days', price: 4500, category: 'boarding', icon: '📅' },
  
  // Training Services  
  { id: 'basic-obedience', name: 'Basic Obedience', description: 'Sit, stay, come, heel commands', duration: '1 hour', price: 800, category: 'training', icon: '🎓' },
  { id: 'puppy-training', name: 'Puppy Training', description: 'Socialization and basic commands', duration: '45 min', price: 600, category: 'training', icon: '🐕' },
  { id: 'behavior-consult', name: 'Behavior Consultation', description: 'Address specific behavior issues', duration: '1.5 hours', price: 1200, category: 'training', icon: '🧠' },
  
  // Daycare
  { id: 'half-day', name: 'Half Day Daycare', description: 'Play and socialization', duration: '4 hours', price: 300, category: 'daycare', icon: '🎾' },
  { id: 'full-day', name: 'Full Day Daycare', description: 'All-day supervised play', duration: '8 hours', price: 450, category: 'daycare', icon: '🏃' },
];

interface BookingSlot {
  date: string;
  time: string;
  available: boolean;
}

export default function ServicesPage() {
  const { user, loading: authLoading } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'grooming' | 'boarding' | 'training' | 'daycare'>('all');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [bookingStep, setBookingStep] = useState<'select' | 'datetime' | 'confirm'>('select');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookingSuccess, setBookingSuccess] = useState(false);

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
      const snapshot = await getDocs(petsQuery);
      const petsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet));
      setPets(petsData);
      if (petsData.length > 0) {
        setSelectedPet(petsData[0]);
      }
    } catch (error) {
      console.error('Error fetching pets:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateTimeSlots = (): string[] => {
    const slots: string[] = [];
    for (let hour = 9; hour <= 18; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
      if (hour < 18) {
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    return slots;
  };

  const handleBookService = async () => {
    if (!selectedService || !selectedPet || !selectedDate || !selectedTime || !user) return;

    try {
      await addDoc(collection(db, 'serviceBookings'), {
        userId: user.uid,
        userName: user.displayName || 'User',
        petId: selectedPet.id,
        petName: selectedPet.name,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        serviceCategory: selectedService.category,
        price: selectedService.price,
        scheduledDate: selectedDate,
        scheduledTime: selectedTime,
        notes,
        status: 'pending',
        paymentStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      setBookingSuccess(true);
    } catch (error) {
      console.error('Error booking service:', error);
    }
  };

  const filteredServices = selectedCategory === 'all' 
    ? SERVICES 
    : SERVICES.filter(s => s.category === selectedCategory);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'grooming': return '✂️';
      case 'boarding': return '🏠';
      case 'training': return '🎓';
      case 'daycare': return '🎾';
      default: return '🐾';
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (bookingSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center max-w-md">
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-2xl font-bold text-green-600 mb-2">Booking Confirmed!</h2>
          <p className="text-gray-600 mb-4">
            Your {selectedService?.name} appointment for {selectedPet?.name} has been scheduled.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
            <p><strong>Service:</strong> {selectedService?.name}</p>
            <p><strong>Pet:</strong> {selectedPet?.name}</p>
            <p><strong>Date:</strong> {selectedDate}</p>
            <p><strong>Time:</strong> {selectedTime}</p>
            <p><strong>Price:</strong> ₹{selectedService?.price}</p>
          </div>
          <div className="space-y-2">
            <Link 
              href="/dashboard"
              className="block w-full bg-teal-600 text-white py-3 rounded-lg hover:bg-teal-700"
            >
              Go to Dashboard
            </Link>
            <button
              onClick={() => {
                setBookingSuccess(false);
                setSelectedService(null);
                setBookingStep('select');
                setSelectedDate('');
                setSelectedTime('');
                setNotes('');
              }}
              className="block w-full text-teal-600 py-2 hover:underline"
            >
              Book Another Service
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Pet Services</h1>
              <p className="text-purple-100">Grooming, Boarding, Training & More</p>
            </div>
            <Link href="/dashboard" className="text-purple-100 hover:text-white">
              ← Back
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {bookingStep === 'select' && (
          <>
            {/* Pet Selector */}
            {pets.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Select Pet</label>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {pets.map(pet => (
                    <button
                      key={pet.id}
                      onClick={() => setSelectedPet(pet)}
                      className={`flex-shrink-0 px-4 py-2 rounded-full transition ${
                        selectedPet?.id === pet.id
                          ? 'bg-purple-600 text-white'
                          : 'bg-white text-gray-700 hover:bg-purple-100'
                      }`}
                    >
                      {pet.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto mb-6 pb-2">
              {(['all', 'grooming', 'boarding', 'training', 'daycare'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex-shrink-0 px-4 py-2 rounded-lg transition ${
                    selectedCategory === cat
                      ? 'bg-purple-600 text-white'
                      : 'bg-white text-gray-700 hover:bg-purple-100'
                  }`}
                >
                  {cat === 'all' ? '🐾 All' : `${getCategoryIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
                </button>
              ))}
            </div>

            {/* Services Grid */}
            <div className="grid md:grid-cols-2 gap-4">
              {filteredServices.map(service => (
                <button
                  key={service.id}
                  onClick={() => {
                    setSelectedService(service);
                    setBookingStep('datetime');
                  }}
                  className="bg-white rounded-lg shadow p-4 text-left hover:shadow-lg transition"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-3xl">{service.icon}</span>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{service.name}</h3>
                      <p className="text-sm text-gray-600 mb-2">{service.description}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">⏱️ {service.duration}</span>
                        <span className="font-bold text-purple-600">₹{service.price}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {bookingStep === 'datetime' && selectedService && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <button
              onClick={() => setBookingStep('select')}
              className="text-gray-600 hover:text-gray-800 mb-4"
            >
              ← Back to services
            </button>

            <div className="flex items-center gap-3 mb-6 p-4 bg-purple-50 rounded-lg">
              <span className="text-4xl">{selectedService.icon}</span>
              <div>
                <h2 className="text-xl font-bold">{selectedService.name}</h2>
                <p className="text-gray-600">{selectedService.description}</p>
                <p className="text-purple-600 font-semibold mt-1">₹{selectedService.price} • {selectedService.duration}</p>
              </div>
            </div>

            {/* Date Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">Select Date *</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full p-3 border rounded-lg"
              />
            </div>

            {/* Time Selection */}
            {selectedDate && (
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Select Time *</label>
                <div className="grid grid-cols-4 gap-2">
                  {generateTimeSlots().map(time => (
                    <button
                      key={time}
                      onClick={() => setSelectedTime(time)}
                      className={`p-2 rounded-lg text-sm transition ${
                        selectedTime === time
                          ? 'bg-purple-600 text-white'
                          : 'bg-gray-100 hover:bg-purple-100'
                      }`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Notes */}
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">Special Instructions (optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3 border rounded-lg"
                rows={3}
                placeholder="Any special requirements or instructions..."
              />
            </div>

            <button
              onClick={() => setBookingStep('confirm')}
              disabled={!selectedDate || !selectedTime}
              className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue to Confirm
            </button>
          </div>
        )}

        {bookingStep === 'confirm' && selectedService && (
          <div className="bg-white rounded-lg shadow-lg p-6">
            <button
              onClick={() => setBookingStep('datetime')}
              className="text-gray-600 hover:text-gray-800 mb-4"
            >
              ← Back
            </button>

            <h2 className="text-xl font-bold mb-6">Confirm Booking</h2>

            <div className="space-y-4 mb-6">
              <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Service</span>
                <span className="font-medium">{selectedService.icon} {selectedService.name}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Pet</span>
                <span className="font-medium">{selectedPet?.name}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Date</span>
                <span className="font-medium">{new Date(selectedDate).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Time</span>
                <span className="font-medium">{selectedTime}</span>
              </div>
              <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">Duration</span>
                <span className="font-medium">{selectedService.duration}</span>
              </div>
              {notes && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-600 block mb-1">Notes</span>
                  <span className="font-medium">{notes}</span>
                </div>
              )}
            </div>

            <div className="border-t pt-4 mb-6">
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-purple-600">₹{selectedService.price}</span>
              </div>
              <p className="text-sm text-gray-500 mt-1">Payment to be made at the clinic</p>
            </div>

            <button
              onClick={handleBookService}
              className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700"
            >
              Confirm Booking
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
