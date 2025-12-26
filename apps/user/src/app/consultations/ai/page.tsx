'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { 
  useAuth, 
  db,
  collection, 
  doc, 
  getDoc, 
  addDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  getDocs,
  Timestamp 
} from '@pet-clinic/firebase';
import type { Pet, AIConsultation, AIConsultationMessage } from '@pet-clinic/types';

const MAX_FREE_MESSAGES = 10;
const ESCALATION_KEYWORDS = ['emergency', 'bleeding', 'unconscious', 'seizure', 'poison', 'not breathing', 'accident'];

export default function AIConsultationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-600"></div>
      </div>
    }>
      <AIConsultationContent />
    </Suspense>
  );
}

function AIConsultationContent() {
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const petId = searchParams.get('petId');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [pet, setPet] = useState<Pet | null>(null);
  const [consultation, setConsultation] = useState<AIConsultation | null>(null);
  const [messages, setMessages] = useState<AIConsultationMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, authLoading, router]);

  useEffect(() => {
    if (firebaseUser && petId) {
      fetchPetAndConsultation();
    }
  }, [firebaseUser, petId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchPetAndConsultation = async () => {
    if (!firebaseUser || !petId || !db) return;

    try {
      // Fetch pet
      const petDoc = await getDoc(doc(db, 'pets', petId));
      if (petDoc.exists()) {
        setPet({ id: petDoc.id, ...petDoc.data() } as Pet);
      }

      // Check for existing active consultation - use simple query to avoid index requirement
      const consultationsQuery = query(
        collection(db, 'ai_consultations'),
        where('userId', '==', firebaseUser.uid),
        where('petId', '==', petId)
      );
      const consultationsSnapshot = await getDocs(consultationsQuery);
      
      // Sort in memory to avoid composite index requirement
      const sortedDocs = consultationsSnapshot.docs.sort((a, b) => {
        const aTime = a.data().createdAt?.toMillis?.() || 0;
        const bTime = b.data().createdAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
      
      if (sortedDocs.length > 0) {
        const latestConsultation = sortedDocs[0]!;
        const consultationData = latestConsultation.data() as AIConsultation;
        
        // Check if consultation is recent (within last 24 hours) and not ended
        const createdAtTs = consultationData.createdAt as { toDate?: () => Date; seconds?: number } | undefined;
        const createdAt = createdAtTs?.toDate?.() || (createdAtTs?.seconds ? new Date(createdAtTs.seconds * 1000) : new Date());
        const hoursSinceCreated = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60);
        
        if (hoursSinceCreated < 24 && !consultationData.sessionEndedAt) {
          setConsultation({ ...consultationData, id: latestConsultation.id });
          setMessages(consultationData.messages || []);
          setLimitReached(consultationData.limitReached || false);
        } else {
          // Start new consultation
          await createNewConsultation();
        }
      } else {
        await createNewConsultation();
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const createNewConsultation = async () => {
    if (!firebaseUser || !petId || !pet || !db) return;

    const welcomeMessage: AIConsultationMessage = {
      id: `msg_${Date.now()}`,
      role: 'assistant',
      content: language === 'en' 
        ? `Hello! 👋 I'm your AI Pet Health Assistant. I'm here to help you with questions about ${pet?.name || 'your pet'}'s health, diet, and general care.\n\nPlease note: I can provide general guidance, but for medical emergencies or serious health concerns, please consult with our veterinarians directly.\n\nHow can I help you today?`
        : `வணக்கம்! 👋 நான் உங்கள் AI செல்லப்பிராணி உதவியாளர். ${pet?.name || 'உங்கள் செல்லப்பிராணி'} பற்றிய கேள்விகளுக்கு உதவ இங்கே இருக்கிறேன்.\n\nகுறிப்பு: நான் பொதுவான வழிகாட்டுதல்களை வழங்க முடியும், ஆனால் அவசர சூழ்நிலைகளுக்கு எங்கள் கால்நடை மருத்துவர்களை அணுகவும்.\n\nஇன்று நான் எப்படி உதவ முடியும்?`,
      contentType: 'text',
      timestamp: Timestamp.now()
    };

    try {
      const newConsultation = {
        userId: firebaseUser.uid,
        petId: petId,
        messages: [welcomeMessage],
        messageCount: 0,
        limitReached: false,
        escalatedToHuman: false,
        sessionStartedAt: Timestamp.now(),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      const docRef = await addDoc(collection(db, 'ai_consultations'), newConsultation);
      setConsultation({ id: docRef.id, ...newConsultation } as AIConsultation);
      setMessages([welcomeMessage]);
    } catch (error) {
      console.error('Error creating consultation:', error);
    }
  };

  const checkForEmergency = (text: string): boolean => {
    const lowerText = text.toLowerCase();
    return ESCALATION_KEYWORDS.some(keyword => lowerText.includes(keyword));
  };

  const sendMessage = async () => {
    if (!input.trim() || !consultation || !user || sending || !db) return;

    const userMessage: AIConsultationMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: input.trim(),
      contentType: 'text',
      timestamp: Timestamp.now()
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setSending(true);

    // Check for emergency
    const isEmergency = checkForEmergency(input);

    try {
      // Call AI API
      const response = await fetch('/api/ai/consultation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
          petInfo: pet,
          language,
          isEmergency
        })
      });

      const data = await response.json();
      
      const aiMessage: AIConsultationMessage = {
        id: `msg_${Date.now() + 1}`,
        role: 'assistant',
        content: data.response || 'I apologize, but I encountered an issue. Please try again.',
        contentType: 'text',
        timestamp: Timestamp.now()
      };

      const newMessages = [...updatedMessages, aiMessage];
      setMessages(newMessages);

      // Update consultation in Firestore
      const newMessageCount = (consultation.messageCount || 0) + 1;
      const shouldLimit = newMessageCount >= MAX_FREE_MESSAGES;
      const shouldEscalate = isEmergency || data.shouldEscalate;

      await updateDoc(doc(db, 'ai_consultations', consultation.id), {
        messages: newMessages,
        messageCount: newMessageCount,
        limitReached: shouldLimit,
        escalatedToHuman: shouldEscalate,
        escalationReason: shouldEscalate ? (isEmergency ? 'Emergency detected' : data.escalationReason) : null,
        updatedAt: Timestamp.now()
      });

      if (shouldLimit) {
        setLimitReached(true);
      }

    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: AIConsultationMessage = {
        id: `msg_${Date.now() + 1}`,
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again or contact our clinic directly.',
        contentType: 'text',
        timestamp: Timestamp.now()
      };
      setMessages([...updatedMessages, errorMessage]);
    } finally {
      setSending(false);
    }
  };

  const endSession = async () => {
    if (!consultation || !db) return;

    try {
      await updateDoc(doc(db, 'ai_consultations', consultation.id), {
        sessionEndedAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      });
      router.push('/consultations');
    } catch (error) {
      console.error('Error ending session:', error);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/consultations" className="text-gray-600 hover:text-purple-600">
              ← Back
            </Link>
            <div className="flex items-center gap-2">
              <span className="text-2xl">🤖</span>
              <div>
                <h1 className="font-semibold text-gray-800">AI Consultation</h1>
                <p className="text-xs text-gray-500">{pet?.name} • {messages.length - 1}/{MAX_FREE_MESSAGES} messages</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'ta')}
              className="text-sm border rounded-lg px-2 py-1"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
            </select>
            <button
              onClick={endSession}
              className="text-sm text-red-600 hover:text-red-700"
            >
              End Session
            </button>
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  message.role === 'user'
                    ? 'bg-purple-600 text-white rounded-br-sm'
                    : 'bg-white text-gray-800 rounded-bl-sm shadow-sm'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="bg-white rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Limit Reached Banner */}
      {limitReached && (
        <div className="bg-amber-50 border-t border-amber-200 px-4 py-3">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">⚠️</span>
                <div>
                  <p className="font-medium text-amber-800">Free consultation limit reached</p>
                  <p className="text-sm text-amber-600">For more detailed guidance, please book a consultation with our veterinarians.</p>
                </div>
              </div>
              <Link
                href={`/consultations/book?petId=${petId}&type=online_video`}
                className="bg-amber-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-amber-700"
              >
                Book Consultation
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="bg-white border-t px-4 py-3">
        <div className="max-w-4xl mx-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={limitReached ? "Session limit reached..." : language === 'en' ? "Type your question..." : "உங்கள் கேள்வியை தட்டச்சு செய்யவும்..."}
              disabled={limitReached || sending}
              className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-gray-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || limitReached || sending}
              className="bg-purple-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {sending ? '...' : 'Send'}
            </button>
          </form>
          <p className="text-xs text-gray-500 mt-2 text-center">
            AI responses are for general guidance only. Always consult a veterinarian for medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
