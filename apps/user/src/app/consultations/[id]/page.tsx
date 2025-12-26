'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth, db, doc, getDoc, updateDoc, Timestamp } from '@pet-clinic/firebase';
import type { Appointment, Pet, ConsultationRecord, ConsultationFeedback } from '@pet-clinic/types';

export default function AppointmentDetailPage() {
  const { user, firebaseUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const appointmentId = params.id as string;

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);
  const [consultationRecord, setConsultationRecord] = useState<ConsultationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [feedback, setFeedback] = useState({
    overallRating: 5,
    doctorRating: 5,
    comments: '',
    hasConcerns: false,
    concernDetails: ''
  });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, authLoading, router]);

  useEffect(() => {
    if (firebaseUser && appointmentId) {
      fetchAppointmentDetails();
    }
  }, [firebaseUser, appointmentId]);

  const fetchAppointmentDetails = async () => {
    if (!db) {
      console.error('Database not initialized');
      setLoading(false);
      return;
    }
    
    try {
      // Fetch appointment
      const appointmentDoc = await getDoc(doc(db, 'appointments', appointmentId));
      if (!appointmentDoc.exists()) {
        router.push('/consultations');
        return;
      }
      
      const appointmentData = { id: appointmentDoc.id, ...appointmentDoc.data() } as Appointment;
      setAppointment(appointmentData);

      // Fetch pet
      const petDoc = await getDoc(doc(db, 'pets', appointmentData.petId));
      if (petDoc.exists()) {
        setPet({ id: petDoc.id, ...petDoc.data() } as Pet);
      }

      // Fetch consultation record if completed
      if (appointmentData.status === 'completed') {
        const recordDoc = await getDoc(doc(db, 'consultation_records', appointmentId));
        if (recordDoc.exists()) {
          setConsultationRecord({ id: recordDoc.id, ...recordDoc.data() } as ConsultationRecord);
        }
      }
    } catch (error) {
      console.error('Error fetching appointment:', error);
    } finally {
      setLoading(false);
    }
  };

  const cancelAppointment = async () => {
    if (!appointment || !db || !confirm('Are you sure you want to cancel this appointment?')) return;

    try {
      await updateDoc(doc(db, 'appointments', appointment.id), {
        status: 'cancelled',
        updatedAt: Timestamp.now()
      });
      setAppointment({ ...appointment, status: 'cancelled' });
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      alert('Failed to cancel appointment');
    }
  };

  const submitFeedback = async () => {
    if (!appointment || !firebaseUser || !db) return;

    setSubmittingFeedback(true);
    try {
      const feedbackData: Partial<ConsultationFeedback> = {
        id: `feedback_${appointment.id}`,
        consultationId: appointment.id,
        userId: firebaseUser.uid,
        overallRating: feedback.overallRating,
        doctorRating: feedback.doctorRating,
        comments: feedback.comments,
        hasConcerns: feedback.hasConcerns,
        concernDetails: feedback.hasConcerns ? feedback.concernDetails : undefined,
        isTestimonial: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      // Save feedback
      await updateDoc(doc(db, 'appointments', appointment.id), {
        feedback: feedbackData,
        updatedAt: Timestamp.now()
      });

      setShowFeedbackForm(false);
      alert('Thank you for your feedback!');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert('Failed to submit feedback');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled':
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
      case 'no_show':
        return 'bg-red-100 text-red-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'pending_payment':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'ai': return '🤖 AI Consultation';
      case 'online_video': return '📹 Video Call';
      case 'online_voice': return '📞 Voice Call';
      case 'offline_booking': return '🏥 Clinic Visit';
      case 'offline_walkin': return '🚶 Walk-in';
      default: return type;
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Appointment not found</p>
          <Link href="/consultations" className="text-teal-600 hover:underline">
            Back to Consultations
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-cyan-100">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/consultations" className="text-gray-600 hover:text-teal-600">
              ← Back
            </Link>
            <h1 className="font-semibold text-gray-800">Appointment Details</h1>
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(appointment.status)}`}>
            {appointment.status.replace('_', ' ')}
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Appointment Info */}
        <div className="bg-white rounded-2xl p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-4">
              <div className="text-4xl">
                {pet?.category === 'dog' ? '🐕' : pet?.category === 'cat' ? '🐱' : '🐾'}
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-800">{pet?.name}</h2>
                <p className="text-gray-500">{getTypeLabel(appointment.type)}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-gray-600">📅 Date & Time</span>
              <span className="font-medium text-gray-800">{formatDate(appointment.scheduledAt)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-gray-600">⏱️ Duration</span>
              <span className="font-medium text-gray-800">{appointment.duration} minutes</span>
            </div>
            {appointment.doctorName && (
              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-gray-600">👨‍⚕️ Doctor</span>
                <span className="font-medium text-gray-800">Dr. {appointment.doctorName}</span>
              </div>
            )}
            <div className="flex items-center justify-between py-2 border-b">
              <span className="text-gray-600">💳 Payment</span>
              <span className={`font-medium ${appointment.paymentStatus === 'paid' ? 'text-green-600' : 'text-amber-600'}`}>
                {appointment.paymentStatus === 'paid' ? '✓ Paid' : 'Pending'} 
                {appointment.amount ? ` - ₹${appointment.amount}` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Chief Complaint */}
        <div className="bg-white rounded-2xl p-6">
          <h3 className="font-semibold text-gray-800 mb-3">📝 Reason for Visit</h3>
          <p className="text-gray-700">{appointment.chiefComplaint}</p>
          {appointment.symptoms && appointment.symptoms.length > 0 && (
            <div className="mt-3">
              <span className="text-sm text-gray-500">Symptoms:</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {appointment.symptoms.map((symptom, i) => (
                  <span key={i} className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-sm">
                    {symptom}
                  </span>
                ))}
              </div>
            </div>
          )}
          {appointment.additionalNotes && (
            <div className="mt-3">
              <span className="text-sm text-gray-500">Additional Notes:</span>
              <p className="text-gray-700 mt-1">{appointment.additionalNotes}</p>
            </div>
          )}
        </div>

        {/* Video Call Button - for scheduled online consultations */}
        {(appointment.status === 'scheduled' || appointment.status === 'confirmed') && 
         (appointment.type === 'online_video' || appointment.type === 'online_voice') && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6">
            <h3 className="font-semibold text-gray-800 mb-2">📹 Join Consultation</h3>
            <p className="text-gray-600 text-sm mb-4">
              Your consultation link will be available 5 minutes before the scheduled time.
            </p>
            <button
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-medium hover:bg-blue-700 transition-colors"
              onClick={() => alert('Video call feature coming soon!')}
            >
              Join Video Call
            </button>
          </div>
        )}

        {/* Consultation Record - after completion */}
        {consultationRecord && (
          <div className="bg-white rounded-2xl p-6">
            <h3 className="font-semibold text-gray-800 mb-4">📋 Consultation Notes</h3>
            
            {consultationRecord.diagnosis && (
              <div className="mb-4">
                <span className="text-sm text-gray-500">Diagnosis:</span>
                <p className="text-gray-800 font-medium">{consultationRecord.diagnosis}</p>
              </div>
            )}

            {consultationRecord.prescription && (
              <div className="mb-4">
                <span className="text-sm text-gray-500">Prescription:</span>
                <div className="bg-gray-50 rounded-lg p-4 mt-2">
                  {consultationRecord.prescription.medications?.map((med, i) => (
                    <div key={i} className="py-2 border-b last:border-0">
                      <p className="font-medium text-gray-800">{med.name}</p>
                      <p className="text-sm text-gray-600">
                        {med.dosage} • {med.frequency} • {med.duration}
                      </p>
                      {med.instructions && (
                        <p className="text-sm text-gray-500 mt-1">{med.instructions}</p>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  className="mt-3 w-full bg-teal-100 text-teal-700 py-2 rounded-lg font-medium hover:bg-teal-200 transition-colors"
                  onClick={() => alert('Purchase from store feature coming soon!')}
                >
                  🛒 Buy Medicines from Store
                </button>
              </div>
            )}

            {consultationRecord.dietAdvice && (
              <div className="mb-4">
                <span className="text-sm text-gray-500">Diet Advice:</span>
                <p className="text-gray-700 mt-1">{consultationRecord.dietAdvice}</p>
              </div>
            )}

            {consultationRecord.generalAdvice && (
              <div className="mb-4">
                <span className="text-sm text-gray-500">General Advice:</span>
                <p className="text-gray-700 mt-1">{consultationRecord.generalAdvice}</p>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="space-y-3">
          {appointment.status === 'pending_payment' && (
            <Link
              href={`/consultations/payment?appointmentId=${appointment.id}`}
              className="block w-full bg-teal-600 text-white py-3 rounded-xl font-medium text-center hover:bg-teal-700 transition-colors"
            >
              Complete Payment - ₹{appointment.amount}
            </Link>
          )}

          {(appointment.status === 'scheduled' || appointment.status === 'confirmed' || appointment.status === 'pending_payment') && (
            <button
              onClick={cancelAppointment}
              className="w-full bg-red-100 text-red-700 py-3 rounded-xl font-medium hover:bg-red-200 transition-colors"
            >
              Cancel Appointment
            </button>
          )}

          {appointment.status === 'completed' && !showFeedbackForm && (
            <button
              onClick={() => setShowFeedbackForm(true)}
              className="w-full bg-amber-100 text-amber-700 py-3 rounded-xl font-medium hover:bg-amber-200 transition-colors"
            >
              ⭐ Leave Feedback
            </button>
          )}
        </div>

        {/* Feedback Form */}
        {showFeedbackForm && (
          <div className="bg-white rounded-2xl p-6">
            <h3 className="font-semibold text-gray-800 mb-4">⭐ Your Feedback</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-600 mb-2">Overall Experience</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setFeedback({ ...feedback, overallRating: star })}
                      className={`text-3xl ${feedback.overallRating >= star ? 'text-yellow-400' : 'text-gray-300'}`}
                    >
                      ⭐
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Comments (optional)</label>
                <textarea
                  value={feedback.comments}
                  onChange={(e) => setFeedback({ ...feedback, comments: e.target.value })}
                  placeholder="Share your experience..."
                  rows={3}
                  className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={feedback.hasConcerns}
                    onChange={(e) => setFeedback({ ...feedback, hasConcerns: e.target.checked })}
                    className="rounded"
                  />
                  <span className="text-sm text-gray-600">I have concerns to report</span>
                </label>
                {feedback.hasConcerns && (
                  <textarea
                    value={feedback.concernDetails}
                    onChange={(e) => setFeedback({ ...feedback, concernDetails: e.target.value })}
                    placeholder="Please describe your concerns..."
                    rows={2}
                    className="w-full mt-2 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowFeedbackForm(false)}
                  className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={submitFeedback}
                  disabled={submittingFeedback}
                  className="flex-1 bg-teal-600 text-white py-3 rounded-xl font-medium hover:bg-teal-700 disabled:bg-gray-300 transition-colors"
                >
                  {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Follow-up Suggestion */}
        {appointment.followUpRecommended && (
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6">
            <h3 className="font-semibold text-gray-800 mb-2">📅 Follow-up Recommended</h3>
            <p className="text-gray-600 text-sm mb-4">
              The doctor has recommended a follow-up consultation.
            </p>
            <Link
              href={`/consultations/book?petId=${appointment.petId}&type=${appointment.type}`}
              className="block w-full bg-purple-600 text-white py-3 rounded-xl font-medium text-center hover:bg-purple-700 transition-colors"
            >
              Book Follow-up Appointment
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
