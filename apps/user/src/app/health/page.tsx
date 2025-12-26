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
  orderBy,
  limit,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import type { Pet } from '@pet-clinic/types';

interface WeightRecord {
  id: string;
  petId: string;
  weight: number;
  unit: 'kg' | 'lbs';
  notes?: string;
  recordedAt: Timestamp;
}

interface MedicationReminder {
  id: string;
  petId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  startDate: Timestamp;
  endDate?: Timestamp;
  times: string[];
  notes?: string;
  isActive: boolean;
}

interface VaccinationRecord {
  id: string;
  petId: string;
  vaccineName: string;
  dateGiven: Timestamp;
  nextDueDate?: Timestamp;
  veterinarian?: string;
  batchNumber?: string;
  notes?: string;
}

export default function HealthTrackingPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'weight' | 'medications' | 'vaccinations'>('weight');
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [weightRecords, setWeightRecords] = useState<WeightRecord[]>([]);
  const [medications, setMedications] = useState<MedicationReminder[]>([]);
  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddWeight, setShowAddWeight] = useState(false);
  const [showAddMedication, setShowAddMedication] = useState(false);
  const [newWeight, setNewWeight] = useState({ weight: '', unit: 'kg' as 'kg' | 'lbs', notes: '' });
  const [newMedication, setNewMedication] = useState({
    medicationName: '',
    dosage: '',
    frequency: 'daily',
    times: ['09:00'],
    notes: ''
  });

  useEffect(() => {
    if (user) {
      fetchPets();
    }
  }, [user]);

  useEffect(() => {
    if (selectedPet) {
      fetchHealthData();
    }
  }, [selectedPet, activeTab]);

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

  const fetchHealthData = async () => {
    if (!selectedPet) return;
    
    try {
      // Fetch weight records
      const weightQuery = query(
        collection(db, 'weightRecords'),
        where('petId', '==', selectedPet.id)
      );
      const weightSnapshot = await getDocs(weightQuery);
      const weightData = weightSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as WeightRecord))
        .sort((a, b) => b.recordedAt?.toMillis() - a.recordedAt?.toMillis());
      setWeightRecords(weightData);

      // Fetch medications
      const medQuery = query(
        collection(db, 'medicationReminders'),
        where('petId', '==', selectedPet.id)
      );
      const medSnapshot = await getDocs(medQuery);
      setMedications(medSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicationReminder)));

      // Fetch vaccinations
      const vaccQuery = query(
        collection(db, 'vaccinationRecords'),
        where('petId', '==', selectedPet.id)
      );
      const vaccSnapshot = await getDocs(vaccQuery);
      const vaccData = vaccSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as VaccinationRecord))
        .sort((a, b) => b.dateGiven?.toMillis() - a.dateGiven?.toMillis());
      setVaccinations(vaccData);
    } catch (error) {
      console.error('Error fetching health data:', error);
    }
  };

  const handleAddWeight = async () => {
    if (!selectedPet || !user || !newWeight.weight) return;
    
    try {
      await addDoc(collection(db, 'weightRecords'), {
        petId: selectedPet.id,
        ownerId: user.uid,
        weight: parseFloat(newWeight.weight),
        unit: newWeight.unit,
        notes: newWeight.notes,
        recordedAt: serverTimestamp()
      });
      
      setShowAddWeight(false);
      setNewWeight({ weight: '', unit: 'kg', notes: '' });
      fetchHealthData();
    } catch (error) {
      console.error('Error adding weight record:', error);
    }
  };

  const handleAddMedication = async () => {
    if (!selectedPet || !user || !newMedication.medicationName) return;
    
    try {
      await addDoc(collection(db, 'medicationReminders'), {
        petId: selectedPet.id,
        ownerId: user.uid,
        ...newMedication,
        startDate: serverTimestamp(),
        isActive: true,
        createdAt: serverTimestamp()
      });
      
      setShowAddMedication(false);
      setNewMedication({
        medicationName: '',
        dosage: '',
        frequency: 'daily',
        times: ['09:00'],
        notes: ''
      });
      fetchHealthData();
    } catch (error) {
      console.error('Error adding medication:', error);
    }
  };

  const getIdealWeight = (pet: Pet): { min: number; max: number } | null => {
    // Simplified ideal weight ranges based on category and breed
    const weightRanges: Record<string, Record<string, { min: number; max: number }>> = {
      dog: {
        'Labrador': { min: 25, max: 35 },
        'German Shepherd': { min: 30, max: 40 },
        'Golden Retriever': { min: 25, max: 35 },
        'Pomeranian': { min: 1.5, max: 3.5 },
        'Beagle': { min: 9, max: 11 },
        'default': { min: 10, max: 25 }
      },
      cat: {
        'Persian': { min: 3, max: 5.5 },
        'Siamese': { min: 2.5, max: 4.5 },
        'Maine Coon': { min: 5, max: 11 },
        'default': { min: 3.5, max: 5 }
      }
    };
    
    const category = pet.category?.toLowerCase() || 'dog';
    const breed = pet.breed || 'default';
    
    if (weightRanges[category]) {
      return weightRanges[category][breed] || weightRanges[category]['default'];
    }
    return null;
  };

  const getWeightStatus = (weight: number, idealRange: { min: number; max: number } | null): 'underweight' | 'normal' | 'overweight' => {
    if (!idealRange) return 'normal';
    if (weight < idealRange.min) return 'underweight';
    if (weight > idealRange.max) return 'overweight';
    return 'normal';
  };

  const calculateHealthScore = (): number => {
    let score = 70; // Base score
    
    // Weight tracking bonus
    if (weightRecords.length > 0) {
      score += 5;
      const latestWeight = weightRecords[0];
      const idealRange = selectedPet ? getIdealWeight(selectedPet) : null;
      if (idealRange && latestWeight.weight >= idealRange.min && latestWeight.weight <= idealRange.max) {
        score += 10;
      }
    }
    
    // Vaccination bonus
    const upToDateVaccinations = vaccinations.filter(v => {
      if (!v.nextDueDate) return true;
      return v.nextDueDate.toDate() > new Date();
    });
    if (upToDateVaccinations.length > 0) {
      score += 10;
    }
    
    // Regular medication adherence
    const activeMeds = medications.filter(m => m.isActive);
    if (activeMeds.length > 0) {
      score += 5;
    }
    
    return Math.min(100, score);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (pets.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="max-w-2xl mx-auto text-center py-12">
          <div className="text-6xl mb-4">🐾</div>
          <h2 className="text-xl font-bold mb-2">No Pets Found</h2>
          <p className="text-gray-600 mb-4">Add a pet to start tracking their health.</p>
          <Link href="/pets/add" className="bg-teal-600 text-white px-6 py-2 rounded-lg hover:bg-teal-700">
            Add Pet
          </Link>
        </div>
      </div>
    );
  }

  const idealWeight = selectedPet ? getIdealWeight(selectedPet) : null;
  const latestWeight = weightRecords[0];
  const weightStatus = latestWeight ? getWeightStatus(latestWeight.weight, idealWeight) : null;
  const healthScore = calculateHealthScore();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-600 to-green-600 text-white p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold">Health Tracking</h1>
              <p className="text-teal-100">Monitor your pet's wellness</p>
            </div>
            <Link href="/dashboard" className="text-teal-100 hover:text-white">
              ← Back
            </Link>
          </div>

          {/* Pet Selector */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {pets.map(pet => (
              <button
                key={pet.id}
                onClick={() => setSelectedPet(pet)}
                className={`flex-shrink-0 px-4 py-2 rounded-full transition ${
                  selectedPet?.id === pet.id
                    ? 'bg-white text-teal-600 font-semibold'
                    : 'bg-teal-700 text-white hover:bg-teal-500'
                }`}
              >
                {pet.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Health Score Card */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-600">Health Score</h2>
              <p className="text-sm text-gray-500">{selectedPet?.name}'s overall wellness</p>
            </div>
            <div className="relative w-24 h-24">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  stroke={healthScore >= 80 ? '#10b981' : healthScore >= 60 ? '#f59e0b' : '#ef4444'}
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${(healthScore / 100) * 251.2} 251.2`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold">{healthScore}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {(['weight', 'medications', 'vaccinations'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-shrink-0 px-4 py-2 rounded-lg font-medium transition ${
                activeTab === tab
                  ? 'bg-teal-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab === 'weight' && '⚖️ '}
              {tab === 'medications' && '💊 '}
              {tab === 'vaccinations' && '💉 '}
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Weight Tracking Tab */}
        {activeTab === 'weight' && (
          <div className="space-y-4">
            {/* Current Weight Card */}
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Current Weight</h3>
                <button
                  onClick={() => setShowAddWeight(true)}
                  className="text-teal-600 hover:text-teal-700 font-medium"
                >
                  + Add Record
                </button>
              </div>
              
              {latestWeight ? (
                <div className="flex items-center gap-4">
                  <div className="text-4xl font-bold">
                    {latestWeight.weight}
                    <span className="text-lg text-gray-500 ml-1">{latestWeight.unit}</span>
                  </div>
                  {weightStatus && (
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      weightStatus === 'normal' ? 'bg-green-100 text-green-800' :
                      weightStatus === 'underweight' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-orange-100 text-orange-800'
                    }`}>
                      {weightStatus.charAt(0).toUpperCase() + weightStatus.slice(1)}
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-gray-500">No weight records yet</p>
              )}
              
              {idealWeight && (
                <p className="text-sm text-gray-500 mt-2">
                  Ideal range for {selectedPet?.breed}: {idealWeight.min} - {idealWeight.max} kg
                </p>
              )}
            </div>

            {/* Weight History */}
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold mb-4">Weight History</h3>
              
              {weightRecords.length > 0 ? (
                <>
                  {/* Simple Weight Chart */}
                  <div className="h-40 flex items-end gap-2 mb-4 border-b border-l border-gray-200 p-2">
                    {weightRecords.slice(0, 10).reverse().map((record, index) => {
                      const maxWeight = Math.max(...weightRecords.map(r => r.weight));
                      const height = (record.weight / maxWeight) * 100;
                      return (
                        <div key={record.id} className="flex-1 flex flex-col items-center">
                          <div
                            className="w-full bg-teal-500 rounded-t transition-all hover:bg-teal-600"
                            style={{ height: `${height}%` }}
                            title={`${record.weight} ${record.unit}`}
                          />
                          <span className="text-xs text-gray-500 mt-1">
                            {record.recordedAt?.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  
                  {/* Records List */}
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {weightRecords.map(record => (
                      <div key={record.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <div>
                          <span className="font-medium">{record.weight} {record.unit}</span>
                          {record.notes && <p className="text-sm text-gray-500">{record.notes}</p>}
                        </div>
                        <span className="text-sm text-gray-500">
                          {record.recordedAt?.toDate().toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-gray-500 text-center py-4">No weight records yet. Start tracking!</p>
              )}
            </div>

            {/* Add Weight Modal */}
            {showAddWeight && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg p-6 w-full max-w-md">
                  <h3 className="text-lg font-bold mb-4">Add Weight Record</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Weight *</label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.1"
                          value={newWeight.weight}
                          onChange={(e) => setNewWeight(prev => ({ ...prev, weight: e.target.value }))}
                          className="flex-1 p-3 border rounded-lg"
                          placeholder="Enter weight"
                        />
                        <select
                          value={newWeight.unit}
                          onChange={(e) => setNewWeight(prev => ({ ...prev, unit: e.target.value as 'kg' | 'lbs' }))}
                          className="p-3 border rounded-lg"
                        >
                          <option value="kg">kg</option>
                          <option value="lbs">lbs</option>
                        </select>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">Notes (optional)</label>
                      <input
                        type="text"
                        value={newWeight.notes}
                        onChange={(e) => setNewWeight(prev => ({ ...prev, notes: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        placeholder="Any observations"
                      />
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-6">
                    <button
                      onClick={() => setShowAddWeight(false)}
                      className="flex-1 p-3 border rounded-lg hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddWeight}
                      disabled={!newWeight.weight}
                      className="flex-1 p-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Medications Tab */}
        {activeTab === 'medications' && (
          <div className="space-y-4">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Active Medications</h3>
                <button
                  onClick={() => setShowAddMedication(true)}
                  className="text-teal-600 hover:text-teal-700 font-medium"
                >
                  + Add Medication
                </button>
              </div>
              
              {medications.filter(m => m.isActive).length > 0 ? (
                <div className="space-y-3">
                  {medications.filter(m => m.isActive).map(med => (
                    <div key={med.id} className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-blue-900">{med.medicationName}</h4>
                          <p className="text-sm text-blue-700">{med.dosage} • {med.frequency}</p>
                          {med.times && (
                            <p className="text-sm text-blue-600 mt-1">
                              ⏰ {med.times.join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                          Active
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">No active medications</p>
              )}
            </div>

            {/* Add Medication Modal */}
            {showAddMedication && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg p-6 w-full max-w-md">
                  <h3 className="text-lg font-bold mb-4">Add Medication Reminder</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Medication Name *</label>
                      <input
                        type="text"
                        value={newMedication.medicationName}
                        onChange={(e) => setNewMedication(prev => ({ ...prev, medicationName: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        placeholder="e.g., Apoquel"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">Dosage</label>
                      <input
                        type="text"
                        value={newMedication.dosage}
                        onChange={(e) => setNewMedication(prev => ({ ...prev, dosage: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        placeholder="e.g., 1 tablet (16mg)"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">Frequency</label>
                      <select
                        value={newMedication.frequency}
                        onChange={(e) => setNewMedication(prev => ({ ...prev, frequency: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                      >
                        <option value="daily">Daily</option>
                        <option value="twice_daily">Twice Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="as_needed">As Needed</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">Reminder Time</label>
                      <input
                        type="time"
                        value={newMedication.times[0]}
                        onChange={(e) => setNewMedication(prev => ({ ...prev, times: [e.target.value] }))}
                        className="w-full p-3 border rounded-lg"
                      />
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-6">
                    <button
                      onClick={() => setShowAddMedication(false)}
                      className="flex-1 p-3 border rounded-lg hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleAddMedication}
                      disabled={!newMedication.medicationName}
                      className="flex-1 p-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Vaccinations Tab */}
        {activeTab === 'vaccinations' && (
          <div className="space-y-4">
            {/* Upcoming Vaccinations */}
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold mb-4">Vaccination Schedule</h3>
              
              {vaccinations.length > 0 ? (
                <div className="space-y-3">
                  {vaccinations.map(vacc => {
                    const isDue = vacc.nextDueDate && vacc.nextDueDate.toDate() <= new Date();
                    const isUpcoming = vacc.nextDueDate && 
                      vacc.nextDueDate.toDate() > new Date() &&
                      vacc.nextDueDate.toDate() <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                    
                    return (
                      <div 
                        key={vacc.id} 
                        className={`p-4 rounded-lg border ${
                          isDue ? 'bg-red-50 border-red-200' :
                          isUpcoming ? 'bg-yellow-50 border-yellow-200' :
                          'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold">{vacc.vaccineName}</h4>
                            <p className="text-sm text-gray-600">
                              Given: {vacc.dateGiven?.toDate().toLocaleDateString('en-IN')}
                            </p>
                            {vacc.nextDueDate && (
                              <p className={`text-sm mt-1 ${isDue ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                                {isDue ? '⚠️ Due now!' : `Next: ${vacc.nextDueDate.toDate().toLocaleDateString('en-IN')}`}
                              </p>
                            )}
                          </div>
                          {isDue && (
                            <Link
                              href="/consultations/book?type=vaccination"
                              className="px-3 py-1 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700"
                            >
                              Book Now
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6">
                  <p className="text-gray-500 mb-4">No vaccination records yet</p>
                  <Link
                    href="/consultations/book?type=vaccination"
                    className="inline-block bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700"
                  >
                    Schedule Vaccination
                  </Link>
                </div>
              )}
            </div>

            {/* Vaccination Info */}
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <h4 className="font-semibold text-blue-900 mb-2">💡 Recommended Vaccinations</h4>
              <div className="text-sm text-blue-800 space-y-1">
                <p><strong>Dogs:</strong> Rabies, DHPP (Distemper, Hepatitis, Parvovirus, Parainfluenza), Leptospirosis</p>
                <p><strong>Cats:</strong> Rabies, FVRCP (Feline Viral Rhinotracheitis, Calicivirus, Panleukopenia)</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
