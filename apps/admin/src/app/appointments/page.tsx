'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  useAdminAuth, 
  db, 
  collection, 
  query, 
  orderBy, 
  getDocs, 
  doc,
  updateDoc,
  where,
  Timestamp,
  getDoc
} from '@pet-clinic/firebase';
import type { Appointment, Pet, User } from '@pet-clinic/types';

type FilterStatus = 'all' | 'scheduled' | 'completed' | 'cancelled' | 'pending_payment';
type ViewMode = 'list' | 'calendar';

export default function AdminAppointmentsPage() {
  const { admin, isLoading: authLoading } = useAdminAuth();
  const router = useRouter();
  
  const [appointments, setAppointments] = useState<(Appointment & { pet?: Pet; user?: User })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterDate, setFilterDate] = useState<string>(new Date().toISOString().split('T')[0] || '');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [admin, authLoading, router]);

  useEffect(() => {
    if (admin) {
      fetchAppointments();
    }
  }, [admin, filterDate]);

  const fetchAppointments = async () => {
    if (!db) {
      console.error('Database not initialized');
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      
      // Fetch all appointments
      const appointmentsQuery = query(
        collection(db, 'appointments'),
        orderBy('scheduledAt', 'desc')
      );
      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      
      const appointmentsData = await Promise.all(
        appointmentsSnapshot.docs.map(async (docSnapshot) => {
          const appointment = { id: docSnapshot.id, ...docSnapshot.data() } as Appointment;
          const dbRef = db!; // db is verified non-null at function start
          
          // Fetch pet details
          let pet: Pet | undefined;
          if (appointment.petId) {
            const petDoc = await getDoc(doc(dbRef, 'pets', appointment.petId));
            if (petDoc.exists()) {
              pet = { id: petDoc.id, ...petDoc.data() } as Pet;
            }
          }
          
          // Fetch user details
          let user: User | undefined;
          if (appointment.userId) {
            const userDoc = await getDoc(doc(dbRef, 'users', appointment.userId));
            if (userDoc.exists()) {
              user = { id: userDoc.id, ...userDoc.data() } as User;
            }
          }
          
          return { ...appointment, pet, user };
        })
      );
      
      setAppointments(appointmentsData);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateAppointmentStatus = async (appointmentId: string, status: string) => {
    if (!db) return;
    
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), {
        status,
        updatedAt: Timestamp.now(),
        ...(status === 'completed' ? { completedAt: Timestamp.now() } : {})
      });
      
      // Update local state
      setAppointments(appointments.map(apt => 
        apt.id === appointmentId ? { ...apt, status: status as any } : apt
      ));
    } catch (error) {
      console.error('Error updating appointment:', error);
      alert('Failed to update appointment');
    }
  };

  const sendReminder = async (appointment: Appointment & { user?: User }) => {
    if (!appointment.user) {
      alert('User information not available');
      return;
    }
    
    // In production, this would send SMS/WhatsApp/Email
    alert(`Reminder would be sent to ${appointment.user.name} at ${appointment.user.phone || appointment.user.email}`);
  };

  const filteredAppointments = appointments.filter(apt => {
    // Status filter
    if (filterStatus !== 'all' && apt.status !== filterStatus) return false;
    
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesPet = apt.pet?.name?.toLowerCase().includes(query);
      const matchesUser = apt.user?.name?.toLowerCase().includes(query);
      const matchesComplaint = apt.chiefComplaint?.toLowerCase().includes(query);
      if (!matchesPet && !matchesUser && !matchesComplaint) return false;
    }
    
    return true;
  });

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

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'ai': return '🤖';
      case 'online_video': return '📹';
      case 'online_voice': return '📞';
      case 'offline_booking': return '🏥';
      case 'offline_walkin': return '🚶';
      default: return '📅';
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Stats
  const todayAppointments = appointments.filter(apt => {
    const scheduledAt = apt.scheduledAt as { toDate?: () => Date; seconds?: number } | undefined;
    const aptDate = scheduledAt?.toDate?.() || (scheduledAt?.seconds ? new Date(scheduledAt.seconds * 1000) : null);
    if (!aptDate) return false;
    const today = new Date();
    return aptDate.toDateString() === today.toDateString();
  });

  const stats = {
    total: todayAppointments.length,
    scheduled: todayAppointments.filter(a => a.status === 'scheduled' || a.status === 'confirmed').length,
    completed: todayAppointments.filter(a => a.status === 'completed').length,
    pending: todayAppointments.filter(a => a.status === 'pending_payment').length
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
              <Link href="/users" className="text-gray-600 hover:text-indigo-600">
                ← Dashboard
              </Link>
              <h1 className="text-xl font-bold text-gray-800">📅 Appointments</h1>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/doctors"
                className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200"
              >
                👨‍⚕️ Manage Doctors
              </Link>
              <Link
                href="/appointments/calendar"
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
              >
                📆 Calendar View
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-gray-800">{stats.total}</div>
            <div className="text-sm text-gray-500">Today's Appointments</div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-blue-600">{stats.scheduled}</div>
            <div className="text-sm text-gray-500">Scheduled</div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-green-600">{stats.completed}</div>
            <div className="text-sm text-gray-500">Completed</div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <div className="text-3xl font-bold text-amber-600">{stats.pending}</div>
            <div className="text-sm text-gray-500">Pending Payment</div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by pet name, owner, or complaint..."
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
              className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Status</option>
              <option value="scheduled">Scheduled</option>
              <option value="pending_payment">Pending Payment</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <button
              onClick={fetchAppointments}
              className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200"
            >
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Appointments List */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Time</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Pet / Owner</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Type</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Chief Complaint</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">
                    No appointments found
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appointment) => (
                  <tr key={appointment.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-800">
                        {formatDate(appointment.scheduledAt)}
                      </div>
                      <div className="text-xs text-gray-500">{appointment.duration} mins</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">
                          {appointment.pet?.category === 'dog' ? '🐕' : 
                           appointment.pet?.category === 'cat' ? '🐱' : '🐾'}
                        </span>
                        <div>
                          <div className="font-medium text-gray-800">
                            {appointment.pet?.name || 'Unknown Pet'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {appointment.user?.name || 'Unknown Owner'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xl" title={appointment.type}>
                        {getTypeIcon(appointment.type)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-700 max-w-xs truncate">
                        {appointment.chiefComplaint}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                        {appointment.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/appointments/${appointment.id}`}
                          className="text-indigo-600 hover:text-indigo-800 text-sm"
                        >
                          View
                        </Link>
                        
                        {(appointment.status === 'scheduled' || appointment.status === 'confirmed') && (
                          <>
                            <button
                              onClick={() => updateAppointmentStatus(appointment.id, 'completed')}
                              className="text-green-600 hover:text-green-800 text-sm"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => updateAppointmentStatus(appointment.id, 'no_show')}
                              className="text-red-600 hover:text-red-800 text-sm"
                            >
                              No Show
                            </button>
                          </>
                        )}
                        
                        {appointment.status === 'scheduled' && (
                          <button
                            onClick={() => sendReminder(appointment)}
                            className="text-amber-600 hover:text-amber-800 text-sm"
                          >
                            Remind
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Semantic Search Section */}
        <div className="mt-6 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6">
          <h3 className="font-semibold text-gray-800 mb-3">🔍 AI-Powered Insights</h3>
          <p className="text-gray-600 text-sm mb-4">
            Search through consultation history using natural language queries.
          </p>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder='e.g., "Show all skin allergy cases from last month" or "Successful treatments for parvo"'
              className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700">
              Search
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            <button className="text-sm bg-white px-3 py-1 rounded-full text-purple-600 hover:bg-purple-100">
              Success stories
            </button>
            <button className="text-sm bg-white px-3 py-1 rounded-full text-purple-600 hover:bg-purple-100">
              Pending follow-ups
            </button>
            <button className="text-sm bg-white px-3 py-1 rounded-full text-purple-600 hover:bg-purple-100">
              Feedback trends
            </button>
            <button className="text-sm bg-white px-3 py-1 rounded-full text-purple-600 hover:bg-purple-100">
              Common conditions this week
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
