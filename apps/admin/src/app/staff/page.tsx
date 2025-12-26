'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminAuth, db } from '@pet-clinic/firebase';
import { 
  collection, 
  query, 
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'doctor' | 'receptionist' | 'groomer' | 'assistant' | 'manager';
  department: string;
  specialization?: string;
  permissions: string[];
  status: 'active' | 'inactive' | 'on_leave';
  joiningDate: Timestamp;
  shifts: ShiftSchedule[];
  createdAt: Timestamp;
}

interface ShiftSchedule {
  day: string;
  startTime: string;
  endTime: string;
  isOff: boolean;
}

const DEFAULT_SHIFTS: ShiftSchedule[] = [
  { day: 'Monday', startTime: '09:00', endTime: '18:00', isOff: false },
  { day: 'Tuesday', startTime: '09:00', endTime: '18:00', isOff: false },
  { day: 'Wednesday', startTime: '09:00', endTime: '18:00', isOff: false },
  { day: 'Thursday', startTime: '09:00', endTime: '18:00', isOff: false },
  { day: 'Friday', startTime: '09:00', endTime: '18:00', isOff: false },
  { day: 'Saturday', startTime: '09:00', endTime: '14:00', isOff: false },
  { day: 'Sunday', startTime: '', endTime: '', isOff: true },
];

const ROLES = [
  { value: 'doctor', label: 'Veterinarian', permissions: ['consultations', 'prescriptions', 'medical_records', 'appointments'] },
  { value: 'receptionist', label: 'Receptionist', permissions: ['appointments', 'users', 'billing'] },
  { value: 'groomer', label: 'Groomer', permissions: ['grooming', 'appointments'] },
  { value: 'assistant', label: 'Veterinary Assistant', permissions: ['medical_records', 'inventory'] },
  { value: 'manager', label: 'Manager', permissions: ['all'] },
];

const PERMISSIONS = [
  'consultations', 'prescriptions', 'medical_records', 'appointments',
  'users', 'billing', 'inventory', 'grooming', 'reports', 'staff', 'settings'
];

export default function StaffManagementPage() {
  const { user, loading: authLoading } = useAdminAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [filterRole, setFilterRole] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'receptionist' as StaffMember['role'],
    department: 'General',
    specialization: '',
    permissions: [] as string[],
    status: 'active' as StaffMember['status'],
    shifts: DEFAULT_SHIFTS
  });

  useEffect(() => {
    if (user) {
      fetchStaff();
    }
  }, [user]);

  const fetchStaff = async () => {
    try {
      const staffQuery = query(collection(db, 'staff'));
      const snapshot = await getDocs(staffQuery);
      const staffData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StaffMember));
      setStaff(staffData);
    } catch (error) {
      console.error('Error fetching staff:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStaff = async () => {
    try {
      await addDoc(collection(db, 'staff'), {
        ...formData,
        joiningDate: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      setShowAddModal(false);
      resetForm();
      fetchStaff();
    } catch (error) {
      console.error('Error adding staff:', error);
    }
  };

  const handleUpdateStaff = async () => {
    if (!selectedStaff) return;
    
    try {
      await updateDoc(doc(db, 'staff', selectedStaff.id), {
        ...formData,
        updatedAt: serverTimestamp()
      });
      
      setShowEditModal(false);
      setSelectedStaff(null);
      resetForm();
      fetchStaff();
    } catch (error) {
      console.error('Error updating staff:', error);
    }
  };

  const handleDeleteStaff = async (staffId: string) => {
    if (!confirm('Are you sure you want to remove this staff member?')) return;
    
    try {
      await deleteDoc(doc(db, 'staff', staffId));
      fetchStaff();
    } catch (error) {
      console.error('Error deleting staff:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      role: 'receptionist',
      department: 'General',
      specialization: '',
      permissions: [],
      status: 'active',
      shifts: DEFAULT_SHIFTS
    });
  };

  const openEditModal = (staffMember: StaffMember) => {
    setSelectedStaff(staffMember);
    setFormData({
      name: staffMember.name,
      email: staffMember.email,
      phone: staffMember.phone,
      role: staffMember.role,
      department: staffMember.department,
      specialization: staffMember.specialization || '',
      permissions: staffMember.permissions,
      status: staffMember.status,
      shifts: staffMember.shifts || DEFAULT_SHIFTS
    });
    setShowEditModal(true);
  };

  const handleRoleChange = (role: string) => {
    const roleConfig = ROLES.find(r => r.value === role);
    setFormData(prev => ({
      ...prev,
      role: role as StaffMember['role'],
      permissions: roleConfig?.permissions.includes('all') ? PERMISSIONS : roleConfig?.permissions || []
    }));
  };

  const togglePermission = (permission: string) => {
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission]
    }));
  };

  const updateShift = (dayIndex: number, field: keyof ShiftSchedule, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      shifts: prev.shifts.map((shift, i) => 
        i === dayIndex ? { ...shift, [field]: value } : shift
      )
    }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'inactive': return 'bg-gray-100 text-gray-800';
      case 'on_leave': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'doctor': return '👨‍⚕️';
      case 'receptionist': return '💁';
      case 'groomer': return '✂️';
      case 'assistant': return '🩺';
      case 'manager': return '👔';
      default: return '👤';
    }
  };

  const filteredStaff = staff.filter(s => {
    const matchesRole = filterRole === 'all' || s.role === filterRole;
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         s.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Staff Management</h1>
              <p className="text-gray-600">Manage clinic staff, roles and schedules</p>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-800">
                ← Dashboard
              </Link>
              <button
                onClick={() => {
                  resetForm();
                  setShowAddModal(true);
                }}
                className="bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700"
              >
                + Add Staff
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4">
        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or email..."
              className="flex-1 min-w-[200px] p-2 border rounded-lg"
            />
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="p-2 border rounded-lg"
            >
              <option value="all">All Roles</option>
              {ROLES.map(role => (
                <option key={role.value} value={role.value}>{role.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-3xl font-bold text-teal-600">{staff.length}</p>
            <p className="text-sm text-gray-600">Total Staff</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-3xl font-bold text-blue-600">{staff.filter(s => s.role === 'doctor').length}</p>
            <p className="text-sm text-gray-600">Veterinarians</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-3xl font-bold text-green-600">{staff.filter(s => s.status === 'active').length}</p>
            <p className="text-sm text-gray-600">Active</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-3xl font-bold text-yellow-600">{staff.filter(s => s.status === 'on_leave').length}</p>
            <p className="text-sm text-gray-600">On Leave</p>
          </div>
          <div className="bg-white rounded-lg shadow p-4">
            <p className="text-3xl font-bold text-purple-600">{staff.filter(s => s.role === 'groomer').length}</p>
            <p className="text-sm text-gray-600">Groomers</p>
          </div>
        </div>

        {/* Staff List */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Staff Member</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Role</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Contact</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Status</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredStaff.map(member => (
                <tr key={member.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{getRoleIcon(member.role)}</span>
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-gray-500">{member.department}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium capitalize">{member.role}</p>
                    {member.specialization && (
                      <p className="text-sm text-gray-500">{member.specialization}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm">{member.email}</p>
                    <p className="text-sm text-gray-500">{member.phone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(member.status)}`}>
                      {member.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditModal(member)}
                        className="text-blue-600 hover:text-blue-800 text-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteStaff(member.id)}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredStaff.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              No staff members found
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h2 className="text-xl font-bold mb-4">
                {showAddModal ? 'Add New Staff Member' : 'Edit Staff Member'}
              </h2>
              
              <div className="grid md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="Dr. John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="john@sspetclinic.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Phone</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="+91 98765 43210"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="w-full p-2 border rounded-lg"
                  >
                    {ROLES.map(role => (
                      <option key={role.value} value={role.value}>{role.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData(prev => ({ ...prev, department: e.target.value }))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="General"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Specialization</label>
                  <input
                    type="text"
                    value={formData.specialization}
                    onChange={(e) => setFormData(prev => ({ ...prev, specialization: e.target.value }))}
                    className="w-full p-2 border rounded-lg"
                    placeholder="e.g., Surgery, Dermatology"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as StaffMember['status'] }))}
                    className="w-full p-2 border rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="on_leave">On Leave</option>
                  </select>
                </div>
              </div>

              {/* Permissions */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Permissions</label>
                <div className="flex flex-wrap gap-2">
                  {PERMISSIONS.map(permission => (
                    <button
                      key={permission}
                      type="button"
                      onClick={() => togglePermission(permission)}
                      className={`px-3 py-1 rounded-full text-sm ${
                        formData.permissions.includes(permission)
                          ? 'bg-teal-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {permission.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shift Schedule */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Shift Schedule</label>
                <div className="space-y-2">
                  {formData.shifts.map((shift, index) => (
                    <div key={shift.day} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                      <span className="w-24 font-medium text-sm">{shift.day}</span>
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={shift.isOff}
                          onChange={(e) => updateShift(index, 'isOff', e.target.checked)}
                        />
                        <span className="text-sm">Off</span>
                      </label>
                      {!shift.isOff && (
                        <>
                          <input
                            type="time"
                            value={shift.startTime}
                            onChange={(e) => updateShift(index, 'startTime', e.target.value)}
                            className="p-1 border rounded text-sm"
                          />
                          <span>to</span>
                          <input
                            type="time"
                            value={shift.endTime}
                            onChange={(e) => updateShift(index, 'endTime', e.target.value)}
                            className="p-1 border rounded text-sm"
                          />
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t">
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setShowEditModal(false);
                    setSelectedStaff(null);
                    resetForm();
                  }}
                  className="flex-1 p-3 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={showAddModal ? handleAddStaff : handleUpdateStaff}
                  disabled={!formData.name || !formData.email}
                  className="flex-1 p-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
                >
                  {showAddModal ? 'Add Staff' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
