'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminAuth, db, collection, query, where, orderBy, getDocs, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from '@pet-clinic/firebase';
import type { Post, Comment, CommunityReport, UserBan, LiveStream } from '@pet-clinic/types';

type TabType = 'posts' | 'pending' | 'reports' | 'bans' | 'featured' | 'streams';

export default function CommunityModerationPage() {
  const { adminUser, loading: authLoading } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<TabType>('posts');
  const [posts, setPosts] = useState<Post[]>([]);
  const [pendingPosts, setPendingPosts] = useState<Post[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [bans, setBans] = useState<UserBan[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  // Featured pet of the week
  const [featuredPetId, setFeaturedPetId] = useState('');
  const [featuredPetName, setFeaturedPetName] = useState('');
  const [featuredContent, setFeaturedContent] = useState('');

  // AI post suggestions
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    if (adminUser) {
      fetchData();
    }
  }, [adminUser, activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case 'posts':
          await fetchApprovedPosts();
          break;
        case 'pending':
          await fetchPendingPosts();
          break;
        case 'reports':
          await fetchReports();
          break;
        case 'bans':
          await fetchBans();
          break;
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchApprovedPosts = async () => {
    try {
      const postsQuery = query(
        collection(db, 'posts'),
        where('isApproved', '==', true),
        where('isActive', '==', true)
      );
      const postsSnap = await getDocs(postsQuery);
      const postsData = postsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      // Sort in memory
      postsData.sort((a, b) => {
        const aTime = a.createdAt?.toDate?.() || new Date(0);
        const bTime = b.createdAt?.toDate?.() || new Date(0);
        return bTime.getTime() - aTime.getTime();
      });
      setPosts(postsData);
    } catch (error) {
      console.error('Error fetching posts:', error);
    }
  };

  const fetchPendingPosts = async () => {
    try {
      const postsQuery = query(
        collection(db, 'posts'),
        where('isApproved', '==', false),
        where('isActive', '==', true)
      );
      const postsSnap = await getDocs(postsQuery);
      const postsData = postsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      postsData.sort((a, b) => {
        const aTime = a.createdAt?.toDate?.() || new Date(0);
        const bTime = b.createdAt?.toDate?.() || new Date(0);
        return bTime.getTime() - aTime.getTime();
      });
      setPendingPosts(postsData);
    } catch (error) {
      console.error('Error fetching pending posts:', error);
    }
  };

  const fetchReports = async () => {
    try {
      const reportsQuery = query(
        collection(db, 'communityReports'),
        where('status', '==', 'pending')
      );
      const reportsSnap = await getDocs(reportsQuery);
      setReports(reportsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CommunityReport[]);
    } catch (error) {
      console.error('Error fetching reports:', error);
    }
  };

  const fetchBans = async () => {
    try {
      const bansSnap = await getDocs(collection(db, 'userBans'));
      const bansData = bansSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as UserBan[];
      // Filter to active bans
      const activeBans = bansData.filter(ban => {
        if (ban.liftedAt) return false;
        if (!ban.isPermanent && ban.expiresAt) {
          const expiryDate = ban.expiresAt.toDate ? ban.expiresAt.toDate() : new Date(ban.expiresAt);
          return expiryDate > new Date();
        }
        return true;
      });
      setBans(activeBans);
    } catch (error) {
      console.error('Error fetching bans:', error);
    }
  };

  const handleApprovePost = async (postId: string) => {
    try {
      await updateDoc(doc(db, 'posts', postId), {
        isApproved: true,
        moderatedBy: adminUser?.id,
        moderatedAt: serverTimestamp()
      });
      setPendingPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Error approving post:', error);
    }
  };

  const handleRejectPost = async (postId: string) => {
    const reason = prompt('Reason for rejection:');
    if (!reason) return;
    
    try {
      await updateDoc(doc(db, 'posts', postId), {
        isActive: false,
        isApproved: false,
        flagReason: reason,
        moderatedBy: adminUser?.id,
        moderatedAt: serverTimestamp()
      });
      setPendingPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Error rejecting post:', error);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm('Are you sure you want to delete this post?')) return;
    
    try {
      await updateDoc(doc(db, 'posts', postId), {
        isActive: false,
        moderatedBy: adminUser?.id,
        moderatedAt: serverTimestamp()
      });
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (error) {
      console.error('Error deleting post:', error);
    }
  };

  const handleResolveReport = async (reportId: string, action: 'dismiss' | 'action_taken') => {
    const actionDetails = action === 'action_taken' ? prompt('Describe the action taken:') : '';
    
    try {
      await updateDoc(doc(db, 'communityReports', reportId), {
        status: action === 'dismiss' ? 'dismissed' : 'action_taken',
        actionTaken: actionDetails || null,
        reviewedBy: adminUser?.id,
        reviewedAt: serverTimestamp()
      });
      setReports(prev => prev.filter(r => r.id !== reportId));
    } catch (error) {
      console.error('Error resolving report:', error);
    }
  };

  const handleBanUser = async () => {
    const userId = prompt('Enter user ID to ban:');
    if (!userId) return;
    
    const reason = prompt('Reason for ban:');
    if (!reason) return;
    
    const isPermanent = confirm('Is this a permanent ban?');
    let expiresAt = null;
    
    if (!isPermanent) {
      const days = prompt('Ban duration in days:');
      if (days) {
        const expiry = new Date();
        expiry.setDate(expiry.getDate() + parseInt(days));
        expiresAt = expiry;
      }
    }
    
    try {
      await addDoc(collection(db, 'userBans'), {
        userId,
        reason,
        bannedBy: adminUser?.id,
        isPermanent,
        expiresAt,
        createdAt: serverTimestamp()
      });
      fetchBans();
    } catch (error) {
      console.error('Error banning user:', error);
    }
  };

  const handleUnbanUser = async (banId: string) => {
    if (!confirm('Are you sure you want to unban this user?')) return;
    
    try {
      await updateDoc(doc(db, 'userBans', banId), {
        liftedAt: serverTimestamp(),
        liftedBy: adminUser?.id
      });
      setBans(prev => prev.filter(b => b.id !== banId));
    } catch (error) {
      console.error('Error unbanning user:', error);
    }
  };

  const handleSetFeaturedPet = async () => {
    if (!featuredPetName || !featuredContent) {
      alert('Please fill in all fields');
      return;
    }
    
    try {
      // First, remove any existing featured posts
      const existingFeatured = posts.filter(p => p.type === 'featured' && p.isFeatured);
      for (const post of existingFeatured) {
        await updateDoc(doc(db, 'posts', post.id), {
          isFeatured: false
        });
      }
      
      // Create new featured post
      await addDoc(collection(db, 'posts'), {
        authorId: adminUser?.id,
        authorName: 'S.S Pet Clinic',
        type: 'featured',
        title: `🌟 Pet of the Week: ${featuredPetName}`,
        content: featuredContent,
        petId: featuredPetId || null,
        petName: featuredPetName,
        photos: [],
        videos: [],
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        isActive: true,
        isPinned: true,
        isFeatured: true,
        isApproved: true,
        isFlagged: false,
        isAdminPost: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      alert('Featured pet updated!');
      setFeaturedPetId('');
      setFeaturedPetName('');
      setFeaturedContent('');
    } catch (error) {
      console.error('Error setting featured pet:', error);
    }
  };

  const handleGenerateAISuggestions = async () => {
    setLoadingAI(true);
    try {
      const response = await fetch('/api/ai/community-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      setAiSuggestions(data.suggestions || []);
    } catch (error) {
      console.error('Error generating suggestions:', error);
      // Fallback suggestions
      setAiSuggestions([
        "🐕 5 Tips for Summer Pet Care - Keep your furry friends cool!",
        "🎉 Success Story: Max's recovery journey after his surgery",
        "🍎 Healthy Homemade Treats Your Pets Will Love",
        "💉 Vaccination Schedule Reminder: Is your pet up to date?",
        "🏠 Preparing Your Home for a New Pet: Complete Checklist"
      ]);
    } finally {
      setLoadingAI(false);
    }
  };

  const handleCreateAdminPost = async (suggestion: string) => {
    const content = prompt('Edit or add more content:', suggestion);
    if (!content) return;
    
    try {
      await addDoc(collection(db, 'posts'), {
        authorId: adminUser?.id,
        authorName: 'S.S Pet Clinic',
        type: 'announcement',
        title: content.split('\n')[0],
        content,
        photos: [],
        videos: [],
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        isActive: true,
        isPinned: false,
        isFeatured: false,
        isApproved: true,
        isFlagged: false,
        isAdminPost: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      alert('Post created!');
    } catch (error) {
      console.error('Error creating post:', error);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const getPostTypeLabel = (type: string) => {
    const labels: Record<string, { label: string; color: string }> = {
      moment: { label: '📸 Moment', color: 'bg-pink-100 text-pink-700' },
      help_request: { label: '🆘 Help', color: 'bg-red-100 text-red-700' },
      help_offer: { label: '🤝 Offer', color: 'bg-green-100 text-green-700' },
      adoption: { label: '🏠 Adoption', color: 'bg-blue-100 text-blue-700' },
      mating: { label: '💕 Mating', color: 'bg-purple-100 text-purple-700' },
      lost_pet: { label: '🔍 Lost', color: 'bg-orange-100 text-orange-700' },
      found_pet: { label: '✅ Found', color: 'bg-teal-100 text-teal-700' },
      rescue: { label: '🚑 Rescue', color: 'bg-amber-100 text-amber-700' },
      tip: { label: '💡 Tip', color: 'bg-indigo-100 text-indigo-700' },
      announcement: { label: '📢 Admin', color: 'bg-gray-100 text-gray-700' },
      featured: { label: '⭐ Featured', color: 'bg-yellow-100 text-yellow-700' }
    };
    return labels[type] || { label: type, color: 'bg-gray-100 text-gray-700' };
  };

  const filteredPosts = posts.filter(post => {
    if (filterType !== 'all' && post.type !== filterType) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        post.content?.toLowerCase().includes(query) ||
        post.title?.toLowerCase().includes(query) ||
        post.authorName?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Please sign in as admin</p>
          <Link href="/login" className="text-blue-600 mt-2 block">Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">👥 Community Moderation</h1>
            <p className="text-gray-600">Manage posts, reports, and user bans</p>
          </div>
          <Link
            href="/dashboard"
            className="text-gray-600 hover:text-gray-900"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm mb-6">
          <div className="flex border-b overflow-x-auto">
            {[
              { key: 'posts', label: '📋 All Posts', count: posts.length },
              { key: 'pending', label: '⏳ Pending Approval', count: pendingPosts.length },
              { key: 'reports', label: '🚩 Reports', count: reports.length },
              { key: 'bans', label: '🚫 User Bans', count: bans.length },
              { key: 'featured', label: '⭐ Pet of Week', count: null },
              { key: 'streams', label: '📺 Live Streams', count: null }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as TabType)}
                className={`px-6 py-4 font-medium whitespace-nowrap transition ${
                  activeTab === tab.key
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
                {tab.count !== null && tab.count > 0 && (
                  <span className="ml-2 bg-red-100 text-red-600 px-2 py-0.5 rounded-full text-xs">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* All Posts Tab */}
        {activeTab === 'posts' && (
          <div className="space-y-4">
            {/* Search & Filter */}
            <div className="bg-white rounded-xl p-4 shadow-sm flex gap-4 flex-wrap">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posts..."
                className="flex-1 min-w-[200px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="all">All Types</option>
                <option value="moment">Moments</option>
                <option value="help_request">Help Requests</option>
                <option value="adoption">Adoptions</option>
                <option value="rescue">Rescues</option>
                <option value="lost_pet">Lost Pets</option>
                <option value="found_pet">Found Pets</option>
              </select>
            </div>

            {/* Posts Grid */}
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center">
                <p className="text-gray-500">No posts found</p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredPosts.map(post => (
                  <div key={post.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                    {post.photos?.[0] && (
                      <img
                        src={post.photos[0].url}
                        alt=""
                        className="w-full h-40 object-cover"
                      />
                    )}
                    <div className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getPostTypeLabel(post.type).color}`}>
                          {getPostTypeLabel(post.type).label}
                        </span>
                        {post.isFlagged && (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700">
                            🚩 Flagged
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-gray-900 mb-1">{post.authorName}</p>
                      <p className="text-gray-600 text-sm line-clamp-2">{post.content}</p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                        <span>❤️ {post.likeCount}</span>
                        <span>💬 {post.commentCount}</span>
                        <span>{formatDate(post.createdAt)}</span>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={() => handleDeletePost(post.id)}
                          className="flex-1 py-2 text-red-600 border border-red-200 rounded-lg text-sm hover:bg-red-50"
                        >
                          Delete
                        </button>
                        <Link
                          href={`/community/post/${post.id}`}
                          className="flex-1 py-2 text-blue-600 border border-blue-200 rounded-lg text-sm hover:bg-blue-50 text-center"
                        >
                          View
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pending Approval Tab */}
        {activeTab === 'pending' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              </div>
            ) : pendingPosts.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center">
                <span className="text-4xl">✅</span>
                <p className="text-gray-500 mt-2">No posts pending approval</p>
              </div>
            ) : (
              pendingPosts.map(post => (
                <div key={post.id} className="bg-white rounded-xl shadow-sm p-6">
                  <div className="flex items-start gap-4">
                    {post.photos?.[0] && (
                      <img
                        src={post.photos[0].url}
                        alt=""
                        className="w-32 h-32 object-cover rounded-lg"
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getPostTypeLabel(post.type).color}`}>
                          {getPostTypeLabel(post.type).label}
                        </span>
                      </div>
                      <p className="font-medium text-gray-900">{post.authorName}</p>
                      {post.title && <p className="font-semibold text-lg mt-1">{post.title}</p>}
                      <p className="text-gray-600 mt-2">{post.content}</p>
                      
                      {post.fundraisingDetails && (
                        <div className="mt-3 bg-amber-50 rounded-lg p-3">
                          <p className="text-sm font-medium">Fundraising: ₹{post.fundraisingDetails.targetAmount}</p>
                          <p className="text-sm text-gray-600">{post.fundraisingDetails.rescueDescription}</p>
                        </div>
                      )}
                      
                      <p className="text-sm text-gray-500 mt-2">{formatDate(post.createdAt)}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => handleApprovePost(post.id)}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={() => handleRejectPost(post.id)}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
                      >
                        ✗ Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              </div>
            ) : reports.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center">
                <span className="text-4xl">✅</span>
                <p className="text-gray-500 mt-2">No pending reports</p>
              </div>
            ) : (
              reports.map(report => (
                <div key={report.id} className="bg-white rounded-xl shadow-sm p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">
                        {report.targetType === 'post' ? '📄 Post' : report.targetType === 'comment' ? '💬 Comment' : '👤 User'}
                      </span>
                      <span className="ml-2 text-gray-500 text-sm">{formatDate(report.createdAt)}</span>
                    </div>
                    <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded text-sm">
                      {report.reason}
                    </span>
                  </div>
                  
                  {report.details && (
                    <p className="text-gray-600 mb-4">{report.details}</p>
                  )}
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleResolveReport(report.id, 'dismiss')}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleResolveReport(report.id, 'action_taken')}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                    >
                      Take Action
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* User Bans Tab */}
        {activeTab === 'bans' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={handleBanUser}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                + Ban User
              </button>
            </div>
            
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              </div>
            ) : bans.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center">
                <span className="text-4xl">✅</span>
                <p className="text-gray-500 mt-2">No active bans</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User ID</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Banned On</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {bans.map(ban => (
                      <tr key={ban.id}>
                        <td className="px-6 py-4 text-sm font-mono">{ban.userId}</td>
                        <td className="px-6 py-4 text-sm">{ban.reason}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-xs ${
                            ban.isPermanent ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {ban.isPermanent ? 'Permanent' : 'Temporary'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{formatDate(ban.createdAt)}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => handleUnbanUser(ban.id)}
                            className="text-blue-600 hover:text-blue-700 text-sm"
                          >
                            Unban
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Pet of the Week Tab */}
        {activeTab === 'featured' && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Set Featured Pet */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">⭐ Set Pet of the Week</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pet Name *</label>
                  <input
                    type="text"
                    value={featuredPetName}
                    onChange={(e) => setFeaturedPetName(e.target.value)}
                    placeholder="e.g., Max"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pet ID (optional)</label>
                  <input
                    type="text"
                    value={featuredPetId}
                    onChange={(e) => setFeaturedPetId(e.target.value)}
                    placeholder="From pets collection"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                  <textarea
                    value={featuredContent}
                    onChange={(e) => setFeaturedContent(e.target.value)}
                    placeholder="Why this pet is featured..."
                    rows={4}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg resize-none"
                  />
                </div>
                
                <button
                  onClick={handleSetFeaturedPet}
                  className="w-full py-3 bg-yellow-500 text-white rounded-lg font-medium hover:bg-yellow-600"
                >
                  ⭐ Set as Pet of the Week
                </button>
              </div>
            </div>

            {/* AI Post Suggestions */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">🤖 AI Post Suggestions</h2>
                <button
                  onClick={handleGenerateAISuggestions}
                  disabled={loadingAI}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50"
                >
                  {loadingAI ? 'Generating...' : 'Generate Ideas'}
                </button>
              </div>
              
              {aiSuggestions.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  Click "Generate Ideas" to get AI-powered post suggestions
                </p>
              ) : (
                <div className="space-y-3">
                  {aiSuggestions.map((suggestion, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <p className="flex-1 text-sm text-gray-700">{suggestion}</p>
                      <button
                        onClick={() => handleCreateAdminPost(suggestion)}
                        className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                      >
                        Post
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live Streams Tab */}
        {activeTab === 'streams' && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">📺 Live Streams</h2>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <h3 className="font-medium text-blue-900 mb-2">🐕 Dog Hostel Live Feed</h3>
              <p className="text-sm text-blue-700 mb-3">
                Pet parents can watch their furry friends in the hostel in real-time.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Stream URL (RTMP/HLS)"
                  className="flex-1 px-4 py-2 border border-blue-300 rounded-lg"
                />
                <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                  Start Stream
                </button>
              </div>
            </div>
            
            <div className="text-center py-8 text-gray-500">
              <span className="text-4xl">📺</span>
              <p className="mt-2">No active streams</p>
              <p className="text-sm">Configure a stream URL to start broadcasting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
