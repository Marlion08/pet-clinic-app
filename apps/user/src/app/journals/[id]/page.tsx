'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, doc, getDoc } from '@pet-clinic/firebase';
import type { Pet, PetJournal } from '@pet-clinic/types';

export default function JournalDetailPage() {
  const router = useRouter();
  const params = useParams();
  const journalId = params.id as string;
  const { user, isLoading: authLoading } = useAuth();
  
  const [journal, setJournal] = useState<PetJournal | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    const fetchJournal = async () => {
      if (!journalId || !user?.id) return;
      
      try {
        const journalDoc = await getDoc(doc(db, 'journals', journalId));
        if (journalDoc.exists()) {
          const journalData = { id: journalDoc.id, ...journalDoc.data() } as PetJournal;
          
          if (journalData.ownerId !== user.id) {
            router.push('/journals');
            return;
          }
          
          setJournal(journalData);
          
          // Fetch pet data
          const petDoc = await getDoc(doc(db, 'pets', journalData.petId));
          if (petDoc.exists()) {
            setPet({ id: petDoc.id, ...petDoc.data() } as Pet);
          }
        }
      } catch (error) {
        console.error('Error fetching journal:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user?.id && journalId) {
      fetchJournal();
    }
  }, [journalId, user?.id, router]);

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp.seconds * 1000);
    return date.toLocaleDateString('en-IN', { 
      weekday: 'long',
      day: 'numeric', 
      month: 'long', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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

  const getActivityIcon = (level?: string) => {
    const icons: Record<string, string> = {
      low: '🐌',
      normal: '🚶',
      high: '🏃',
    };
    return icons[level || 'normal'] || '🚶';
  };

  const getRiskBadge = (level?: string) => {
    const colors: Record<string, string> = {
      low: 'bg-green-100 text-green-800',
      mild: 'bg-yellow-100 text-yellow-800',
      moderate: 'bg-orange-100 text-orange-800',
      high: 'bg-red-100 text-red-800',
      critical: 'bg-red-200 text-red-900',
    };
    return colors[level || 'low'] || colors.low;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user || !journal) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/journals" className="text-gray-600 hover:text-gray-800">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-xl font-bold text-gray-800">Journal Entry</h1>
            </div>
            {pet && (
              <div className="flex items-center gap-2">
                <span className="text-2xl">
                  {pet.category === 'dog' ? '🐕' : pet.category === 'cat' ? '🐱' : '🐾'}
                </span>
                <span className="font-medium text-gray-700">{pet.name}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {/* Entry Header */}
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{getMoodEmoji(journal.mood)}</span>
                <div>
                  <p className="text-sm text-gray-500">{formatDate(journal.createdAt)}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-gray-600 flex items-center gap-1">
                      {getActivityIcon(journal.activityLevel)} {journal.activityLevel || 'Normal'} activity
                    </span>
                  </div>
                </div>
              </div>
              {journal.riskAssessment && (
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskBadge(journal.riskAssessment.level)}`}>
                  {journal.riskAssessment.level}
                </span>
              )}
            </div>
          </div>

          {/* Content */}
          <div className="p-4">
            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{journal.content}</p>
          </div>

          {/* Photos */}
          {journal.photos && journal.photos.length > 0 && (
            <div className="px-4 pb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Photos</h3>
              <div className="grid grid-cols-2 gap-2">
                {journal.photos.map((photo, idx) => (
                  <img
                    key={idx}
                    src={photo.url}
                    alt={`Journal photo ${idx + 1}`}
                    className="w-full h-48 rounded-lg object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Audio */}
          {journal.contentAudio && (
            <div className="px-4 pb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Voice Recording</h3>
              <audio controls className="w-full">
                <source src={journal.contentAudio.url} type="audio/wav" />
                Your browser does not support the audio element.
              </audio>
            </div>
          )}

          {/* AI Response */}
          {journal.aiResponse && (
            <div className="mx-4 mb-4 bg-blue-50 rounded-xl p-4 border border-blue-200">
              <div className="flex items-start gap-3">
                <div className="bg-blue-100 p-2 rounded-full">
                  <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-blue-800 mb-2">AI Analysis</h4>
                  <p className="text-gray-700 whitespace-pre-wrap">{journal.aiResponse}</p>
                </div>
              </div>
            </div>
          )}

          {/* Risk Assessment Details */}
          {journal.riskAssessment && (
            <div className="mx-4 mb-4 bg-gray-50 rounded-xl p-4">
              <h4 className="font-medium text-gray-800 mb-3">Health Assessment</h4>
              
              {journal.riskAssessment.concerns?.length > 0 && (
                <div className="mb-3">
                  <h5 className="text-sm font-medium text-gray-700 mb-1">Concerns Identified:</h5>
                  <ul className="space-y-1">
                    {journal.riskAssessment.concerns.map((concern: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                        <span className="text-orange-500">⚠️</span>
                        {concern}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {journal.riskAssessment.recommendations?.length > 0 && (
                <div>
                  <h5 className="text-sm font-medium text-gray-700 mb-1">Recommendations:</h5>
                  <ul className="space-y-1">
                    {journal.riskAssessment.recommendations.map((rec: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-gray-600">
                        <span className="text-green-500">✓</span>
                        {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {(journal.riskAssessment.level === 'high' || journal.riskAssessment.level === 'critical') && (
                <div className="mt-4 p-3 bg-red-50 rounded-lg border border-red-200">
                  <p className="text-red-700 text-sm font-medium mb-2">
                    ⚠️ This entry indicates elevated health concerns. Consider scheduling a consultation.
                  </p>
                  <Link
                    href={`/consultations/book?petId=${journal.petId}`}
                    className="inline-block bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700"
                  >
                    Book Consultation
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="p-4 border-t border-gray-100 flex gap-3">
            <Link
              href="/journals"
              className="flex-1 py-2 text-center border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Back to Journals
            </Link>
            <Link
              href={`/journals/new?petId=${journal.petId}`}
              className="flex-1 py-2 text-center bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              New Entry
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
