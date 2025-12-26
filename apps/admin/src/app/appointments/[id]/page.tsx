'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { 
  useAdminAuth, 
  db,
  doc, 
  getDoc, 
  updateDoc, 
  setDoc,
  Timestamp 
} from '@pet-clinic/firebase';
import type { Appointment, Pet, User, ConsultationRecord, PrescriptionMedication } from '@pet-clinic/types';

export default function AppointmentDetailPage() {
  const { admin, isLoading: authLoading } = useAdminAuth();
  const router = useRouter();
  const params = useParams();
  const appointmentId = params.id as string;

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'notes' | 'prescription'>('details');

  // Consultation notes form
  const [notes, setNotes] = useState({
    history: '',
    examination: '',
    diagnosis: '',
    dietAdvice: '',
    medicineAdvice: '',
    generalAdvice: '',
    followUpRecommended: false,
    followUpDays: 7
  });

  // Prescription form
  const [medications, setMedications] = useState<PrescriptionMedication[]>([]);
  const [newMed, setNewMed] = useState<Partial<PrescriptionMedication>>({
    name: '',
    dosage: '',
    frequency: '',
    duration: '',
    route: 'oral',
    instructions: '',
    reminderEnabled: true
  });

  // AI assistance
  const [aiGenerating, setAiGenerating] = useState(false);

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [admin, authLoading, router]);

  useEffect(() => {
    if (admin && appointmentId) {
      fetchAppointmentDetails();
    }
  }, [admin, appointmentId]);

  const fetchAppointmentDetails = async () => {
    if (!db) {
      console.error('Database not initialized');
      setLoading(false);
      return;
    }
    
    try {
      // Fetch appointment
      const appointmentDoc = await getDoc(doc(db, 'appointments', appointmentId));
      if (!appointmentDoc.exists()) {
        router.push('/appointments');
        return;
      }
      
      const appointmentData = { id: appointmentDoc.id, ...appointmentDoc.data() } as Appointment;
      setAppointment(appointmentData);

      // Fetch pet
      if (appointmentData.petId) {
        const petDoc = await getDoc(doc(db, 'pets', appointmentData.petId));
        if (petDoc.exists()) {
          setPet({ id: petDoc.id, ...petDoc.data() } as Pet);
        }
      }

      // Fetch user
      if (appointmentData.userId) {
        const userDoc = await getDoc(doc(db, 'users', appointmentData.userId));
        if (userDoc.exists()) {
          setUser({ id: userDoc.id, ...userDoc.data() } as User);
        }
      }

      // Fetch existing consultation record
      const recordDoc = await getDoc(doc(db, 'consultation_records', appointmentId));
      if (recordDoc.exists()) {
        const record = recordDoc.data() as ConsultationRecord;
        setNotes({
          history: record.history || '',
          examination: record.examination || '',
          diagnosis: record.diagnosis || '',
          dietAdvice: record.dietAdvice || '',
          medicineAdvice: record.medicineAdvice || '',
          generalAdvice: record.generalAdvice || '',
          followUpRecommended: appointmentData.followUpRecommended || false,
          followUpDays: 7
        });
        if (record.prescription?.medications) {
          setMedications(record.prescription.medications);
        }
      }
    } catch (error) {
      console.error('Error fetching appointment:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (status: string) => {
    if (!appointment || !db) return;

    try {
      await updateDoc(doc(db, 'appointments', appointment.id), {
        status,
        updatedAt: Timestamp.now(),
        ...(status === 'completed' ? { completedAt: Timestamp.now() } : {}),
        ...(status === 'in_progress' ? { startedAt: Timestamp.now() } : {})
      });
      setAppointment({ ...appointment, status: status as any });
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    }
  };

  const addMedication = () => {
    if (!newMed.name || !newMed.dosage) {
      alert('Please enter medication name and dosage');
      return;
    }
    
    setMedications([...medications, newMed as PrescriptionMedication]);
    setNewMed({
      name: '',
      dosage: '',
      frequency: '',
      duration: '',
      route: 'oral',
      instructions: '',
      reminderEnabled: true
    });
  };

  const removeMedication = (index: number) => {
    setMedications(medications.filter((_, i) => i !== index));
  };

  const generateAIAdvice = async () => {
    if (!appointment || !pet) return;

    setAiGenerating(true);
    try {
      const response = await fetch('/api/ai/consultation-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chiefComplaint: appointment.chiefComplaint,
          symptoms: appointment.symptoms,
          petInfo: pet,
          history: notes.history,
          examination: notes.examination,
          diagnosis: notes.diagnosis
        })
      });

      const data = await response.json();
      
      if (data.advice) {
        setNotes({
          ...notes,
          dietAdvice: data.advice.diet || notes.dietAdvice,
          medicineAdvice: data.advice.medicine || notes.medicineAdvice,
          generalAdvice: data.advice.general || notes.generalAdvice
        });
      }
    } catch (error) {
      console.error('Error generating AI advice:', error);
      alert('Failed to generate AI advice');
    } finally {
      setAiGenerating(false);
    }
  };

  const saveConsultationRecord = async () => {
    if (!appointment || !admin || !db) return;

    setSaving(true);
    try {
      const consultationRecord: Partial<ConsultationRecord> = {
        id: appointment.id,
        appointmentId: appointment.id,
        userId: appointment.userId,
        petId: appointment.petId,
        doctorId: admin.id,
        chiefComplaint: appointment.chiefComplaint,
        history: notes.history,
        examination: notes.examination,
        diagnosis: notes.diagnosis,
        dietAdvice: notes.dietAdvice,
        medicineAdvice: notes.medicineAdvice,
        generalAdvice: notes.generalAdvice,
        prescription: medications.length > 0 ? {
          id: `rx_${appointment.id}`,
          consultationId: appointment.id,
          medications,
          validFrom: Timestamp.now(),
          validUntil: Timestamp.fromDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)), // 30 days
          prescribedBy: admin.name || 'Doctor',
          storeLinks: [],
          oneClickPurchaseEnabled: true,
          createdAt: Timestamp.now()
        } : undefined,
        testResults: [],
        consentSigned: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      await setDoc(doc(db, 'consultation_records', appointment.id), consultationRecord);

      // Update appointment
      await updateDoc(doc(db, 'appointments', appointment.id), {
        followUpRecommended: notes.followUpRecommended,
        followUpDate: notes.followUpRecommended 
          ? Timestamp.fromDate(new Date(Date.now() + notes.followUpDays * 24 * 60 * 60 * 1000))
          : null,
        updatedAt: Timestamp.now()
      });

      alert('Consultation record saved successfully!');
    } catch (error) {
      console.error('Error saving consultation record:', error);
      alert('Failed to save consultation record');
    } finally {
      setSaving(false);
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
      case 'pending_payment':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Appointment not found</p>
          <Link href="/appointments" className="text-indigo-600 hover:underline">
            Back to Appointments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/appointments" className="text-gray-600 hover:text-indigo-600">
                ← Back
              </Link>
              <h1 className="text-xl font-bold text-gray-800">Appointment Details</h1>
            </div>
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(appointment.status)}`}>
                {appointment.status.replace('_', ' ')}
              </span>
              
              {appointment.status === 'scheduled' && (
                <button
                  onClick={() => updateStatus('in_progress')}
                  className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600"
                >
                  Start Consultation
                </button>
              )}
              
              {appointment.status === 'in_progress' && (
                <button
                  onClick={() => updateStatus('completed')}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                >
                  Mark Complete
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-3 gap-6">
          {/* Left Column - Patient Info */}
          <div className="space-y-6">
            {/* Pet Card */}
            <div className="bg-white rounded-xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">🐾 Patient</h3>
              <div className="flex items-center gap-4 mb-4">
                <div className="text-5xl">
                  {pet?.category === 'dog' ? '🐕' : pet?.category === 'cat' ? '🐱' : '🐾'}
                </div>
                <div>
                  <div className="text-xl font-semibold text-gray-800">{pet?.name}</div>
                  <div className="text-gray-500">{pet?.breed}</div>
                  <div className="text-sm text-gray-400">
                    {pet?.gender} • {pet?.ageInMonths ? `${Math.floor(pet.ageInMonths / 12)}y ${pet.ageInMonths % 12}m` : 'Age unknown'} • {pet?.currentWeight || 'Weight unknown'}kg
                  </div>
                </div>
              </div>
              <Link
                href={`/pets/${pet?.id}`}
                className="text-indigo-600 text-sm hover:underline"
              >
                View Full Profile →
              </Link>
            </div>

            {/* Owner Card */}
            <div className="bg-white rounded-xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">👤 Owner</h3>
              <div className="space-y-2">
                <div className="font-medium text-gray-800">{user?.name}</div>
                <div className="text-sm text-gray-500">{user?.phone}</div>
                <div className="text-sm text-gray-500">{user?.email}</div>
                <div className="text-sm text-gray-400">{user?.location?.address || user?.location?.city || 'Location not set'}</div>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="text-sm bg-green-100 text-green-700 px-3 py-1 rounded-lg hover:bg-green-200">
                  📞 Call
                </button>
                <button className="text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded-lg hover:bg-blue-200">
                  💬 WhatsApp
                </button>
              </div>
            </div>

            {/* Appointment Info */}
            <div className="bg-white rounded-xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">📅 Appointment</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Date & Time</span>
                  <span className="text-gray-800">{formatDate(appointment.scheduledAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Type</span>
                  <span className="text-gray-800">{appointment.type.replace('_', ' ')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Duration</span>
                  <span className="text-gray-800">{appointment.duration} mins</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment</span>
                  <span className={appointment.paymentStatus === 'paid' ? 'text-green-600' : 'text-amber-600'}>
                    {appointment.paymentStatus === 'paid' ? '✓ Paid' : 'Pending'} - ₹{appointment.amount}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Consultation */}
          <div className="col-span-2 space-y-6">
            {/* Chief Complaint */}
            <div className="bg-white rounded-xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-3">📝 Chief Complaint</h3>
              <p className="text-gray-700">{appointment.chiefComplaint}</p>
              {appointment.symptoms && appointment.symptoms.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {appointment.symptoms.map((symptom, i) => (
                    <span key={i} className="bg-red-50 text-red-700 px-2 py-1 rounded-full text-sm">
                      {symptom}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Tabs */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="flex border-b">
                {['details', 'notes', 'prescription'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={`flex-1 px-4 py-3 text-sm font-medium ${
                      activeTab === tab
                        ? 'bg-indigo-50 text-indigo-600 border-b-2 border-indigo-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {tab === 'details' && '📋 Details'}
                    {tab === 'notes' && '✏️ Clinical Notes'}
                    {tab === 'prescription' && '💊 Prescription'}
                  </button>
                ))}
              </div>

              <div className="p-6">
                {/* Details Tab */}
                {activeTab === 'details' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">History</label>
                      <textarea
                        value={notes.history}
                        onChange={(e) => setNotes({ ...notes, history: e.target.value })}
                        placeholder="Patient history..."
                        rows={3}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Examination Findings</label>
                      <textarea
                        value={notes.examination}
                        onChange={(e) => setNotes({ ...notes, examination: e.target.value })}
                        placeholder="Physical examination findings..."
                        rows={3}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Diagnosis</label>
                      <textarea
                        value={notes.diagnosis}
                        onChange={(e) => setNotes({ ...notes, diagnosis: e.target.value })}
                        placeholder="Diagnosis..."
                        rows={2}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}

                {/* Notes Tab */}
                {activeTab === 'notes' && (
                  <div className="space-y-4">
                    <div className="flex justify-end">
                      <button
                        onClick={generateAIAdvice}
                        disabled={aiGenerating}
                        className="bg-purple-100 text-purple-700 px-4 py-2 rounded-lg hover:bg-purple-200 disabled:opacity-50"
                      >
                        {aiGenerating ? '🔄 Generating...' : '🤖 AI Generate Advice'}
                      </button>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Diet Advice</label>
                      <textarea
                        value={notes.dietAdvice}
                        onChange={(e) => setNotes({ ...notes, dietAdvice: e.target.value })}
                        placeholder="Diet recommendations..."
                        rows={3}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Medicine Advice</label>
                      <textarea
                        value={notes.medicineAdvice}
                        onChange={(e) => setNotes({ ...notes, medicineAdvice: e.target.value })}
                        placeholder="Medication guidance..."
                        rows={3}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">General Advice</label>
                      <textarea
                        value={notes.generalAdvice}
                        onChange={(e) => setNotes({ ...notes, generalAdvice: e.target.value })}
                        placeholder="General care instructions..."
                        rows={3}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    
                    <div className="flex items-center gap-4 pt-4 border-t">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={notes.followUpRecommended}
                          onChange={(e) => setNotes({ ...notes, followUpRecommended: e.target.checked })}
                          className="rounded"
                        />
                        <span className="text-sm text-gray-700">Recommend Follow-up</span>
                      </label>
                      {notes.followUpRecommended && (
                        <select
                          value={notes.followUpDays}
                          onChange={(e) => setNotes({ ...notes, followUpDays: parseInt(e.target.value) })}
                          className="px-3 py-1 border rounded-lg text-sm"
                        >
                          <option value={3}>In 3 days</option>
                          <option value={7}>In 1 week</option>
                          <option value={14}>In 2 weeks</option>
                          <option value={30}>In 1 month</option>
                        </select>
                      )}
                    </div>
                  </div>
                )}

                {/* Prescription Tab */}
                {activeTab === 'prescription' && (
                  <div className="space-y-4">
                    {/* Current medications */}
                    {medications.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-medium text-gray-700">Current Prescription</h4>
                        {medications.map((med, i) => (
                          <div key={i} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                            <div>
                              <div className="font-medium text-gray-800">{med.name}</div>
                              <div className="text-sm text-gray-500">
                                {med.dosage} • {med.frequency} • {med.duration}
                              </div>
                            </div>
                            <button
                              onClick={() => removeMedication(i)}
                              className="text-red-500 hover:text-red-700"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add new medication */}
                    <div className="border rounded-lg p-4">
                      <h4 className="font-medium text-gray-700 mb-3">Add Medication</h4>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={newMed.name}
                          onChange={(e) => setNewMed({ ...newMed, name: e.target.value })}
                          placeholder="Medication name"
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <input
                          type="text"
                          value={newMed.dosage}
                          onChange={(e) => setNewMed({ ...newMed, dosage: e.target.value })}
                          placeholder="Dosage (e.g., 500mg)"
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <input
                          type="text"
                          value={newMed.frequency}
                          onChange={(e) => setNewMed({ ...newMed, frequency: e.target.value })}
                          placeholder="Frequency (e.g., twice daily)"
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <input
                          type="text"
                          value={newMed.duration}
                          onChange={(e) => setNewMed({ ...newMed, duration: e.target.value })}
                          placeholder="Duration (e.g., 7 days)"
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <select
                          value={newMed.route}
                          onChange={(e) => setNewMed({ ...newMed, route: e.target.value })}
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="oral">Oral</option>
                          <option value="topical">Topical</option>
                          <option value="injection">Injection</option>
                          <option value="drops">Drops</option>
                        </select>
                        <input
                          type="text"
                          value={newMed.instructions}
                          onChange={(e) => setNewMed({ ...newMed, instructions: e.target.value })}
                          placeholder="Special instructions"
                          className="px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <button
                        onClick={addMedication}
                        className="mt-3 bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg hover:bg-indigo-200"
                      >
                        + Add Medication
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => router.push('/appointments')}
                className="bg-gray-100 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={saveConsultationRecord}
                disabled={saving}
                className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Consultation Record'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
