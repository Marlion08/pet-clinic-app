'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, petService } from '@pet-clinic/firebase';
import type { Pet } from '@pet-clinic/types';

export default function DashboardPage() {
  const router = useRouter();
  const { user, firebaseUser, isLoading, isAuthenticated, signOut } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [isLoadingPets, setIsLoadingPets] = useState(true);

  useEffect(() => {
    if (!isLoading && !firebaseUser) {
      router.push('/login');
    }
    // If authenticated but no profile, redirect to complete profile
    if (!isLoading && firebaseUser && !user) {
      router.push('/register?step=profile');
    }
  }, [isLoading, firebaseUser, user, router]);

  // Fetch user's pets
  useEffect(() => {
    const fetchPets = async () => {
      if (firebaseUser) {
        try {
          const userPets = await petService.getPetsByOwner(firebaseUser.uid);
          setPets(userPets);
        } catch (err) {
          console.error('Failed to fetch pets:', err);
        } finally {
          setIsLoadingPets(false);
        }
      }
    };
    
    if (!isLoading && firebaseUser) {
      fetchPets();
    }
  }, [isLoading, firebaseUser]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  const getRiskColor = (ring: string) => {
    switch (ring) {
      case 'green': return 'ring-green-500';
      case 'yellow': return 'ring-yellow-500';
      case 'orange': return 'ring-orange-500';
      case 'red': return 'ring-red-500';
      default: return 'ring-gray-300';
    }
  };

  const getPetIcon = (category: string) => {
    switch (category) {
      case 'dog': return '🐕';
      case 'cat': return '🐈';
      case 'bird': return '🦜';
      case 'rabbit': return '🐰';
      case 'hamster': return '🐹';
      case 'fish': return '🐠';
      case 'reptile': return '🦎';
      default: return '🐾';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary text-xl font-bold">
                {user?.name?.charAt(0) || '?'}
              </div>
              <div>
                <h1 className="font-bold text-gray-900">Hello, {user?.name?.split(' ')[0]}!</h1>
                <p className="text-sm text-gray-500">
                  {user?.tag === 'guest' ? '👋 Guest User' : 
                   user?.tag === 'online' ? '💻 Online Client' : 
                   '⭐ Regular Client'}
                </p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="text-gray-500 hover:text-gray-700 p-2"
            >
              🚪
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* Welcome Card */}
        <div className="bg-gradient-to-r from-primary to-primary/80 text-white rounded-2xl p-6 mb-6">
          <h2 className="text-2xl font-bold mb-2">Welcome to S.S Pet Clinic</h2>
          <p className="opacity-90 mb-4">Your pet's health companion is ready to help!</p>
          <Link
            href="/pets/add"
            className="inline-block bg-white text-primary px-4 py-2 rounded-lg font-medium hover:bg-gray-100 transition"
          >
            Add Your Pet →
          </Link>
        </div>

        {/* Quick Actions */}
        <h3 className="font-semibold text-gray-900 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <QuickAction
            href="/consultations"
            icon="🩺"
            label="Consultations"
            description="Book or chat with AI"
          />
          <QuickAction
            href="/emergency"
            icon="🚨"
            label="Emergency"
            description="First aid & lost pet"
          />
          <QuickAction
            href="/health"
            icon="❤️"
            label="Health Tracking"
            description="Weight & medications"
          />
          <QuickAction
            href="/services"
            icon="✂️"
            label="Services"
            description="Grooming & boarding"
          />
        </div>

        {/* More Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <QuickAction
            href="/journals"
            icon="📖"
            label="Pet Journal"
            description="Track health daily"
          />
          <QuickAction
            href="/store"
            icon="🛒"
            label="Pet Store"
            description="Shop for your pet"
          />
          <QuickAction
            href="/community"
            icon="👥"
            label="Community"
            description="Connect with others"
          />
          <QuickAction
            href="/achievements"
            icon="🏆"
            label="Achievements"
            description="Badges & rewards"
          />
        </div>

        {/* My Pets Section */}
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900">My Pets</h3>
          {pets.length > 0 && (
            <Link href="/pets/add" className="text-sm text-primary hover:underline">
              + Add Pet
            </Link>
          )}
        </div>
        
        {isLoadingPets ? (
          <div className="bg-white rounded-xl p-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          </div>
        ) : pets.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-center border-2 border-dashed border-gray-200">
            <div className="text-4xl mb-2">🐾</div>
            <p className="text-gray-600 mb-4">No pets added yet</p>
            <Link
              href="/pets/add"
              className="inline-block bg-primary text-white px-4 py-2 rounded-lg font-medium hover:bg-primary/90 transition"
            >
              Add Your First Pet
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pets.map((pet) => (
              <Link
                key={pet.id}
                href={`/pets/${pet.id}`}
                className="bg-white rounded-xl p-4 hover:shadow-md transition"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-3xl ring-4 ${getRiskColor(pet.riskColorRing)}`}>
                    {getPetIcon(pet.category)}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-gray-900">{pet.name}</h4>
                    <p className="text-sm text-gray-500 capitalize">
                      {pet.category} • {pet.breed || 'Unknown breed'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {pet.ageInMonths ? `${Math.floor(pet.ageInMonths / 12)}y ${pet.ageInMonths % 12}m` : 'Age unknown'}
                      {' • '}
                      {pet.gender === 'male' ? '♂' : '♀'}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {!pet.isProfileComplete && (
                      <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full">
                        Incomplete
                      </span>
                    )}
                    {!pet.isVaccinated && (
                      <span className="text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded-full">
                        Needs Vaccine
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Upcoming Section */}
        <div className="mt-6">
          <h3 className="font-semibold text-gray-900 mb-3">Upcoming</h3>
          <div className="bg-white rounded-xl p-4">
            <p className="text-gray-500 text-center py-4">
              No upcoming appointments or reminders
            </p>
          </div>
        </div>

        {/* User Info Card */}
        <div className="mt-6">
          <h3 className="font-semibold text-gray-900 mb-3">Account Info</h3>
          <div className="bg-white rounded-xl p-4 space-y-3">
            <InfoRow label="Phone" value={user?.phone || 'Not set'} />
            <InfoRow label="Email" value={user?.email || 'Not set'} />
            <InfoRow label="Location" value={user?.location?.city || 'Not set'} />
            <InfoRow label="Referral Code" value={user?.referralCode || 'N/A'} />
            <InfoRow 
              label="Account Status" 
              value={
                <span className={`px-2 py-0.5 rounded-full text-xs ${
                  user?.tag === 'regular' ? 'bg-green-100 text-green-700' :
                  user?.tag === 'online' ? 'bg-blue-100 text-blue-700' :
                  'bg-yellow-100 text-yellow-700'
                }`}>
                  {user?.tag?.charAt(0).toUpperCase() + (user?.tag?.slice(1) || '')}
                </span>
              }
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-area-inset">
        <div className="flex justify-around py-2">
          <NavItem href="/dashboard" icon="🏠" label="Home" active />
          <NavItem href="/pets" icon="🐾" label="My Pets" />
          <NavItem href="/store" icon="🛒" label="Store" />
          <NavItem href="/community" icon="👥" label="Community" />
          <NavItem href="/profile" icon="👤" label="Profile" />
        </div>
      </nav>
    </div>
  );
}

function QuickAction({
  href,
  icon,
  label,
  description,
}: {
  href: string;
  icon: string;
  label: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="bg-white rounded-xl p-4 hover:shadow-md transition text-center"
    >
      <div className="text-3xl mb-2">{icon}</div>
      <p className="font-medium text-gray-900 text-sm">{label}</p>
      <p className="text-xs text-gray-500">{description}</p>
    </Link>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value}</span>
    </div>
  );
}

function NavItem({
  href,
  icon,
  label,
  active = false,
}: {
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center py-1 px-3 ${
        active ? 'text-primary' : 'text-gray-600 hover:text-primary'
      }`}
    >
      <span className="text-xl">{icon}</span>
      <span className="text-xs mt-1">{label}</span>
    </Link>
  );
}
