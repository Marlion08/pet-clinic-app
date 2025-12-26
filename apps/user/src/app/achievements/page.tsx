'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth, db } from '@pet-clinic/firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import type { Pet } from '@pet-clinic/types';

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'health' | 'engagement' | 'community' | 'loyalty';
  points: number;
  criteria: string;
}

const ACHIEVEMENTS: Achievement[] = [
  // Health Achievements
  { id: 'vaccination_champion', name: 'Vaccination Champion', description: 'All vaccinations up to date', icon: '💉', category: 'health', points: 100, criteria: 'vaccinationsUpToDate' },
  { id: 'health_tracker', name: 'Health Tracker', description: 'Recorded weight 10+ times', icon: '⚖️', category: 'health', points: 50, criteria: 'weightRecords10' },
  { id: 'regular_checkup', name: 'Regular Checkup Pro', description: 'Completed 5+ checkups', icon: '🩺', category: 'health', points: 75, criteria: 'checkups5' },
  { id: 'medication_master', name: 'Medication Master', description: 'Never missed a medication reminder', icon: '💊', category: 'health', points: 100, criteria: 'noMissedMeds' },
  
  // Engagement Achievements
  { id: 'super_parent', name: 'Super Pet Parent', description: 'Active for 30+ days', icon: '⭐', category: 'engagement', points: 150, criteria: 'activeDays30' },
  { id: 'journal_keeper', name: 'Journal Keeper', description: 'Created 20+ journal entries', icon: '📔', category: 'engagement', points: 75, criteria: 'journals20' },
  { id: 'photo_lover', name: 'Photo Lover', description: 'Uploaded 50+ pet photos', icon: '📸', category: 'engagement', points: 50, criteria: 'photos50' },
  { id: 'early_adopter', name: 'Early Adopter', description: 'Joined in first month', icon: '🚀', category: 'engagement', points: 200, criteria: 'earlyAdopter' },
  
  // Community Achievements
  { id: 'helpful_neighbor', name: 'Helpful Neighbor', description: 'Helped 5+ community members', icon: '🤝', category: 'community', points: 100, criteria: 'helped5' },
  { id: 'popular_poster', name: 'Popular Poster', description: 'Got 100+ likes on posts', icon: '❤️', category: 'community', points: 75, criteria: 'likes100' },
  { id: 'rescue_hero', name: 'Rescue Hero', description: 'Contributed to pet rescue', icon: '🦸', category: 'community', points: 150, criteria: 'rescueContribution' },
  { id: 'pet_of_week', name: 'Pet of the Week', description: 'Featured as Pet of the Week', icon: '🏆', category: 'community', points: 200, criteria: 'petOfWeek' },
  
  // Loyalty Achievements
  { id: 'loyal_customer', name: 'Loyal Customer', description: 'Made 10+ purchases', icon: '🛍️', category: 'loyalty', points: 100, criteria: 'purchases10' },
  { id: 'referral_king', name: 'Referral King', description: 'Referred 5+ friends', icon: '👑', category: 'loyalty', points: 150, criteria: 'referrals5' },
  { id: 'feedback_giver', name: 'Feedback Giver', description: 'Left 10+ reviews', icon: '✍️', category: 'loyalty', points: 50, criteria: 'reviews10' },
  { id: 'anniversary', name: 'Anniversary', description: '1 year with S.S Pet Clinic', icon: '🎂', category: 'loyalty', points: 300, criteria: 'anniversary1' },
];

interface UserAchievement {
  achievementId: string;
  unlockedAt: Timestamp;
}

interface ReferralStats {
  totalReferrals: number;
  successfulReferrals: number;
  pendingRewards: number;
  totalRewardsEarned: number;
}

export default function AchievementsPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'badges' | 'referrals' | 'birthday'>('badges');
  const [unlockedAchievements, setUnlockedAchievements] = useState<UserAchievement[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [referralStats, setReferralStats] = useState<ReferralStats>({
    totalReferrals: 0,
    successfulReferrals: 0,
    pendingRewards: 0,
    totalRewardsEarned: 0
  });
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    if (user) {
      fetchData();
      // Generate referral code from user ID
      setReferralCode(`SSPC${user.uid.substring(0, 6).toUpperCase()}`);
    }
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    
    try {
      // Fetch user achievements
      const achievementsQuery = query(
        collection(db, 'userAchievements'),
        where('userId', '==', user.uid)
      );
      const achievementsSnapshot = await getDocs(achievementsQuery);
      setUnlockedAchievements(
        achievementsSnapshot.docs.map(doc => doc.data() as UserAchievement)
      );

      // Fetch pets for birthday info
      const petsQuery = query(
        collection(db, 'pets'),
        where('ownerId', '==', user.uid)
      );
      const petsSnapshot = await getDocs(petsQuery);
      setPets(petsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet)));

      // Fetch referral stats
      const referralsQuery = query(
        collection(db, 'referrals'),
        where('referrerId', '==', user.uid)
      );
      const referralsSnapshot = await getDocs(referralsQuery);
      const referrals = referralsSnapshot.docs.map(doc => doc.data());
      
      setReferralStats({
        totalReferrals: referrals.length,
        successfulReferrals: referrals.filter(r => r.status === 'completed').length,
        pendingRewards: referrals.filter(r => r.status === 'pending_reward').length,
        totalRewardsEarned: referrals.filter(r => r.rewardClaimed).reduce((sum, r) => sum + (r.rewardAmount || 0), 0)
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const isUnlocked = (achievementId: string) => {
    return unlockedAchievements.some(ua => ua.achievementId === achievementId);
  };

  const getTotalPoints = () => {
    return unlockedAchievements.reduce((sum, ua) => {
      const achievement = ACHIEVEMENTS.find(a => a.id === ua.achievementId);
      return sum + (achievement?.points || 0);
    }, 0);
  };

  const copyReferralCode = () => {
    navigator.clipboard.writeText(referralCode);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const getUpcomingBirthdays = () => {
    const today = new Date();
    return pets
      .filter(pet => pet.dateOfBirth)
      .map(pet => {
        const dob = pet.dateOfBirth instanceof Timestamp 
          ? pet.dateOfBirth.toDate() 
          : new Date(pet.dateOfBirth);
        const nextBirthday = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
        if (nextBirthday < today) {
          nextBirthday.setFullYear(today.getFullYear() + 1);
        }
        const daysUntil = Math.ceil((nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const age = nextBirthday.getFullYear() - dob.getFullYear();
        return { ...pet, nextBirthday, daysUntil, turningAge: age };
      })
      .sort((a, b) => a.daysUntil - b.daysUntil);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  const upcomingBirthdays = getUpcomingBirthdays();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold">Achievements & Rewards</h1>
              <p className="text-amber-100">Earn badges and unlock rewards</p>
            </div>
            <Link href="/dashboard" className="text-amber-100 hover:text-white">
              ← Back
            </Link>
          </div>

          {/* Points Summary */}
          <div className="bg-white/20 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100">Total Points</p>
                <p className="text-3xl font-bold">{getTotalPoints()}</p>
              </div>
              <div className="text-right">
                <p className="text-amber-100">Badges Earned</p>
                <p className="text-3xl font-bold">{unlockedAchievements.length}/{ACHIEVEMENTS.length}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {(['badges', 'referrals', 'birthday'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-shrink-0 px-4 py-2 rounded-lg font-medium transition ${
                activeTab === tab
                  ? 'bg-amber-500 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab === 'badges' && '🏅 '}
              {tab === 'referrals' && '👥 '}
              {tab === 'birthday' && '🎂 '}
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Badges Tab */}
        {activeTab === 'badges' && (
          <div className="space-y-6">
            {(['health', 'engagement', 'community', 'loyalty'] as const).map(category => (
              <div key={category}>
                <h3 className="text-lg font-semibold mb-3 capitalize flex items-center gap-2">
                  {category === 'health' && '❤️'}
                  {category === 'engagement' && '⭐'}
                  {category === 'community' && '🤝'}
                  {category === 'loyalty' && '👑'}
                  {category} Achievements
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {ACHIEVEMENTS.filter(a => a.category === category).map(achievement => {
                    const unlocked = isUnlocked(achievement.id);
                    return (
                      <div
                        key={achievement.id}
                        className={`p-4 rounded-lg text-center transition ${
                          unlocked 
                            ? 'bg-white shadow-lg border-2 border-amber-400' 
                            : 'bg-gray-100 opacity-60'
                        }`}
                      >
                        <div className={`text-4xl mb-2 ${!unlocked && 'grayscale'}`}>
                          {achievement.icon}
                        </div>
                        <h4 className="font-semibold text-sm">{achievement.name}</h4>
                        <p className="text-xs text-gray-500 mt-1">{achievement.description}</p>
                        <p className={`text-xs mt-2 font-medium ${unlocked ? 'text-amber-600' : 'text-gray-400'}`}>
                          {achievement.points} pts
                        </p>
                        {unlocked && (
                          <span className="inline-block mt-2 text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                            ✓ Unlocked
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Referrals Tab */}
        {activeTab === 'referrals' && (
          <div className="space-y-6">
            {/* Referral Code Card */}
            <div className="bg-gradient-to-r from-teal-500 to-cyan-500 rounded-lg p-6 text-white">
              <h3 className="text-xl font-bold mb-2">Your Referral Code</h3>
              <p className="text-teal-100 mb-4">Share this code with friends and earn rewards!</p>
              
              <div className="bg-white/20 rounded-lg p-4 flex items-center justify-between">
                <span className="text-2xl font-mono font-bold">{referralCode}</span>
                <button
                  onClick={copyReferralCode}
                  className="bg-white text-teal-600 px-4 py-2 rounded-lg font-medium hover:bg-teal-50"
                >
                  {copySuccess ? '✓ Copied!' : 'Copy'}
                </button>
              </div>

              <div className="mt-4 flex gap-2">
                <a
                  href={`https://wa.me/?text=Join%20S.S%20Pet%20Clinic%20app%20using%20my%20referral%20code%3A%20${referralCode}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-green-500 text-white py-2 rounded-lg text-center hover:bg-green-600"
                >
                  Share on WhatsApp
                </a>
                <button
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({
                        title: 'Join S.S Pet Clinic',
                        text: `Use my referral code ${referralCode} to get ₹100 off your first purchase!`,
                        url: 'https://sspetclinic.app'
                      });
                    }
                  }}
                  className="flex-1 bg-white/20 text-white py-2 rounded-lg hover:bg-white/30"
                >
                  Share
                </button>
              </div>
            </div>

            {/* Referral Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-3xl font-bold text-teal-600">{referralStats.totalReferrals}</p>
                <p className="text-sm text-gray-600">Total Referrals</p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-3xl font-bold text-green-600">{referralStats.successfulReferrals}</p>
                <p className="text-sm text-gray-600">Successful</p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-3xl font-bold text-amber-600">{referralStats.pendingRewards}</p>
                <p className="text-sm text-gray-600">Pending Rewards</p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-3xl font-bold text-purple-600">₹{referralStats.totalRewardsEarned}</p>
                <p className="text-sm text-gray-600">Total Earned</p>
              </div>
            </div>

            {/* How it works */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold mb-4">How Referrals Work</h3>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <span className="w-8 h-8 bg-teal-100 text-teal-600 rounded-full flex items-center justify-center font-bold">1</span>
                  <div>
                    <p className="font-medium">Share your code</p>
                    <p className="text-sm text-gray-600">Send your unique code to friends</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <span className="w-8 h-8 bg-teal-100 text-teal-600 rounded-full flex items-center justify-center font-bold">2</span>
                  <div>
                    <p className="font-medium">Friend signs up</p>
                    <p className="text-sm text-gray-600">They enter your code during registration</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <span className="w-8 h-8 bg-teal-100 text-teal-600 rounded-full flex items-center justify-center font-bold">3</span>
                  <div>
                    <p className="font-medium">Both earn rewards!</p>
                    <p className="text-sm text-gray-600">You get ₹100 credit, they get ₹100 off first purchase</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Birthday Tab */}
        {activeTab === 'birthday' && (
          <div className="space-y-6">
            {upcomingBirthdays.length > 0 ? (
              <>
                {upcomingBirthdays.map(pet => (
                  <div
                    key={pet.id}
                    className={`bg-white rounded-lg shadow-lg p-6 ${
                      pet.daysUntil <= 7 ? 'border-2 border-pink-400' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-gradient-to-r from-pink-400 to-purple-400 rounded-full flex items-center justify-center text-3xl">
                          🎂
                        </div>
                        <div>
                          <h3 className="text-xl font-bold">{pet.name}'s Birthday</h3>
                          <p className="text-gray-600">
                            Turning {pet.turningAge} years old on{' '}
                            {pet.nextBirthday.toLocaleDateString('en-IN', { month: 'long', day: 'numeric' })}
                          </p>
                        </div>
                      </div>
                      <div className={`text-center px-4 py-2 rounded-lg ${
                        pet.daysUntil <= 7 ? 'bg-pink-100 text-pink-800' : 'bg-gray-100 text-gray-600'
                      }`}>
                        <p className="text-2xl font-bold">{pet.daysUntil}</p>
                        <p className="text-xs">days to go</p>
                      </div>
                    </div>

                    {pet.daysUntil <= 30 && (
                      <div className="mt-4 p-4 bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg">
                        <p className="text-sm font-medium text-pink-800 mb-2">🎁 Birthday Special Offer!</p>
                        <p className="text-sm text-gray-600 mb-3">
                          Get 20% off on grooming and special birthday treats for {pet.name}!
                        </p>
                        <div className="flex gap-2">
                          <Link
                            href="/services"
                            className="flex-1 bg-pink-500 text-white py-2 rounded-lg text-center text-sm hover:bg-pink-600"
                          >
                            Book Grooming
                          </Link>
                          <Link
                            href="/store"
                            className="flex-1 bg-purple-500 text-white py-2 rounded-lg text-center text-sm hover:bg-purple-600"
                          >
                            Birthday Treats
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <h4 className="font-semibold text-blue-900 mb-2">🎉 Birthday Benefits</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• 20% off grooming services</li>
                    <li>• Free birthday bandana or bow</li>
                    <li>• Special mention on community wall</li>
                    <li>• Exclusive birthday treats pack</li>
                  </ul>
                </div>
              </>
            ) : (
              <div className="text-center py-12 bg-white rounded-lg shadow">
                <div className="text-6xl mb-4">🎂</div>
                <h3 className="text-xl font-bold mb-2">No Pet Birthdays Found</h3>
                <p className="text-gray-600 mb-4">Add your pet's date of birth to receive birthday rewards!</p>
                <Link
                  href="/pets"
                  className="inline-block bg-teal-600 text-white px-6 py-2 rounded-lg hover:bg-teal-700"
                >
                  Update Pet Profile
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
