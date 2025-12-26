'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAdminAuth, userService } from '@pet-clinic/firebase';
import { searchAI } from '@pet-clinic/ai';
import type { User, UserTag } from '@pet-clinic/types';

type TabType = 'all' | 'guests' | 'online' | 'regular';

export default function UsersPage() {
  const { isAuthenticated, isLoading: authLoading, hasPermission, admin } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    guests: 0,
    online: 0,
    regular: 0,
    adminCreated: 0,
    activeToday: 0,
  });
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSemanticSearch, setIsSemanticSearch] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    interpretation?: string;
    suggestedActions?: string[];
  } | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  // Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Fetch users
  const fetchUsers = useCallback(async (tag?: UserTag) => {
    setLoading(true);
    try {
      const result = await userService.getAllUsers(50, undefined, tag ? { tag } : undefined);
      setUsers(result.users);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const userStats = await userService.getUserStats();
      setStats(userStats);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
      fetchUsers(activeTab === 'all' ? undefined : activeTab as UserTag);
    }
  }, [isAuthenticated, activeTab, fetchUsers, fetchStats]);

  // Handle tab change
  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSearchQuery('');
    setSearchResults(null);
  };

  // Handle simple search
  const handleSimpleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchUsers(activeTab === 'all' ? undefined : activeTab as UserTag);
      return;
    }

    setLoading(true);
    try {
      const results = await userService.searchUsers(searchQuery.trim());
      setUsers(results);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Handle semantic search
  const handleSemanticSearch = async () => {
    if (!searchQuery.trim()) return;

    setSearchLoading(true);
    try {
      const result = await searchAI.parseSearchQuery(searchQuery, 'users');
      setSearchResults({
        interpretation: result.interpretedQuery,
        suggestedActions: result.suggestedRefinements,
      });
      
      // For now, show all users with the interpretation
      // In production, you'd convert criteria to actual Firestore queries
      await fetchUsers();
    } catch (error) {
      console.error('Semantic search error:', error);
    } finally {
      setSearchLoading(false);
    }
  };

  // Handle user tag upgrade
  const handleUpgradeTag = async (userId: string, newTag: UserTag) => {
    try {
      await userService.upgradeUserTag(userId, newTag);
      fetchUsers(activeTab === 'all' ? undefined : activeTab as UserTag);
      fetchStats();
    } catch (error) {
      console.error('Error upgrading user tag:', error);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600 mb-4">Please login to access this page.</p>
          <Link href="/" className="text-primary hover:underline">Go to Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Sidebar - same as main page */}
      <aside className="sidebar fixed top-0 left-0 h-full bg-gray-900 text-white z-40 open">
        <div className="p-4 border-b border-gray-800">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">🐾</span>
            <div>
              <h1 className="font-bold">S.S Pet Clinic</h1>
              <p className="text-xs text-gray-400">Admin Panel</p>
            </div>
          </Link>
        </div>

        <nav className="p-4 space-y-1">
          <Link href="/" className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-gray-800 transition">
            <span>📊</span><span>Dashboard</span>
          </Link>
          <Link href="/users" className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-gray-800">
            <span>👥</span><span>Users</span>
          </Link>
          <Link href="/pets" className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-gray-800 transition">
            <span>🐾</span><span>Pets</span>
          </Link>
          <Link href="/appointments" className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-gray-800 transition">
            <span>📅</span><span>Appointments</span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content p-6">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
            <p className="text-gray-500">Manage registered users and their profiles</p>
          </div>
          {hasPermission('users:write') && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary/90 transition flex items-center gap-2"
            >
              <span>+</span> Add User
            </button>
          )}
        </header>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          <StatCard label="Total Users" value={stats.total} />
          <StatCard label="Guests" value={stats.guests} color="yellow" />
          <StatCard label="Online" value={stats.online} color="blue" />
          <StatCard label="Regular" value={stats.regular} color="green" />
          <StatCard label="Admin Created" value={stats.adminCreated} color="purple" />
          <StatCard label="Active Today" value={stats.activeToday} color="primary" />
        </div>

        {/* Search Section */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (isSemanticSearch ? handleSemanticSearch() : handleSimpleSearch())}
                placeholder={isSemanticSearch ? "Try: 'Guests who spend 5+ minutes weekly'" : "Search by phone or email..."}
                className="w-full px-4 py-2 pl-10 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              />
              <span className="absolute left-3 top-2.5 text-gray-400">🔍</span>
            </div>
            
            <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setIsSemanticSearch(false)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${!isSemanticSearch ? 'bg-white shadow' : ''}`}
              >
                Simple
              </button>
              <button
                onClick={() => setIsSemanticSearch(true)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${isSemanticSearch ? 'bg-white shadow' : ''}`}
              >
                🤖 AI Search
              </button>
            </div>

            <button
              onClick={isSemanticSearch ? handleSemanticSearch : handleSimpleSearch}
              disabled={searchLoading}
              className="bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50"
            >
              {searchLoading ? 'Searching...' : 'Search'}
            </button>
          </div>

          {/* AI Search Results */}
          {isSemanticSearch && searchResults && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm font-medium text-blue-800 mb-2">
                🤖 AI Interpretation: {searchResults.interpretation}
              </p>
              {searchResults.suggestedActions && searchResults.suggestedActions.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {searchResults.suggestedActions.map((action, i) => (
                    <button
                      key={i}
                      onClick={() => setSearchQuery(action)}
                      className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 transition"
                    >
                      {action}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Filters */}
          {isSemanticSearch && (
            <div className="mt-4">
              <p className="text-xs text-gray-500 mb-2">Suggested queries:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  'Guests who spend 5+ minutes weekly',
                  'Users with incomplete profiles',
                  'Inactive for 30 days',
                  'High engagement users',
                ].map((query, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setSearchQuery(query);
                      handleSemanticSearch();
                    }}
                    className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded hover:bg-gray-200 transition"
                  >
                    {query}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-t-xl shadow-sm border-b">
          <div className="flex">
            {[
              { key: 'all', label: 'All Users', count: stats.total },
              { key: 'guests', label: 'Guests', count: stats.guests },
              { key: 'online', label: 'Online Clients', count: stats.online },
              { key: 'regular', label: 'Regular Clients', count: stats.regular },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key as TabType)}
                className={`px-6 py-4 text-sm font-medium border-b-2 transition ${
                  activeTab === tab.key
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white rounded-b-xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">No users found</p>
            </div>
          ) : (
            <table className="data-table w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">User</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Contact</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Tag</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Auth</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Created</th>
                  <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-medium">
                          {user.name?.charAt(0) || '?'}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{user.name || 'No Name'}</p>
                          <p className="text-xs text-gray-500">ID: {user.id.slice(0, 8)}...</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-900">{user.phone}</p>
                      <p className="text-xs text-gray-500">{user.email || 'No email'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <UserTagBadge tag={user.tag} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs">
                          {user.authProvider === 'google' ? '🔵' : user.authProvider === 'phone' ? '📱' : '✉️'}
                        </span>
                        {user.createdByAdmin && (
                          <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                            Admin Created
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="text-primary hover:underline text-sm"
                        >
                          View
                        </button>
                        {hasPermission('users:write') && user.tag !== 'regular' && (
                          <button
                            onClick={() => handleUpgradeTag(user.id, user.tag === 'guest' ? 'online' : 'regular')}
                            className="text-green-600 hover:underline text-sm"
                          >
                            Upgrade
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Create User Modal */}
      {showCreateModal && (
        <CreateUserModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            fetchUsers();
            fetchStats();
          }}
          adminId={admin?.id || ''}
        />
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          hasEditPermission={hasPermission('users:write')}
        />
      )}
    </div>
  );
}

// Stat Card Component
function StatCard({ label, value, color = 'gray' }: { label: string; value: number; color?: string }) {
  const colorClasses: Record<string, string> = {
    gray: 'bg-gray-50 text-gray-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    purple: 'bg-purple-50 text-purple-700',
    primary: 'bg-primary/10 text-primary',
  };

  return (
    <div className={`rounded-xl p-4 ${colorClasses[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs mt-1">{label}</p>
    </div>
  );
}

// User Tag Badge Component
function UserTagBadge({ tag }: { tag: UserTag }) {
  const tagStyles: Record<UserTag, string> = {
    guest: 'bg-yellow-100 text-yellow-700',
    online: 'bg-blue-100 text-blue-700',
    regular: 'bg-green-100 text-green-700',
  };

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${tagStyles[tag]}`}>
      {tag.charAt(0).toUpperCase() + tag.slice(1)}
    </span>
  );
}

// Format date helper
function formatDate(timestamp: { seconds: number; nanoseconds?: number } | undefined): string {
  if (!timestamp) return 'N/A';
  const date = new Date(timestamp.seconds * 1000);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Create User Modal
function CreateUserModal({
  onClose,
  onSuccess,
  adminId,
}: {
  onClose: () => void;
  onSuccess: () => void;
  adminId: string;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ userId: string; magicLinkSent: boolean } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const createResult = await userService.createUserByAdmin(
        {
          name,
          phone,
          email: email || undefined,
          location: city ? { city, latitude: 0, longitude: 0 } : undefined,
        },
        adminId
      );

      setResult(createResult);
    } catch (err) {
      console.error('Error creating user:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to create user. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold">Add New User</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        {result ? (
          <div className="p-6 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-4xl">✓</span>
            </div>
            <h3 className="text-lg font-semibold mb-2">User Created Successfully!</h3>
            <p className="text-gray-600 mb-4">
              {result.magicLinkSent
                ? 'A magic link has been sent to the user\'s email for first-time login.'
                : email 
                  ? 'Magic link could not be sent (check Firebase email auth settings). User can login via phone OTP.'
                  : 'No email provided. User will login via phone OTP.'}
            </p>
            {email && !result.magicLinkSent && (
              <p className="text-xs text-amber-600 bg-amber-50 p-3 rounded-lg mb-4">
                Note: To enable magic links, add your domain to Firebase Console → Authentication → Settings → Authorized domains
              </p>
            )}
            <p className="text-xs text-gray-500 mb-6">User ID: {result.userId}</p>
            <button
              onClick={onSuccess}
              className="w-full bg-primary text-white py-3 rounded-lg font-medium"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number *
              </label>
              <div className="flex">
                <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500">
                  +91
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="flex-1 px-4 py-2 border rounded-r-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  required
                  maxLength={10}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email (optional - for magic link)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                placeholder="e.g., Madurai"
              />
            </div>

            {error && (
              <div className={`text-sm p-3 rounded-lg ${error.includes('already exists') ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'text-red-600'}`}>
                <p>{error}</p>
                {error.includes('already exists') && (
                  <p className="text-xs mt-1 text-amber-600">
                    View the existing user in the Users list to update their details instead.
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !name || phone.length !== 10}
                className="flex-1 bg-primary text-white py-2 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// User Detail Modal
function UserDetailModal({
  user,
  onClose,
  hasEditPermission,
}: {
  user: User;
  onClose: () => void;
  hasEditPermission: boolean;
}) {
  const [activeTab, setActiveTab] = useState<'details' | 'sessions' | 'logs'>('details');
  const [sessions, setSessions] = useState<unknown[]>([]);
  const [logs, setLogs] = useState<unknown[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Fetch sessions and logs when tab changes
  useEffect(() => {
    const fetchData = async () => {
      if (activeTab === 'sessions') {
        setLoadingData(true);
        const userSessions = await userService.getUserSessions(user.id);
        setSessions(userSessions);
        setLoadingData(false);
      } else if (activeTab === 'logs') {
        setLoadingData(true);
        const userLogs = await userService.getUserLoginLogs(user.id);
        setLogs(userLogs);
        setLoadingData(false);
      }
    };

    fetchData();
  }, [activeTab, user.id]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-xl">
              {user.name?.charAt(0) || '?'}
            </div>
            <div>
              <h2 className="text-xl font-bold">{user.name}</h2>
              <UserTagBadge tag={user.tag} />
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          {['details', 'sessions', 'logs'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as 'details' | 'sessions' | 'logs')}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition ${
                activeTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'details' && (
            <div className="space-y-4">
              <DetailRow label="User ID" value={user.id} />
              <DetailRow label="Phone" value={user.phone} />
              <DetailRow label="Email" value={user.email || 'Not provided'} />
              <DetailRow label="Location" value={user.location?.city || 'Not provided'} />
              <DetailRow label="Auth Provider" value={user.authProvider} />
              <DetailRow label="Phone Verified" value={user.phoneVerified ? 'Yes' : 'No'} />
              <DetailRow label="Email Verified" value={user.emailVerified ? 'Yes' : 'No'} />
              <DetailRow label="Referral Code" value={user.referralCode} />
              <DetailRow label="Referral Count" value={String(user.referralCount)} />
              <DetailRow label="Created At" value={formatDate(user.createdAt)} />
              <DetailRow label="Last Login" value={formatDate(user.lastLoginAt)} />
              {user.createdByAdmin && (
                <DetailRow label="Created By Admin" value={user.adminCreatorId || 'Yes'} />
              )}
            </div>
          )}

          {activeTab === 'sessions' && (
            <div>
              {loadingData ? (
                <div className="text-center py-8">Loading sessions...</div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No sessions recorded</div>
              ) : (
                <div className="space-y-2">
                  {sessions.map((session: unknown, i) => {
                    const s = session as { id: string; startedAt: { seconds: number }; isActive: boolean; duration?: number; deviceInfo: { browser?: string; os?: string }; ipAddress: string };
                    return (
                      <div key={i} className="bg-gray-50 rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">
                            {formatDate(s.startedAt)}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded ${s.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {s.isActive ? 'Active' : 'Ended'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Duration: {s.duration ? `${Math.round(s.duration / 60)} min` : 'Ongoing'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {s.deviceInfo?.browser} on {s.deviceInfo?.os} • {s.ipAddress}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div>
              {loadingData ? (
                <div className="text-center py-8">Loading logs...</div>
              ) : logs.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No login logs</div>
              ) : (
                <div className="space-y-2">
                  {logs.map((log: unknown, i) => {
                    const l = log as { id: string; event: string; timestamp: { seconds: number }; ipAddress: string };
                    return (
                      <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                        <div>
                          <span className="text-sm font-medium capitalize">{l.event.replace('_', ' ')}</span>
                          <p className="text-xs text-gray-500">IP: {l.ipAddress}</p>
                        </div>
                        <span className="text-xs text-gray-500">
                          {formatDate(l.timestamp)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-100">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value}</span>
    </div>
  );
}
