'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy, serverTimestamp } from '@pet-clinic/firebase';
import type { Post, Comment } from '@pet-clinic/types';

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, userData } = useAuth();
  const postId = params.id as string;

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [liked, setLiked] = useState(false);
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [donationAmount, setDonationAmount] = useState('');

  useEffect(() => {
    if (postId) {
      fetchPost();
      fetchComments();
      if (user) checkIfLiked();
    }
  }, [postId, user]);

  const fetchPost = async () => {
    try {
      const postDoc = await getDoc(doc(db, 'posts', postId));
      if (postDoc.exists()) {
        setPost({ id: postDoc.id, ...postDoc.data() } as Post);
      }
    } catch (error) {
      console.error('Error fetching post:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const commentsQuery = query(
        collection(db, 'comments'),
        where('postId', '==', postId),
        where('isApproved', '==', true),
        orderBy('createdAt', 'asc')
      );
      const commentsSnap = await getDocs(commentsQuery);
      setComments(commentsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Comment[]);
    } catch (error) {
      console.error('Error fetching comments:', error);
      // Fallback without orderBy if index doesn't exist
      try {
        const commentsQuery = query(
          collection(db, 'comments'),
          where('postId', '==', postId),
          where('isApproved', '==', true)
        );
        const commentsSnap = await getDocs(commentsQuery);
        const commentsData = commentsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Comment[];
        // Sort in memory
        commentsData.sort((a, b) => {
          const aTime = a.createdAt?.toDate?.() || new Date(0);
          const bTime = b.createdAt?.toDate?.() || new Date(0);
          return aTime.getTime() - bTime.getTime();
        });
        setComments(commentsData);
      } catch (fallbackError) {
        console.error('Fallback error:', fallbackError);
      }
    }
  };

  const checkIfLiked = async () => {
    if (!user) return;
    try {
      const likesQuery = query(
        collection(db, 'likes'),
        where('userId', '==', user.uid),
        where('targetId', '==', postId),
        where('targetType', '==', 'post')
      );
      const likesSnap = await getDocs(likesQuery);
      setLiked(!likesSnap.empty);
    } catch (error) {
      console.error('Error checking like status:', error);
    }
  };

  const handleLike = async () => {
    if (!user || !post) return;

    try {
      if (liked) {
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
        await updateDoc(doc(db, 'posts', postId), {
          likeCount: Math.max(0, post.likeCount - 1)
        });
        setPost(prev => prev ? { ...prev, likeCount: Math.max(0, prev.likeCount - 1) } : null);
        setLiked(false);
      } else {
        await addDoc(collection(db, 'likes'), {
          userId: user.uid,
          targetId: postId,
          targetType: 'post',
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, 'posts', postId), {
          likeCount: post.likeCount + 1
        });
        setPost(prev => prev ? { ...prev, likeCount: prev.likeCount + 1 } : null);
        setLiked(true);
      }
    } catch (error) {
      console.error('Error toggling like:', error);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim()) return;

    try {
      setSubmitting(true);
      
      const commentData = {
        postId,
        authorId: user.uid,
        authorName: userData?.displayName || user.displayName || 'Anonymous',
        authorPhoto: userData?.photoURL || user.photoURL || null,
        content: newComment.trim(),
        parentCommentId: replyingTo || null,
        replyCount: 0,
        likeCount: 0,
        isApproved: true,
        isFlagged: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const commentRef = await addDoc(collection(db, 'comments'), commentData);

      // Update comment count on post
      await updateDoc(doc(db, 'posts', postId), {
        commentCount: (post?.commentCount || 0) + 1
      });

      // Update reply count if this is a reply
      if (replyingTo) {
        const parentComment = comments.find(c => c.id === replyingTo);
        if (parentComment) {
          await updateDoc(doc(db, 'comments', replyingTo), {
            replyCount: (parentComment.replyCount || 0) + 1
          });
        }
      }

      // Add to local state
      const newCommentObj = {
        id: commentRef.id,
        ...commentData,
        createdAt: { toDate: () => new Date() }
      } as unknown as Comment;
      
      setComments(prev => [...prev, newCommentObj]);
      setPost(prev => prev ? { ...prev, commentCount: prev.commentCount + 1 } : null);
      setNewComment('');
      setReplyingTo(null);
    } catch (error) {
      console.error('Error posting comment:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDonate = async () => {
    if (!user || !donationAmount || !post?.fundraisingDetails) return;
    
    // In production, this would integrate with payment gateway
    alert(`Donation of ₹${donationAmount} would be processed. Funds are redeemable only at S.S Pet Clinic.`);
    setShowDonateModal(false);
  };

  const handleReport = async () => {
    if (!user) return;
    
    const reason = prompt('Please provide a reason for reporting this post:');
    if (!reason) return;

    try {
      await addDoc(collection(db, 'communityReports'), {
        targetType: 'post',
        targetId: postId,
        reporterId: user.uid,
        reason: 'other',
        details: reason,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      alert('Report submitted. Our team will review it.');
    } catch (error) {
      console.error('Error submitting report:', error);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Post not found</p>
          <Link href="/community" className="text-blue-600 mt-2 block">Back to Community</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/community" className="text-gray-600 hover:text-gray-900">
            ← Back
          </Link>
          <h1 className="text-lg font-bold text-gray-900 flex-1">Post</h1>
          <button onClick={handleReport} className="text-gray-400 hover:text-red-500">
            🚩
          </button>
        </div>
      </header>

      <div className="max-w-lg mx-auto">
        {/* Post Content */}
        <div className="bg-white">
          {/* Author */}
          <div className="p-4 flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-bold text-lg">
              {post.authorPhoto ? (
                <img src={post.authorPhoto} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                post.authorName?.charAt(0) || '?'
              )}
            </div>
            <div className="flex-1">
              <p className="font-semibold text-gray-900">{post.authorName}</p>
              <p className="text-sm text-gray-500">{formatDate(post.createdAt)}</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPostTypeLabel(post.type).color}`}>
              {getPostTypeLabel(post.type).label}
            </span>
          </div>

          {/* Images */}
          {post.photos && post.photos.length > 0 && (
            <div className="relative">
              <img
                src={post.photos[0].url}
                alt=""
                className="w-full max-h-96 object-cover"
              />
              {post.photos.length > 1 && (
                <div className="absolute bottom-2 right-2 bg-black/60 text-white px-2 py-1 rounded text-sm">
                  1/{post.photos.length}
                </div>
              )}
            </div>
          )}

          {/* Content */}
          <div className="p-4">
            {post.title && (
              <h2 className="text-xl font-bold text-gray-900 mb-2">{post.title}</h2>
            )}
            <p className="text-gray-700 whitespace-pre-wrap">{post.content}</p>

            {/* Adoption Details */}
            {post.adoptionDetails && (
              <div className="mt-4 bg-blue-50 rounded-xl p-4">
                <h3 className="font-semibold text-gray-900 mb-2">Adoption Details</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-gray-500">Type:</span> <span className="font-medium">{post.adoptionDetails.petCategory}</span></div>
                  {post.adoptionDetails.breed && <div><span className="text-gray-500">Breed:</span> <span className="font-medium">{post.adoptionDetails.breed}</span></div>}
                  {post.adoptionDetails.age && <div><span className="text-gray-500">Age:</span> <span className="font-medium">{post.adoptionDetails.age}</span></div>}
                  {post.adoptionDetails.gender && <div><span className="text-gray-500">Gender:</span> <span className="font-medium">{post.adoptionDetails.gender}</span></div>}
                  <div><span className="text-gray-500">Vaccinated:</span> <span className="font-medium">{post.adoptionDetails.isVaccinated ? 'Yes' : 'No'}</span></div>
                  {post.adoptionDetails.adoptionFee !== undefined && (
                    <div><span className="text-gray-500">Fee:</span> <span className="font-medium">{post.adoptionDetails.adoptionFee === 0 ? 'Free' : `₹${post.adoptionDetails.adoptionFee}`}</span></div>
                  )}
                </div>
                {post.adoptionDetails.requirements && (
                  <p className="mt-2 text-sm text-gray-600"><span className="font-medium">Requirements:</span> {post.adoptionDetails.requirements}</p>
                )}
                <div className="mt-3">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    post.adoptionDetails.status === 'available' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {post.adoptionDetails.status === 'available' ? '✅ Available' : post.adoptionDetails.status}
                  </span>
                </div>
              </div>
            )}

            {/* Fundraising Details */}
            {post.fundraisingDetails && (
              <div className="mt-4 bg-green-50 rounded-xl p-4">
                <h3 className="font-semibold text-gray-900 mb-2">Rescue Fundraising</h3>
                
                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-green-700 font-semibold">
                      ₹{post.fundraisingDetails.raisedAmount.toLocaleString()} raised
                    </span>
                    <span className="text-gray-500">
                      of ₹{post.fundraisingDetails.targetAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full bg-green-200 rounded-full h-3">
                    <div
                      className="bg-green-500 h-3 rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, (post.fundraisingDetails.raisedAmount / post.fundraisingDetails.targetAmount) * 100)}%`
                      }}
                    />
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    {post.fundraisingDetails.donorCount} donors
                  </p>
                </div>

                <p className="text-sm text-gray-700 mb-3">{post.fundraisingDetails.rescueDescription}</p>

                {post.fundraisingDetails.estimatedCosts?.length > 0 && (
                  <div className="mb-3">
                    <p className="text-sm font-medium text-gray-700 mb-1">Estimated Costs:</p>
                    {post.fundraisingDetails.estimatedCosts.map((cost, i) => (
                      <div key={i} className="flex justify-between text-sm text-gray-600">
                        <span>{cost.item}</span>
                        <span>₹{cost.amount.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="bg-yellow-100 border border-yellow-300 rounded-lg p-2 text-xs text-yellow-800 mb-3">
                  ⚠️ Funds are redeemable only at S.S Pet Clinic for verified rescue operations
                </div>

                <button
                  onClick={() => setShowDonateModal(true)}
                  className="w-full bg-green-600 text-white py-3 rounded-xl font-semibold hover:bg-green-700"
                >
                  💚 Donate Now
                </button>
              </div>
            )}

            {/* Location for lost/found */}
            {post.location && (
              <div className="mt-4 bg-orange-50 rounded-xl p-4">
                <h3 className="font-semibold text-gray-900 mb-2">📍 Location</h3>
                <p className="text-gray-700">{post.location.address}</p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="px-4 pb-4 flex items-center gap-6 border-t pt-4">
            <button
              onClick={handleLike}
              className={`flex items-center gap-2 ${liked ? 'text-red-500' : 'text-gray-500'} hover:text-red-500 transition`}
            >
              <span className="text-xl">{liked ? '❤️' : '🤍'}</span>
              <span className="font-medium">{post.likeCount}</span>
            </button>
            <div className="flex items-center gap-2 text-gray-500">
              <span className="text-xl">💬</span>
              <span className="font-medium">{post.commentCount}</span>
            </div>
            <button className="flex items-center gap-2 text-gray-500 hover:text-green-500 transition ml-auto">
              <span className="text-xl">↗️</span>
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Comments */}
        <div className="bg-white mt-2">
          <div className="p-4 border-b">
            <h3 className="font-semibold text-gray-900">Comments ({comments.length})</h3>
          </div>

          {comments.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No comments yet. Be the first to comment!
            </div>
          ) : (
            <div className="divide-y">
              {comments.filter(c => !c.parentCommentId).map(comment => (
                <div key={comment.id} className="p-4">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center text-white font-bold">
                      {comment.authorPhoto ? (
                        <img src={comment.authorPhoto} alt="" className="w-full h-full rounded-full object-cover" />
                      ) : (
                        comment.authorName?.charAt(0) || '?'
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="bg-gray-100 rounded-2xl px-4 py-2">
                        <p className="font-medium text-gray-900 text-sm">{comment.authorName}</p>
                        <p className="text-gray-700">{comment.content}</p>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                        <span>{formatDate(comment.createdAt)}</span>
                        <button
                          onClick={() => setReplyingTo(comment.id)}
                          className="font-medium hover:text-blue-600"
                        >
                          Reply
                        </button>
                      </div>

                      {/* Replies */}
                      {comments.filter(c => c.parentCommentId === comment.id).map(reply => (
                        <div key={reply.id} className="flex gap-2 mt-3 ml-4">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center text-white font-bold text-sm">
                            {reply.authorPhoto ? (
                              <img src={reply.authorPhoto} alt="" className="w-full h-full rounded-full object-cover" />
                            ) : (
                              reply.authorName?.charAt(0) || '?'
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="bg-gray-100 rounded-2xl px-3 py-2">
                              <p className="font-medium text-gray-900 text-sm">{reply.authorName}</p>
                              <p className="text-gray-700 text-sm">{reply.content}</p>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">{formatDate(reply.createdAt)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Comment Input */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4">
        <div className="max-w-lg mx-auto">
          {replyingTo && (
            <div className="flex items-center justify-between text-sm text-gray-500 mb-2">
              <span>Replying to {comments.find(c => c.id === replyingTo)?.authorName}</span>
              <button onClick={() => setReplyingTo(null)} className="text-blue-600">Cancel</button>
            </div>
          )}
          <form onSubmit={handleComment} className="flex gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder={user ? "Write a comment..." : "Sign in to comment"}
              disabled={!user}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-full focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
            />
            <button
              type="submit"
              disabled={!user || !newComment.trim() || submitting}
              className="bg-blue-600 text-white px-6 py-3 rounded-full font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? '...' : 'Post'}
            </button>
          </form>
        </div>
      </div>

      {/* Donate Modal */}
      {showDonateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full">
            <h3 className="text-xl font-bold text-gray-900 mb-4">💚 Donate to Rescue</h3>
            
            <div className="grid grid-cols-3 gap-2 mb-4">
              {['100', '500', '1000'].map(amount => (
                <button
                  key={amount}
                  onClick={() => setDonationAmount(amount)}
                  className={`py-3 rounded-xl font-medium transition ${
                    donationAmount === amount
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  ₹{amount}
                </button>
              ))}
            </div>

            <input
              type="number"
              value={donationAmount}
              onChange={(e) => setDonationAmount(e.target.value)}
              placeholder="Enter custom amount"
              className="w-full px-4 py-3 border border-gray-300 rounded-xl mb-4"
            />

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800 mb-4">
              Funds will be held securely and can only be redeemed at S.S Pet Clinic for this rescue operation.
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowDonateModal(false)}
                className="flex-1 py-3 rounded-xl border border-gray-300 font-medium text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={handleDonate}
                disabled={!donationAmount}
                className="flex-1 py-3 rounded-xl bg-green-600 text-white font-medium hover:bg-green-700 disabled:opacity-50"
              >
                Donate ₹{donationAmount || '0'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
