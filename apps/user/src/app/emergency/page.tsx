'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth, db } from '@pet-clinic/firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs,
  addDoc,
  serverTimestamp 
} from 'firebase/firestore';
import type { Pet } from '@pet-clinic/types';

interface FirstAidGuide {
  id: string;
  title: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  steps: string[];
  warnings: string[];
  whenToSeekHelp: string[];
}

const FIRST_AID_GUIDES: FirstAidGuide[] = [
  {
    id: 'choking',
    title: 'Choking',
    category: 'Breathing',
    severity: 'critical',
    steps: [
      'Stay calm and restrain your pet gently',
      'Open mouth carefully and look for visible obstruction',
      'If visible, try to remove with fingers or tweezers (be careful not to push deeper)',
      'For small dogs/cats: Hold upside down, give 5 back blows between shoulder blades',
      'For large dogs: Perform Heimlich maneuver - stand behind, hands below ribcage, quick upward thrusts',
      'Check breathing after each attempt'
    ],
    warnings: [
      'Do not blindly sweep fingers in throat',
      'Be careful of being bitten - distressed pets may bite',
      'If pet loses consciousness, perform CPR'
    ],
    whenToSeekHelp: [
      'Object cannot be removed',
      'Pet loses consciousness',
      'Difficulty breathing continues after removal',
      'Any signs of injury to throat'
    ]
  },
  {
    id: 'bleeding',
    title: 'Bleeding / Wounds',
    category: 'Injury',
    severity: 'high',
    steps: [
      'Apply direct pressure with clean cloth or bandage',
      'Maintain pressure for 5-10 minutes without lifting',
      'If blood soaks through, add more layers (don\'t remove original)',
      'Elevate the wounded area if possible',
      'For severe bleeding, apply pressure to nearest pressure point',
      'Keep pet warm and calm'
    ],
    warnings: [
      'Do not use tourniquets unless absolutely necessary',
      'Do not clean deep wounds - let vet handle',
      'Watch for signs of shock'
    ],
    whenToSeekHelp: [
      'Bleeding doesn\'t stop after 10 minutes',
      'Deep puncture wounds',
      'Wounds near eyes, ears, or joints',
      'Signs of shock (pale gums, rapid breathing)'
    ]
  },
  {
    id: 'poisoning',
    title: 'Poisoning / Toxin Ingestion',
    category: 'Toxic',
    severity: 'critical',
    steps: [
      'Identify what was ingested and how much if possible',
      'Note the time of ingestion',
      'Do NOT induce vomiting unless instructed by vet',
      'Collect sample/packaging of the substance',
      'Keep pet calm and prevent further access to toxin',
      'Call emergency vet immediately'
    ],
    warnings: [
      'Never induce vomiting for corrosives, petroleum products, or sharp objects',
      'Do not give milk or home remedies without vet advice',
      'Some toxins act quickly - time is critical'
    ],
    whenToSeekHelp: [
      'Always seek immediate veterinary care for poisoning',
      'Seizures or tremors',
      'Loss of consciousness',
      'Difficulty breathing'
    ]
  },
  {
    id: 'heatstroke',
    title: 'Heatstroke',
    category: 'Temperature',
    severity: 'critical',
    steps: [
      'Move pet to cool, shaded area immediately',
      'Apply cool (not cold) water to body, especially neck, armpits, groin',
      'Use fan or air conditioning',
      'Offer small amounts of cool water to drink',
      'Place cool wet towels on paw pads',
      'Monitor temperature if possible (normal: 38-39°C / 101-102°F)'
    ],
    warnings: [
      'Do NOT use ice or very cold water (causes blood vessel constriction)',
      'Do NOT force water if pet is unconscious',
      'Stop cooling when temperature reaches 39.4°C (103°F)'
    ],
    whenToSeekHelp: [
      'Temperature above 40°C (104°F)',
      'Vomiting or diarrhea',
      'Collapse or unconsciousness',
      'Bright red tongue/gums turning blue/gray'
    ]
  },
  {
    id: 'seizure',
    title: 'Seizures',
    category: 'Neurological',
    severity: 'high',
    steps: [
      'Keep calm and note the time seizure starts',
      'Clear area of objects that could injure pet',
      'Do NOT restrain the pet or put anything in mouth',
      'Dim lights and reduce noise',
      'Gently talk to pet in soothing voice',
      'Time the seizure duration'
    ],
    warnings: [
      'Pets may bite involuntarily during seizures',
      'Do not put hands near mouth',
      'Pet may be disoriented after seizure'
    ],
    whenToSeekHelp: [
      'First-time seizure',
      'Seizure lasts more than 5 minutes',
      'Multiple seizures in 24 hours',
      'Pet doesn\'t recover within 30 minutes'
    ]
  },
  {
    id: 'fracture',
    title: 'Suspected Fracture',
    category: 'Injury',
    severity: 'high',
    steps: [
      'Keep pet as still as possible',
      'Muzzle if needed (pain may cause biting)',
      'Do NOT attempt to set or splint the bone',
      'Support the injured limb during transport',
      'Use a flat board or stretcher for spinal injuries',
      'Keep pet warm during transport'
    ],
    warnings: [
      'Moving improperly can worsen injury',
      'Watch for signs of shock',
      'Internal injuries may not be visible'
    ],
    whenToSeekHelp: [
      'Always seek veterinary care for suspected fractures',
      'Unable to bear weight on limb',
      'Visible bone or severe swelling',
      'Signs of shock or internal bleeding'
    ]
  },
  {
    id: 'vomiting',
    title: 'Vomiting / Diarrhea',
    category: 'Digestive',
    severity: 'medium',
    steps: [
      'Withhold food for 12-24 hours (water okay in small amounts)',
      'Monitor for blood in vomit or stool',
      'Offer ice chips if refusing water',
      'After 24 hours, offer bland diet (boiled chicken and rice)',
      'Gradually return to normal diet over 3-5 days',
      'Keep pet hydrated'
    ],
    warnings: [
      'Dehydration can occur quickly in small pets',
      'Blood in vomit/stool requires immediate attention',
      'Puppies and kittens are at higher risk'
    ],
    whenToSeekHelp: [
      'Blood in vomit or stool',
      'Vomiting/diarrhea persists more than 24 hours',
      'Signs of dehydration (dry gums, lethargy)',
      'Known ingestion of foreign object or toxin'
    ]
  },
  {
    id: 'eye-injury',
    title: 'Eye Injury',
    category: 'Injury',
    severity: 'high',
    steps: [
      'Prevent pet from rubbing eye (use e-collar if available)',
      'Flush eye gently with clean water or saline',
      'Do NOT remove embedded objects',
      'Cover eye loosely with damp cloth',
      'Keep pet calm and in dim light',
      'Seek immediate veterinary care'
    ],
    warnings: [
      'Never attempt to remove embedded objects',
      'Do not apply pressure to the eye',
      'Eye injuries can worsen rapidly'
    ],
    whenToSeekHelp: [
      'All eye injuries require veterinary attention',
      'Visible damage or foreign object',
      'Excessive tearing or discharge',
      'Pet unable to open eye'
    ]
  }
];

export default function EmergencyPage() {
  const { user, loading: authLoading } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [selectedGuide, setSelectedGuide] = useState<FirstAidGuide | null>(null);
  const [lostPetMode, setLostPetMode] = useState(false);
  const [lostPetDetails, setLostPetDetails] = useState({
    lastSeenLocation: '',
    lastSeenTime: '',
    additionalInfo: '',
    contactNumber: ''
  });
  const [alertSent, setAlertSent] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchPets();
    }
  }, [user]);

  const fetchPets = async () => {
    if (!user) return;
    try {
      const petsQuery = query(
        collection(db, 'pets'),
        where('ownerId', '==', user.uid)
      );
      const snapshot = await getDocs(petsQuery);
      const petsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet));
      setPets(petsData);
    } catch (error) {
      console.error('Error fetching pets:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLostPetAlert = async () => {
    if (!selectedPet || !user) return;
    
    try {
      await addDoc(collection(db, 'lostPetAlerts'), {
        petId: selectedPet.id,
        petName: selectedPet.name,
        petCategory: selectedPet.category,
        petBreed: selectedPet.breed,
        petPhotos: selectedPet.photos || [],
        identificationMarks: selectedPet.identificationMarks || '',
        ownerId: user.uid,
        ownerName: user.displayName || 'Pet Owner',
        ...lostPetDetails,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      // Also create a community post for visibility
      await addDoc(collection(db, 'communityPosts'), {
        type: 'lost_pet',
        authorId: user.uid,
        authorName: user.displayName || 'Pet Owner',
        petId: selectedPet.id,
        title: `🚨 LOST PET: ${selectedPet.name}`,
        content: `Please help! ${selectedPet.name} (${selectedPet.breed} ${selectedPet.category}) is missing. Last seen: ${lostPetDetails.lastSeenLocation} at ${lostPetDetails.lastSeenTime}. ${lostPetDetails.additionalInfo}. Contact: ${lostPetDetails.contactNumber}`,
        images: selectedPet.photos || [],
        isPinned: false,
        likes: [],
        commentCount: 0,
        status: 'active',
        createdAt: serverTimestamp()
      });
      
      setAlertSent(true);
    } catch (error) {
      console.error('Error creating lost pet alert:', error);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default: return 'bg-green-100 text-green-800 border-green-300';
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Emergency Header */}
      <div className="bg-red-600 text-white p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">🚨 Emergency Help</h1>
              <p className="text-red-100">First aid guides and emergency assistance</p>
            </div>
            <Link href="/dashboard" className="text-red-100 hover:text-white">
              ← Back
            </Link>
          </div>
          
          {/* Emergency Contact */}
          <div className="mt-4 bg-red-700 rounded-lg p-4">
            <p className="font-semibold">🏥 S.S Pet Clinic Emergency Line</p>
            <a href="tel:+919876543210" className="text-2xl font-bold hover:underline">
              +91 98765 43210
            </a>
            <p className="text-red-200 text-sm mt-1">Available 24/7 for emergencies</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <button
            onClick={() => setLostPetMode(false)}
            className={`p-4 rounded-lg border-2 transition ${
              !lostPetMode 
                ? 'border-red-500 bg-red-50' 
                : 'border-gray-200 bg-white hover:border-red-300'
            }`}
          >
            <span className="text-3xl">🩺</span>
            <p className="font-semibold mt-2">First Aid Guides</p>
            <p className="text-sm text-gray-600">Step-by-step emergency help</p>
          </button>
          
          <button
            onClick={() => setLostPetMode(true)}
            className={`p-4 rounded-lg border-2 transition ${
              lostPetMode 
                ? 'border-orange-500 bg-orange-50' 
                : 'border-gray-200 bg-white hover:border-orange-300'
            }`}
          >
            <span className="text-3xl">📢</span>
            <p className="font-semibold mt-2">Lost Pet Alert</p>
            <p className="text-sm text-gray-600">Alert the community</p>
          </button>
        </div>

        {lostPetMode ? (
          /* Lost Pet Mode */
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <span>📢</span> Report Lost Pet
            </h2>
            
            {alertSent ? (
              <div className="text-center py-8">
                <div className="text-6xl mb-4">✅</div>
                <h3 className="text-xl font-bold text-green-600 mb-2">Alert Sent Successfully!</h3>
                <p className="text-gray-600 mb-4">
                  Your lost pet alert has been broadcast to the community. 
                  We hope {selectedPet?.name} is found soon!
                </p>
                <div className="space-x-4">
                  <Link 
                    href="/community"
                    className="inline-block bg-teal-600 text-white px-6 py-2 rounded-lg hover:bg-teal-700"
                  >
                    View Community Posts
                  </Link>
                  <button
                    onClick={() => {
                      setAlertSent(false);
                      setSelectedPet(null);
                      setLostPetDetails({
                        lastSeenLocation: '',
                        lastSeenTime: '',
                        additionalInfo: '',
                        contactNumber: ''
                      });
                    }}
                    className="text-gray-600 hover:text-gray-800"
                  >
                    Report Another
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Select Pet */}
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">Select Lost Pet *</label>
                  <div className="grid grid-cols-2 gap-2">
                    {pets.map(pet => (
                      <button
                        key={pet.id}
                        onClick={() => setSelectedPet(pet)}
                        className={`p-3 rounded-lg border-2 text-left transition ${
                          selectedPet?.id === pet.id
                            ? 'border-orange-500 bg-orange-50'
                            : 'border-gray-200 hover:border-orange-300'
                        }`}
                      >
                        <p className="font-semibold">{pet.name}</p>
                        <p className="text-sm text-gray-600">{pet.breed} {pet.category}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedPet && (
                  <>
                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-2">Last Seen Location *</label>
                      <input
                        type="text"
                        value={lostPetDetails.lastSeenLocation}
                        onChange={(e) => setLostPetDetails(prev => ({ ...prev, lastSeenLocation: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        placeholder="e.g., Near Anna Nagar Park, Madurai"
                      />
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-2">Last Seen Time *</label>
                      <input
                        type="datetime-local"
                        value={lostPetDetails.lastSeenTime}
                        onChange={(e) => setLostPetDetails(prev => ({ ...prev, lastSeenTime: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                      />
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-2">Contact Number *</label>
                      <input
                        type="tel"
                        value={lostPetDetails.contactNumber}
                        onChange={(e) => setLostPetDetails(prev => ({ ...prev, contactNumber: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        placeholder="+91 98765 43210"
                      />
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-2">Additional Information</label>
                      <textarea
                        value={lostPetDetails.additionalInfo}
                        onChange={(e) => setLostPetDetails(prev => ({ ...prev, additionalInfo: e.target.value }))}
                        className="w-full p-3 border rounded-lg"
                        rows={3}
                        placeholder="Any distinguishing features, collar color, behavior, etc."
                      />
                    </div>

                    {selectedPet.identificationMarks && (
                      <div className="mb-4 bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm font-medium text-blue-800">Identification Marks on Record:</p>
                        <p className="text-blue-700">{selectedPet.identificationMarks}</p>
                      </div>
                    )}

                    <button
                      onClick={handleLostPetAlert}
                      disabled={!lostPetDetails.lastSeenLocation || !lostPetDetails.lastSeenTime || !lostPetDetails.contactNumber}
                      className="w-full bg-orange-600 text-white py-3 rounded-lg font-semibold hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      🚨 Send Lost Pet Alert
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        ) : selectedGuide ? (
          /* First Aid Guide Detail */
          <div className="bg-white rounded-lg shadow-lg p-6">
            <button
              onClick={() => setSelectedGuide(null)}
              className="text-gray-600 hover:text-gray-800 mb-4"
            >
              ← Back to all guides
            </button>
            
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold">{selectedGuide.title}</h2>
                <p className="text-gray-600">{selectedGuide.category}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getSeverityColor(selectedGuide.severity)}`}>
                {selectedGuide.severity.toUpperCase()}
              </span>
            </div>

            {/* Steps */}
            <div className="mb-6">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <span>📋</span> Steps to Follow
              </h3>
              <ol className="space-y-3">
                {selectedGuide.steps.map((step, index) => (
                  <li key={index} className="flex gap-3 bg-gray-50 p-3 rounded-lg">
                    <span className="flex-shrink-0 w-8 h-8 bg-teal-600 text-white rounded-full flex items-center justify-center font-bold">
                      {index + 1}
                    </span>
                    <p className="pt-1">{step}</p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Warnings */}
            <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2 text-yellow-800">
                <span>⚠️</span> Important Warnings
              </h3>
              <ul className="space-y-2">
                {selectedGuide.warnings.map((warning, index) => (
                  <li key={index} className="flex gap-2 text-yellow-700">
                    <span>•</span>
                    <p>{warning}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* When to Seek Help */}
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2 text-red-800">
                <span>🏥</span> Seek Veterinary Help If:
              </h3>
              <ul className="space-y-2">
                {selectedGuide.whenToSeekHelp.map((item, index) => (
                  <li key={index} className="flex gap-2 text-red-700">
                    <span>•</span>
                    <p>{item}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* Emergency Button */}
            <div className="mt-6 text-center">
              <Link
                href="/consultations/book?type=emergency"
                className="inline-block bg-red-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-red-700"
              >
                🚨 Book Emergency Consultation
              </Link>
            </div>
          </div>
        ) : (
          /* First Aid Guide List */
          <div>
            <h2 className="text-xl font-bold mb-4">First Aid Guides</h2>
            <div className="grid gap-4">
              {FIRST_AID_GUIDES.map(guide => (
                <button
                  key={guide.id}
                  onClick={() => setSelectedGuide(guide)}
                  className="bg-white rounded-lg shadow p-4 text-left hover:shadow-md transition"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{guide.title}</h3>
                      <p className="text-sm text-gray-600">{guide.category}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded text-xs font-medium border ${getSeverityColor(guide.severity)}`}>
                        {guide.severity.toUpperCase()}
                      </span>
                      <span className="text-gray-400">→</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
