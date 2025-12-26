'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth, db, collection, query, where, orderBy, getDocs, doc, updateDoc, addDoc, deleteDoc, serverTimestamp, Timestamp } from '@pet-clinic/firebase';
import type { Post, Pet, LiveStream } from '@pet-clinic/types';

type FilterType = 'all' | 'moments' | 'help' | 'adoption' | 'rescue' | 'lost_found';

export default function CommunityPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [featuredPet, setFeaturedPet] = useState<Post | null>(null);
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchCommunityData();
  }, [filter, user]);

  const fetchCommunityData = async () => {
    try {
      setLoading(true);
      
      // Build query based on filter
      let postsQuery;
      const postsRef = collection(db, 'posts');
      
      if (filter === 'all') {
        postsQuery = query(
          postsRef,
          where('isActive', '==', true),
          where('isApproved', '==', true),
          orderBy('createdAt', 'desc')
        );
      } else {
        const typeMap: Record<FilterType, string[]> = {
          all: [],
          moments: ['moment'],
          help: ['help_request', 'help_offer'],
          adoption: ['adoption', 'mating'],
          rescue: ['rescue'],
          lost_found: ['lost_pet', 'found_pet']
        };
        
        postsQuery = query(
          postsRef,
          where('isActive', '==', true),
          where('isApproved', '==', true),
          where('type', 'in', typeMap[filter]),
          orderBy('createdAt', 'desc')
        );
      }

      const postsSnap = await getDocs(postsQuery);
      const postsData = postsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      
      // Separate featured post
      const featured = postsData.find(p => p.isFeatured && p.type === 'featured');
      const regularPosts = postsData.filter(p => !p.isFeatured || p.type !== 'featured');
      
      setFeaturedPet(featured || null);
      setPosts(regularPosts);

      // Fetch user's liked posts
      if (user) {
        const likesQuery = query(
          collection(db, 'likes'),
          where('userId', '==', user.uid),
          where('targetType', '==', 'post')
        );
        const likesSnap = await getDocs(likesQuery);
        const likedIds = new Set(likesSnap.docs.map(doc => doc.data().targetId));
        setLikedPosts(likedIds);
      }

      // Fetch live streams
      const streamsQuery = query(
        collection(db, 'liveStreams'),
        where('isLive', '==', true)
      );
      const streamsSnap = await getDocs(streamsQuery);
      setLiveStreams(streamsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as LiveStream[]);

    } catch (error) {
      console.error('Error fetching community data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!user) return;

    try {
      const isLiked = likedPosts.has(postId);
      const postRef = doc(db, 'posts', postId);
      const post = posts.find(p => p.id === postId);
      
      if (isLiked) {
        // Unlike
        const likesQuery = query(
          collection(db, 'likes'),
          where('userId', '==', user.uid),
          where('targetId', '==', postId),
          where('targetType', '==', 'post')
        );
        const likesSnap = await getDocs(likesQuery);
        if (!likesSnap.empty) {
          await deleteDoc(likesSnap.docs[0].ref);
        }
        await updateDoc(postRef, {
          likeCount: Math.max(0, (post?.likeCount || 1) - 1)
        });
        setLikedPosts(prev => {
          const next = new Set(prev);
          next.delete(postId);
          return next;
        });
      } else {
        // Like
        await addDoc(collection(db, 'likes'), {
          userId: user.uid,
          targetId: postId,
          targetType: 'post',
          createdAt: serverTimestamp()
        });
        await updateDoc(postRef, {
          likeCount: (post?.likeCount || 0) + 1
        });
        setLikedPosts(prev => new Set(prev).add(postId));
      }

      // Update local state
      setPosts(prev => prev.map(p => 
        p.id === postId 
          ? { ...p, likeCount: isLiked ? Math.max(0, p.likeCount - 1) : p.likeCount + 1 }
          : p
      ));
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const getPostTypeLabel = (type: Post['type']) => {
    const labels: Record<Post['type'], { label: string; color: string }> = {
      moment: { label: '📸 Moment', color: 'bg-pink-100 text-pink-700' },
      help_request: { label: '🆘 Help Needed', color: 'bg-red-100 text-red-700' },
      help_offer: { label: '🤝 Offering Help', color: 'bg-green-100 text-green-700' },
      adoption: { label: '🏠 Adoption', color: 'bg-blue-100 text-blue-700' },
      mating: { label: '💕 Mating', color: 'bg-purple-100 text-purple-700' },
      lost_pet: { label: '🔍 Lost Pet', color: 'bg-orange-100 text-orange-700' },
      found_pet: { label: '✅ Found Pet', color: 'bg-teal-100 text-teal-700' },
      rescue: { label: '🚑 Rescue', color: 'bg-amber-100 text-amber-700' },
      tip: { label: '💡 Tip', color: 'bg-indigo-100 text-indigo-700' },
      announcement: { label: '📢 Announcement', color: 'bg-gray-100 text-gray-700' },
      featured: { label: '⭐ Featured', color: 'bg-yellow-100 text-yellow-700' }
    };
    return labels[type] || { label: type, color: 'bg-gray-100 text-gray-700' };
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-gray-900">🐾 Community</h1>
            <Link
              href="/community/create"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
            >
              + Post
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* Live Streams Banner */}
        {liveStreams.length > 0 && (
          <div className="bg-gradient-to-r from-red-500 to-pink-500 rounded-xl p-4 text-white">
            <div className="flex items-center gap-2 mb-2">
              <span className="animate-pulse">🔴</span>
              <span className="font-bold">LIVE NOW</span>
            </div>
            {liveStreams.map(stream => (
              <Link
                key={stream.id}
                href={`/community/live/${stream.id}`}
                className="block bg-white/20 rounded-lg p-3 hover:bg-white/30 transition"
              >
                <p className="font-medium">{stream.title}</p>
                <p className="text-sm opacity-90">{stream.viewerCount} watching</p>
              </Link>
            ))}
          </div>
        )}

        {/* Pet of the Week */}
        {featuredPet && (
          <div className="bg-gradient-to-r from-yellow-400 to-orange-400 rounded-xl p-4 text-white">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">⭐</span>
              <span className="font-bold text-lg">Pet of the Week</span>
            </div>
            <Link href={`/community/post/${featuredPet.id}`} className="block">
              <div className="flex items-center gap-4">
                {featuredPet.photos?.[0] && (
                  <img
                    src={featuredPet.photos[0].url}
                    alt={featuredPet.petName || 'Featured pet'}
                    className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg"
                  />
                )}
                <div>
                  <p className="font-bold text-xl">{featuredPet.petName || 'Featured Pet'}</p>
                  <p className="text-sm opacity-90">{featuredPet.content?.substring(0, 60)}...</p>
                  <p className="text-xs mt-1 opacity-75">🎁 Special gifts from our store!</p>
                </div>
              </div>
            </Link>
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {[
            { key: 'all', label: '🌟 All' },
            { key: 'moments', label: '📸 Moments' },
            { key: 'help', label: '🤝 Help' },
            { key: 'adoption', label: '🏠 Adopt' },
            { key: 'rescue', label: '🚑 Rescue' },
            { key: 'lost_found', label: '🔍 Lost/Found' }
          ].map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key as FilterType)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
                filter === f.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-2">
          <Link
            href="/community/create?type=lost_pet"
            className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-center hover:bg-orange-100 transition"
          >
            <span className="text-2xl">🔍</span>
            <p className="text-xs font-medium text-orange-700 mt-1">Report Lost</p>
          </Link>
          <Link
            href="/community/create?type=adoption"
            className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center hover:bg-blue-100 transition"
          >
            <span className="text-2xl">🏠</span>
            <p className="text-xs font-medium text-blue-700 mt-1">Adopt/Rehome</p>
          </Link>
          <Link
            href="/community/create?type=rescue"
            className="bg-red-50 border border-red-200 rounded-xl p-3 text-center hover:bg-red-100 transition"
          >
            <span className="text-2xl">🚑</span>
            <p className="text-xs font-medium text-red-700 mt-1">Start Rescue</p>
          </Link>
        </div>

        {/* Posts Feed */}
        <div className="space-y-4">
          {posts.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center">
              <span className="text-4xl">📝</span>
              <p className="text-gray-500 mt-2">No posts yet. Be the first to share!</p>
              <Link
                href="/community/create"
                className="inline-block mt-4 text-blue-600 font-medium hover:text-blue-700"
              >
                Create a post →
              </Link>
            </div>
          ) : (
            posts.map(post => (
              <div key={post.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                {/* Post Header */}
                <div className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold">
                    {post.authorPhoto ? (
                      <img src={post.authorPhoto} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      post.authorName?.charAt(0) || '?'
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{post.authorName}</p>
                    <p className="text-xs text-gray-500">{formatDate(post.createdAt)}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getPostTypeLabel(post.type).color}`}>
                    {getPostTypeLabel(post.type).label}
                  </span>
                </div>

                {/* Post Content */}
                <Link href={`/community/post/${post.id}`}>
                  {post.title && (
                    <h3 className="px-4 font-semibold text-gray-900 mb-2">{post.title}</h3>
                  )}
                  <p className="px-4 text-gray-700 text-sm line-clamp-3">{post.content}</p>
                  
                  {/* Post Image */}
                  {post.photos && post.photos.length > 0 && (
                    <div className="mt-3">
                      <img
                        src={post.photos[0].url}
                        alt=""
                        className="w-full h-64 object-cover"
                      />
                      {post.photos.length > 1 && (
                        <p className="text-center text-xs text-gray-500 py-1">
                          +{post.photos.length - 1} more photos
                        </p>
                      )}
                    </div>
                  )}

                  {/* Fundraising Progress */}
                  {post.fundraisingDetails && (
                    <div className="mx-4 mt-3 bg-green-50 rounded-lg p-3">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-green-700 font-medium">
                          ₹{post.fundraisingDetails.raisedAmount.toLocaleString()} raised
                        </span>
                        <span className="text-gray-500">
                          of ₹{post.fundraisingDetails.targetAmount.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full bg-green-200 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full"
                          style={{
                            width: `${Math.min(100, (post.fundraisingDetails.raisedAmount / post.fundraisingDetails.targetAmount) * 100)}%`
                          }}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {post.fundraisingDetails.donorCount} donors • Redeemable at clinic only
                      </p>
                    </div>
                  )}

                  {/* Adoption Details */}
                  {post.adoptionDetails && (
                    <div className="mx-4 mt-3 bg-blue-50 rounded-lg p-3">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-gray-500">Type:</span>{' '}
                          <span className="font-medium">{post.adoptionDetails.petCategory}</span>
                        </div>
                        {post.adoptionDetails.breed && (
                          <div>
                            <span className="text-gray-500">Breed:</span>{' '}
                            <span className="font-medium">{post.adoptionDetails.breed}</span>
                          </div>
                        )}
                        {post.adoptionDetails.age && (
                          <div>
                            <span className="text-gray-500">Age:</span>{' '}
                            <span className="font-medium">{post.adoptionDetails.age}</span>
                          </div>
                        )}
                        <div>
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            post.adoptionDetails.status === 'available' 
                              ? 'bg-green-100 text-green-700' 
                              : 'bg-gray-100 text-gray-700'
                          }`}>
                            {post.adoptionDetails.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </Link>

                {/* Post Actions */}
                <div className="p-4 flex items-center gap-6 border-t mt-3">
                  <button
                    onClick={() => handleLike(post.id)}
                    className={`flex items-center gap-1 ${
                      likedPosts.has(post.id) ? 'text-red-500' : 'text-gray-500'
                    } hover:text-red-500 transition`}
                  >
                    <span>{likedPosts.has(post.id) ? '❤️' : '🤍'}</span>
                    <span className="text-sm">{post.likeCount}</span>
                  </button>
                  <Link
                    href={`/community/post/${post.id}`}
                    className="flex items-center gap-1 text-gray-500 hover:text-blue-500 transition"
                  >
                    <span>💬</span>
                    <span className="text-sm">{post.commentCount}</span>
                  </Link>
                  <button className="flex items-center gap-1 text-gray-500 hover:text-green-500 transition">
                    <span>↗️</span>
                    <span className="text-sm">Share</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t">
        <div className="max-w-lg mx-auto flex justify-around py-2">
          <Link href="/dashboard" className="flex flex-col items-center p-2 text-gray-500">
            <span>🏠</span>
            <span className="text-xs">Home</span>
          </Link>
          <Link href="/store" className="flex flex-col items-center p-2 text-gray-500">
            <span>🛒</span>
            <span className="text-xs">Store</span>
          </Link>
          <Link href="/community" className="flex flex-col items-center p-2 text-blue-600">
            <span>👥</span>
            <span className="text-xs font-medium">Community</span>
          </Link>
          <Link href="/consultations" className="flex flex-col items-center p-2 text-gray-500">
            <span>💬</span>
            <span className="text-xs">Consult</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
