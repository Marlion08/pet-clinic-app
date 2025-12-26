// ============================================
// Community Service
// ============================================

import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  Timestamp,
  serverTimestamp,
  increment,
  DocumentSnapshot,
  Firestore,
} from 'firebase/firestore';
import { db } from '../config';
import type { 
  Post, 
  Comment, 
  Like,
  CommunityReport,
  Donation,
  LiveStream,
  PetMemorial,
} from '@pet-clinic/types';

// Helper to get db instance with null check
function getDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore not initialized. This function can only be called on the client side.');
  }
  return db;
}

const POSTS_COLLECTION = 'posts';
const COMMENTS_COLLECTION = 'comments';
const LIKES_COLLECTION = 'likes';
const REPORTS_COLLECTION = 'communityReports';
const DONATIONS_COLLECTION = 'donations';
const STREAMS_COLLECTION = 'liveStreams';
const MEMORIALS_COLLECTION = 'petMemorials';

class CommunityService {
  // Create post
  async createPost(data: Partial<Post>): Promise<string> {
    const postRef = doc(collection(getDb(), POSTS_COLLECTION));
    
    const postData: Partial<Post> = {
      id: postRef.id,
      photos: [],
      videos: [],
      likeCount: 0,
      commentCount: 0,
      shareCount: 0,
      isActive: true,
      isPinned: false,
      isFeatured: false,
      isApproved: true, // Auto-approve, admin can flag later
      isFlagged: false,
      isAdminPost: false,
      createdAt: Timestamp.now() as unknown as Post['createdAt'],
      updatedAt: Timestamp.now() as unknown as Post['updatedAt'],
      ...data,
    };

    await setDoc(postRef, postData);
    return postRef.id;
  }

  // Get posts (feed)
  async getPosts(
    pageSize: number = 20,
    lastDoc?: DocumentSnapshot,
    type?: Post['type']
  ): Promise<{ posts: Post[]; lastDoc: DocumentSnapshot | null }> {
    let q = query(
      collection(getDb(), POSTS_COLLECTION),
      where('isActive', '==', true),
      where('isApproved', '==', true),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }

    const snapshot = await getDocs(q);
    let posts = snapshot.docs.map(doc => doc.data() as Post);

    if (type) {
      posts = posts.filter(p => p.type === type);
    }

    const newLastDoc = snapshot.docs[snapshot.docs.length - 1] || null;

    return { posts, lastDoc: newLastDoc };
  }

  // Get post by ID
  async getPostById(postId: string): Promise<Post | null> {
    const postRef = doc(getDb(), POSTS_COLLECTION, postId);
    const snapshot = await getDoc(postRef);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as Post;
  }

  // Update post
  async updatePost(postId: string, data: Partial<Post>): Promise<void> {
    const postRef = doc(getDb(), POSTS_COLLECTION, postId);
    await updateDoc(postRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  // Delete post (soft delete)
  async deletePost(postId: string): Promise<void> {
    await this.updatePost(postId, { isActive: false });
  }

  // Add comment
  async addComment(postId: string, data: Partial<Comment>): Promise<string> {
    const commentRef = doc(collection(getDb(), POSTS_COLLECTION, postId, COMMENTS_COLLECTION));
    
    const commentData: Partial<Comment> = {
      id: commentRef.id,
      postId,
      likeCount: 0,
      replyCount: 0,
      isApproved: true,
      isFlagged: false,
      createdAt: Timestamp.now() as unknown as Comment['createdAt'],
      updatedAt: Timestamp.now() as unknown as Comment['updatedAt'],
      ...data,
    };

    await setDoc(commentRef, commentData);

    // Update post comment count
    const postRef = doc(getDb(), POSTS_COLLECTION, postId);
    await updateDoc(postRef, {
      commentCount: increment(1),
    });

    return commentRef.id;
  }

  // Get comments for post
  async getComments(postId: string, limitCount: number = 50): Promise<Comment[]> {
    const q = query(
      collection(getDb(), POSTS_COLLECTION, postId, COMMENTS_COLLECTION),
      where('isApproved', '==', true),
      orderBy('createdAt', 'asc'),
      limit(limitCount)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Comment);
  }

  // Toggle like
  async toggleLike(
    userId: string,
    targetType: 'post' | 'comment',
    targetId: string,
    postId?: string // needed for comments
  ): Promise<boolean> {
    const likeId = `${userId}_${targetType}_${targetId}`;
    const likeRef = doc(getDb(), LIKES_COLLECTION, likeId);
    const likeSnapshot = await getDoc(likeRef);

    if (likeSnapshot.exists()) {
      // Unlike
      await deleteDoc(likeRef);
      
      // Update count
      if (targetType === 'post') {
        await updateDoc(doc(getDb(), POSTS_COLLECTION, targetId), {
          likeCount: increment(-1),
        });
      } else if (postId) {
        await updateDoc(doc(getDb(), POSTS_COLLECTION, postId, COMMENTS_COLLECTION, targetId), {
          likeCount: increment(-1),
        });
      }

      return false;
    } else {
      // Like
      await setDoc(likeRef, {
        id: likeId,
        targetType,
        targetId,
        userId,
        createdAt: Timestamp.now(),
      });

      // Update count
      if (targetType === 'post') {
        await updateDoc(doc(getDb(), POSTS_COLLECTION, targetId), {
          likeCount: increment(1),
        });
      } else if (postId) {
        await updateDoc(doc(getDb(), POSTS_COLLECTION, postId, COMMENTS_COLLECTION, targetId), {
          likeCount: increment(1),
        });
      }

      return true;
    }
  }

  // Check if user liked
  async hasUserLiked(
    userId: string,
    targetType: 'post' | 'comment',
    targetId: string
  ): Promise<boolean> {
    const likeId = `${userId}_${targetType}_${targetId}`;
    const likeRef = doc(getDb(), LIKES_COLLECTION, likeId);
    const snapshot = await getDoc(likeRef);
    return snapshot.exists();
  }

  // Report content
  async reportContent(data: Partial<CommunityReport>): Promise<string> {
    const reportRef = doc(collection(getDb(), REPORTS_COLLECTION));
    
    const reportData: Partial<CommunityReport> = {
      id: reportRef.id,
      status: 'pending',
      createdAt: Timestamp.now() as unknown as CommunityReport['createdAt'],
      ...data,
    };

    await setDoc(reportRef, reportData);
    return reportRef.id;
  }

  // Flag post (admin)
  async flagPost(postId: string, reason: string, moderatorId: string): Promise<void> {
    await this.updatePost(postId, {
      isFlagged: true,
      flagReason: reason,
      moderatedBy: moderatorId,
      moderatedAt: Timestamp.now() as unknown as Post['moderatedAt'],
    });
  }

  // Create donation
  async createDonation(data: Partial<Donation>): Promise<string> {
    const donationRef = doc(collection(getDb(), DONATIONS_COLLECTION));
    
    const donationData: Partial<Donation> = {
      id: donationRef.id,
      paymentStatus: 'pending',
      isAnonymous: false,
      createdAt: Timestamp.now() as unknown as Donation['createdAt'],
      ...data,
    };

    await setDoc(donationRef, donationData);

    // Update fundraising total
    if (data.fundraisingPostId && data.amount) {
      const postRef = doc(getDb(), POSTS_COLLECTION, data.fundraisingPostId);
      const postSnapshot = await getDoc(postRef);
      
      if (postSnapshot.exists()) {
        const post = postSnapshot.data() as Post;
        if (post.fundraisingDetails) {
          await updateDoc(postRef, {
            'fundraisingDetails.raisedAmount': increment(data.amount),
            'fundraisingDetails.donorCount': increment(1),
          });
        }
      }
    }

    return donationRef.id;
  }

  // Get live streams
  async getLiveStreams(): Promise<LiveStream[]> {
    const q = query(
      collection(getDb(), STREAMS_COLLECTION),
      where('isLive', '==', true)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as LiveStream);
  }

  // Create pet memorial
  async createMemorial(data: Partial<PetMemorial>): Promise<string> {
    const memorialRef = doc(collection(getDb(), MEMORIALS_COLLECTION));
    
    const memorialData: Partial<PetMemorial> = {
      id: memorialRef.id,
      photos: [],
      isPublic: true,
      tributeCount: 0,
      candleCount: 0,
      createdAt: Timestamp.now() as unknown as PetMemorial['createdAt'],
      updatedAt: Timestamp.now() as unknown as PetMemorial['updatedAt'],
      ...data,
    };

    await setDoc(memorialRef, memorialData);
    return memorialRef.id;
  }
}

export const communityService = new CommunityService();
