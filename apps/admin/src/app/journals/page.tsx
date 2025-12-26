'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth, db, collection, query, orderBy, getDocs, doc, getDoc, where } from '@pet-clinic/firebase';
import type { PetJournal, Pet, User } from '@pet-clinic/types';

type RiskFilter = 'all' | 'critical' | 'high' | 'moderate' | 'mild' | 'low';

export default function AdminJournalsPage() {
  const router = useRouter();
  const { admin, isLoading: authLoading } = useAdminAuth();
  
  const [journals, setJournals] = useState<(PetJournal & { pet?: Pet; owner?: User })[]>([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [semanticSearching, setSemanticSearching] = useState(false);
  const [semanticResults, setSemanticResults] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !admin) {
      router.push('/');
    }
  }, [admin, authLoading, router]);

  useEffect(() => {
    const fetchJournals = async () => {
      try {
        const journalsRef = collection(db, 'journals');
        const q = query(journalsRef);
        const snapshot = await getDocs(q);
        
        const journalsData = await Promise.all(
          snapshot.docs.map(async (journalDoc) => {
            const journal = { id: journalDoc.id, ...journalDoc.data() } as PetJournal;
            
            // Fetch pet data
            let pet: Pet | undefined;
            try {
              const petDoc = await getDoc(doc(db, 'pets', journal.petId));
              if (petDoc.exists()) {
                pet = { id: petDoc.id, ...petDoc.data() } as Pet;
              }
            } catch (e) {}
            
            // Fetch owner data
            let owner: User | undefined;
            try {
              const userDoc = await getDoc(doc(db, 'users', journal.ownerId));
              if (userDoc.exists()) {
                owner = { id: userDoc.id, ...userDoc.data() } as User;
              }
            } catch (e) {}
            
            return { ...journal, pet, owner };
          })
        );
        
        // Sort by risk level (critical first) then by date
        const riskOrder: Record<string, number> = {
          critical: 0,
          high: 1,
          moderate: 2,
          mild: 3,
          low: 4,
        };
        
        journalsData.sort((a, b) => {
          const aRisk = riskOrder[a.riskAssessment?.level || 'low'] ?? 5;
          const bRisk = riskOrder[b.riskAssessment?.level || 'low'] ?? 5;
          if (aRisk !== bRisk) return aRisk - bRisk;
          
          const aTime = a.createdAt?.seconds || 0;
          const bTime = b.createdAt?.seconds || 0;
          return bTime - aTime;
        });
        
        setJournals(journalsData);
      } catch (error) {
        console.error('Error fetching journals:', error);
      } finally {
        setLoading(false);
      }
    };

    if (admin) {
      fetchJournals();
    }
  }, [admin]);

  const handleSemanticSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setSemanticSearching(true);
    setSemanticResults(null);
    
    try {
      const response = await fetch('/api/journals/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          journalData: journals.map(j => ({
            id: j.id,
            content: j.content,
            petName: j.pet?.name,
            petCategory: j.pet?.category,
            ownerName: j.owner?.name,
            riskLevel: j.riskAssessment?.level,
            mood: j.mood,
            concerns: j.riskAssessment?.concerns,
            date: j.createdAt,
          }))
        }),
      });
      
      const data = await response.json();
      if (data.success) {
        setSemanticResults(data.insights);
      }
    } catch (error) {
      console.error('Error in semantic search:', error);
    } finally {
      setSemanticSearching(false);
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp.seconds * 1000);
    return date.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRiskBadge = (level?: string) => {
    const styles: Record<string, string> = {
      critical: 'bg-red-200 text-red-900 animate-pulse',
      high: 'bg-red-100 text-red-800',
      moderate: 'bg-orange-100 text-orange-800',
      mild: 'bg-yellow-100 text-yellow-800',
      low: 'bg-green-100 text-green-800',
    };
    return styles[level || 'low'] || styles.low;
  };

  const getMoodEmoji = (mood?: string) => {
    const moods: Record<string, string> = {
      happy: '😊',
      playful: '🎾',
      normal: '😐',
      sad: '😢',
      sick: '🤒',
    };
    return moods[mood || 'normal'] || '😐';
  };

  const filteredJournals = journals.filter(journal => {
    if (riskFilter !== 'all') {
      const journalRisk = journal.riskAssessment?.level || 'low';
      if (journalRisk !== riskFilter) return false;
    }
    return true;
  });

  // Calculate stats
  const stats = {
    total: journals.length,
    critical: journals.filter(j => j.riskAssessment?.level === 'critical').length,
    high: journals.filter(j => j.riskAssessment?.level === 'high').length,
    moderate: journals.filter(j => j.riskAssessment?.level === 'moderate').length,
    needsAttention: journals.filter(j => ['critical', 'high', 'moderate'].includes(j.riskAssessment?.level || '')).length,
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!admin) return null;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-800">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-xl font-bold text-gray-800">📖 Journal Review Dashboard</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <p className="text-sm text-gray-600">Total Entries</p>
            <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border-l-4 border-red-500">
            <p className="text-sm text-gray-600">Critical</p>
            <p className="text-2xl font-bold text-red-600">{stats.critical}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border-l-4 border-orange-500">
            <p className="text-sm text-gray-600">High Risk</p>
            <p className="text-2xl font-bold text-orange-600">{stats.high}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border-l-4 border-yellow-500">
            <p className="text-sm text-gray-600">Moderate</p>
            <p className="text-2xl font-bold text-yellow-600">{stats.moderate}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border-l-4 border-purple-500">
            <p className="text-sm text-gray-600">Needs Attention</p>
            <p className="text-2xl font-bold text-purple-600">{stats.needsAttention}</p>
          </div>
        </div>

        {/* Semantic Search */}
        <div className="bg-gradient-to-r from-purple-500 to-blue-600 rounded-xl p-4 mb-6 text-white">
          <h2 className="font-semibold mb-2">🔍 AI-Powered Semantic Search</h2>
          <p className="text-sm text-white/80 mb-3">
            Search for patterns, trends, and insights across all journal entries
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., 'pets showing digestive issues this month' or 'common concerns in senior dogs'"
              className="flex-1 px-4 py-2 rounded-lg text-gray-800 placeholder-gray-400"
            />
            <button
              onClick={handleSemanticSearch}
              disabled={semanticSearching || !searchQuery.trim()}
              className="bg-white text-blue-600 px-4 py-2 rounded-lg font-medium hover:bg-blue-50 disabled:opacity-50"
            >
              {semanticSearching ? 'Searching...' : 'Search'}
            </button>
          </div>
          
          {semanticResults && (
            <div className="mt-4 bg-white/10 rounded-lg p-4">
              <h3 className="font-medium mb-2">AI Insights:</h3>
              <p className="whitespace-pre-wrap text-sm">{semanticResults}</p>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 mb-6">
          <div className="flex flex-wrap gap-2">
            <span className="text-sm text-gray-600 self-center mr-2">Filter by Risk:</span>
            {(['all', 'critical', 'high', 'moderate', 'mild', 'low'] as RiskFilter[]).map(filter => (
              <button
                key={filter}
                onClick={() => setRiskFilter(filter)}
                className={`px-3 py-1 rounded-full text-sm font-medium transition ${
                  riskFilter === filter
                    ? filter === 'all' ? 'bg-blue-100 text-blue-700' : getRiskBadge(filter)
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
                {filter !== 'all' && ` (${journals.filter(j => j.riskAssessment?.level === filter).length})`}
              </button>
            ))}
          </div>
        </div>

        {/* Journal Entries */}
        <div className="space-y-4">
          {filteredJournals.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center">
              <div className="text-6xl mb-4">📝</div>
              <h3 className="text-lg font-medium text-gray-800 mb-2">No journal entries found</h3>
              <p className="text-gray-600">Journal entries from pet owners will appear here for review.</p>
            </div>
          ) : (
            filteredJournals.map(journal => (
              <div key={journal.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="p-4">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{getMoodEmoji(journal.mood)}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-800">
                            {journal.pet?.name || 'Unknown Pet'}
                          </span>
                          <span className="text-sm text-gray-500">
                            ({journal.pet?.category} • {journal.pet?.breed})
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">
                          Owner: {journal.owner?.name || 'Unknown'} • {formatDate(journal.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskBadge(journal.riskAssessment?.level)}`}>
                      {journal.riskAssessment?.level || 'low'}
                    </span>
                  </div>

                  {/* Content */}
                  <p className="text-gray-700 mb-3 line-clamp-3">{journal.content}</p>

                  {/* Photos Preview */}
                  {journal.photos && journal.photos.length > 0 && (
                    <div className="flex gap-2 mb-3">
                      {journal.photos.slice(0, 4).map((photo, idx) => (
                        <img
                          key={idx}
                          src={photo.url}
                          alt="Journal photo"
                          className="w-16 h-16 rounded-lg object-cover"
                        />
                      ))}
                      {journal.photos.length > 4 && (
                        <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center text-sm text-gray-600">
                          +{journal.photos.length - 4}
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Assessment */}
                  {journal.riskAssessment && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      {journal.riskAssessment.concerns?.length > 0 && (
                        <div className="mb-2">
                          <span className="text-xs font-medium text-gray-500">Concerns:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {journal.riskAssessment.concerns.map((concern: string, idx: number) => (
                              <span key={idx} className="px-2 py-0.5 bg-orange-100 text-orange-700 text-xs rounded-full">
                                {concern}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {journal.riskAssessment.recommendations?.length > 0 && (
                        <div>
                          <span className="text-xs font-medium text-gray-500">Recommendations:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {journal.riskAssessment.recommendations.map((rec: string, idx: number) => (
                              <span key={idx} className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                                {rec}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
                    <Link
                      href={`/pets/${journal.petId}`}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      View Pet Profile →
                    </Link>
                    <Link
                      href={`/users/${journal.ownerId}`}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      View Owner →
                    </Link>
                    {(journal.riskAssessment?.level === 'high' || journal.riskAssessment?.level === 'critical') && (
                      <button className="text-sm text-red-600 hover:text-red-700 ml-auto">
                        Send Alert to Owner
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
