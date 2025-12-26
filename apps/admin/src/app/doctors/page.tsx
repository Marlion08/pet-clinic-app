'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  useAdminAuth, 
  db,
  collection, 
  query, 
  getDocs, 
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  Timestamp 
} from '@pet-clinic/firebase';
import type { DoctorSchedule, ClinicHoliday, TimeSlot } from '@pet-clinic/types';

const DEFAULT_SLOTS: TimeSlot[] = [
  { id: '1', startTime: '09:00', endTime: '09:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '2', startTime: '09:30', endTime: '10:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '3', startTime: '10:00', endTime: '10:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '4', startTime: '10:30', endTime: '11:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '5', startTime: '11:00', endTime: '11:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '6', startTime: '11:30', endTime: '12:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '7', startTime: '14:00', endTime: '14:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '8', startTime: '14:30', endTime: '15:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '9', startTime: '15:00', endTime: '15:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '10', startTime: '15:30', endTime: '16:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '11', startTime: '16:00', endTime: '16:30', maxBookings: 2, currentBookings: 0, isAvailable: true },
  { id: '12', startTime: '16:30', endTime: '17:00', maxBookings: 2, currentBookings: 0, isAvailable: true },
];

export default function DoctorsPage() {
  const { admin, isLoading: authLoading } = useAdminAuth();
  const router = useRouter();

  const [doctors, setDoctors] = useState<DoctorSchedule[]>([]);
  const [holidays, setHolidays] = useState<ClinicHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDoctor, setShowAddDoctor] = useState(false);
  const [showAddHoliday, setShowAddHoliday] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<DoctorSchedule | null>(null);

  // New doctor form
  const [newDoctor, setNewDoctor] = useState({
    doctorName: '',
    workingDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    availableFor: ['offline_booking', 'online_video', 'online_voice'] as string[]
  });

  // New holiday form
  const [newHoliday, setNewHoliday] = useState({
    date: '',
    reason: '',
    isFullDay: true
  });

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [admin, authLoading, router]);

  useEffect(() => {
    if (admin) {
      fetchData();
    }
  }, [admin]);

  const fetchData = async () => {
    try {
      // Fetch doctors
      const doctorsSnapshot = await getDocs(collection(db, 'doctor_schedules'));
      const doctorsData = doctorsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as DoctorSchedule[];
      setDoctors(doctorsData);

      // Fetch holidays
      const holidaysSnapshot = await getDocs(collection(db, 'clinic_holidays'));
      const holidaysData = holidaysSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ClinicHoliday[];
      setHolidays(holidaysData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const addDoctor = async () => {
    if (!newDoctor.doctorName.trim() || !admin) {
      alert('Please enter doctor name');
      return;
    }

    try {
      const doctorId = `doc_${Date.now()}`;
      const doctorSchedule: Omit<DoctorSchedule, 'id'> = {
        doctorId,
        doctorName: newDoctor.doctorName.trim(),
        workingDays: newDoctor.workingDays,
        slots: DEFAULT_SLOTS,
        breaks: [],
        holidays: [],
        availableFor: newDoctor.availableFor as any,
        isActive: true,
        updatedAt: Timestamp.now()
      };

      await setDoc(doc(db, 'doctor_schedules', doctorId), doctorSchedule);
      
      setDoctors([...doctors, { id: doctorId, ...doctorSchedule }]);
      setNewDoctor({ doctorName: '', workingDays: [1, 2, 3, 4, 5, 6], availableFor: ['offline_booking', 'online_video', 'online_voice'] });
      setShowAddDoctor(false);
    } catch (error) {
      console.error('Error adding doctor:', error);
      alert('Failed to add doctor');
    }
  };

  const toggleDoctorStatus = async (doctor: DoctorSchedule) => {
    try {
      await updateDoc(doc(db, 'doctor_schedules', doctor.id), {
        isActive: !doctor.isActive,
        updatedAt: Timestamp.now()
      });
      
      setDoctors(doctors.map(d => 
        d.id === doctor.id ? { ...d, isActive: !d.isActive } : d
      ));
    } catch (error) {
      console.error('Error updating doctor:', error);
    }
  };

  const deleteDoctor = async (doctorId: string) => {
    if (!confirm('Are you sure you want to delete this doctor?')) return;

    try {
      await deleteDoc(doc(db, 'doctor_schedules', doctorId));
      setDoctors(doctors.filter(d => d.id !== doctorId));
    } catch (error) {
      console.error('Error deleting doctor:', error);
      alert('Failed to delete doctor');
    }
  };

  const addHoliday = async () => {
    if (!newHoliday.date || !newHoliday.reason.trim() || !admin) {
      alert('Please fill in all fields');
      return;
    }

    try {
      const holidayId = `holiday_${Date.now()}`;
      const holiday: Omit<ClinicHoliday, 'id'> = {
        date: Timestamp.fromDate(new Date(newHoliday.date)),
        reason: newHoliday.reason.trim(),
        isFullDay: newHoliday.isFullDay,
        createdBy: admin.id || 'admin',
        createdAt: Timestamp.now()
      };

      await setDoc(doc(db, 'clinic_holidays', holidayId), holiday);
      
      setHolidays([...holidays, { id: holidayId, ...holiday }]);
      setNewHoliday({ date: '', reason: '', isFullDay: true });
      setShowAddHoliday(false);
    } catch (error) {
      console.error('Error adding holiday:', error);
      alert('Failed to add holiday');
    }
  };

  const deleteHoliday = async (holidayId: string) => {
    if (!confirm('Are you sure you want to remove this holiday?')) return;

    try {
      await deleteDoc(doc(db, 'clinic_holidays', holidayId));
      setHolidays(holidays.filter(h => h.id !== holidayId));
    } catch (error) {
      console.error('Error deleting holiday:', error);
    }
  };

  const getDayName = (day: number) => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[day];
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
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
              <h1 className="text-xl font-bold text-gray-800">👨‍⚕️ Doctor & Schedule Management</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 gap-6">
          {/* Doctors Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">Doctors</h2>
              <button
                onClick={() => setShowAddDoctor(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
              >
                + Add Doctor
              </button>
            </div>

            {/* Add Doctor Modal */}
            {showAddDoctor && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 w-full max-w-md">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">Add New Doctor</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Doctor Name</label>
                      <input
                        type="text"
                        value={newDoctor.doctorName}
                        onChange={(e) => setNewDoctor({ ...newDoctor, doctorName: e.target.value })}
                        placeholder="Dr. John Smith"
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Working Days</label>
                      <div className="flex flex-wrap gap-2">
                        {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              const days = newDoctor.workingDays.includes(day)
                                ? newDoctor.workingDays.filter(d => d !== day)
                                : [...newDoctor.workingDays, day];
                              setNewDoctor({ ...newDoctor, workingDays: days });
                            }}
                            className={`px-3 py-1 rounded-lg text-sm ${
                              newDoctor.workingDays.includes(day)
                                ? 'bg-indigo-600 text-white'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {getDayName(day)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Available For</label>
                      <div className="space-y-2">
                        {[
                          { value: 'offline_booking', label: '🏥 Clinic Visits' },
                          { value: 'online_video', label: '📹 Video Calls' },
                          { value: 'online_voice', label: '📞 Voice Calls' }
                        ].map((type) => (
                          <label key={type.value} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={newDoctor.availableFor.includes(type.value)}
                              onChange={(e) => {
                                const types = e.target.checked
                                  ? [...newDoctor.availableFor, type.value]
                                  : newDoctor.availableFor.filter(t => t !== type.value);
                                setNewDoctor({ ...newDoctor, availableFor: types });
                              }}
                              className="rounded"
                            />
                            <span className="text-sm text-gray-700">{type.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-6">
                    <button
                      onClick={() => setShowAddDoctor(false)}
                      className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={addDoctor}
                      className="flex-1 bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700"
                    >
                      Add Doctor
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Doctors List */}
            <div className="space-y-4">
              {doctors.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center">
                  <p className="text-gray-500">No doctors added yet</p>
                </div>
              ) : (
                doctors.map((doctor) => (
                  <div key={doctor.id} className="bg-white rounded-xl p-4 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">👨‍⚕️</span>
                          <div>
                            <h3 className="font-semibold text-gray-800">Dr. {doctor.doctorName}</h3>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              doctor.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                            }`}>
                              {doctor.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {doctor.workingDays?.map((day) => (
                            <span key={day} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              {getDayName(day)}
                            </span>
                          ))}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {doctor.availableFor?.map((type) => (
                            <span key={type} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded">
                              {type === 'offline_booking' ? '🏥' : type === 'online_video' ? '📹' : '📞'}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => toggleDoctorStatus(doctor)}
                          className={`text-sm px-3 py-1 rounded-lg ${
                            doctor.isActive
                              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >
                          {doctor.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          onClick={() => deleteDoctor(doctor.id)}
                          className="text-sm bg-red-100 text-red-700 px-3 py-1 rounded-lg hover:bg-red-200"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Holidays Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800">Clinic Holidays</h2>
              <button
                onClick={() => setShowAddHoliday(true)}
                className="bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700"
              >
                + Add Holiday
              </button>
            </div>

            {/* Add Holiday Modal */}
            {showAddHoliday && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-xl p-6 w-full max-w-md">
                  <h3 className="text-lg font-semibold text-gray-800 mb-4">Add Holiday</h3>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                      <input
                        type="date"
                        value={newHoliday.date}
                        onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                      <input
                        type="text"
                        value={newHoliday.reason}
                        onChange={(e) => setNewHoliday({ ...newHoliday, reason: e.target.value })}
                        placeholder="e.g., Pongal, Diwali, Staff Training"
                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>

                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newHoliday.isFullDay}
                        onChange={(e) => setNewHoliday({ ...newHoliday, isFullDay: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm text-gray-700">Full day closure</span>
                    </label>
                  </div>

                  <div className="flex gap-3 mt-6">
                    <button
                      onClick={() => setShowAddHoliday(false)}
                      className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={addHoliday}
                      className="flex-1 bg-amber-600 text-white py-2 rounded-lg hover:bg-amber-700"
                    >
                      Add Holiday
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Holidays List */}
            <div className="space-y-3">
              {holidays.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center">
                  <p className="text-gray-500">No holidays scheduled</p>
                </div>
              ) : (
                holidays
                  .sort((a, b) => {
                    const dateATs = a.date as { toDate?: () => Date; seconds?: number } | undefined;
                    const dateBTs = b.date as { toDate?: () => Date; seconds?: number } | undefined;
                    const dateA = dateATs?.toDate?.() || (dateATs?.seconds ? new Date(dateATs.seconds * 1000) : new Date());
                    const dateB = dateBTs?.toDate?.() || (dateBTs?.seconds ? new Date(dateBTs.seconds * 1000) : new Date());
                    return dateA.getTime() - dateB.getTime();
                  })
                  .map((holiday) => (
                    <div key={holiday.id} className="bg-white rounded-xl p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">📅</span>
                          <div>
                            <div className="font-medium text-gray-800">{holiday.reason}</div>
                            <div className="text-sm text-gray-500">{formatDate(holiday.date)}</div>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteHoliday(holiday.id)}
                          className="text-red-500 hover:text-red-700"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>

            {/* Quick Actions */}
            <div className="mt-6 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-4">
              <h3 className="font-medium text-gray-800 mb-3">Quick Add Holidays</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  { name: 'Pongal', date: '2026-01-14' },
                  { name: 'Republic Day', date: '2026-01-26' },
                  { name: 'Diwali', date: '2025-10-20' },
                  { name: 'Christmas', date: '2025-12-25' }
                ].map((h) => (
                  <button
                    key={h.name}
                    onClick={() => setNewHoliday({ ...newHoliday, date: h.date, reason: h.name })}
                    className="text-sm bg-white px-3 py-1 rounded-full text-amber-700 hover:bg-amber-100"
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
