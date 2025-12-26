// ============================================
// Pet Temperaments AI API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';

// Fallback temperament data by category
const FALLBACK_TEMPERAMENTS: Record<string, Array<{ trait: string; description: string }>> = {
  dog: [
    { trait: 'Playful', description: 'Enjoys games and interactive activities' },
    { trait: 'Loyal', description: 'Strong bond with family members' },
    { trait: 'Protective', description: 'Guards home and family' },
    { trait: 'Friendly', description: 'Welcoming to strangers and other pets' },
    { trait: 'Energetic', description: 'High activity level, needs regular exercise' },
    { trait: 'Calm', description: 'Relaxed demeanor, low energy' },
    { trait: 'Intelligent', description: 'Quick learner, responds well to training' },
    { trait: 'Stubborn', description: 'Can be independent-minded' },
    { trait: 'Anxious', description: 'May show stress in certain situations' },
    { trait: 'Affectionate', description: 'Loves cuddles and physical contact' },
    { trait: 'Alert', description: 'Watchful and aware of surroundings' },
    { trait: 'Good with children', description: 'Patient and gentle with kids' },
    { trait: 'Good with other pets', description: 'Gets along with other animals' },
    { trait: 'Independent', description: 'Content being alone for periods' },
    { trait: 'Vocal', description: 'Tends to bark or make sounds frequently' },
  ],
  cat: [
    { trait: 'Independent', description: 'Self-sufficient and content alone' },
    { trait: 'Affectionate', description: 'Seeks human companionship and cuddles' },
    { trait: 'Playful', description: 'Enjoys toys and interactive games' },
    { trait: 'Curious', description: 'Explores and investigates surroundings' },
    { trait: 'Lazy', description: 'Prefers sleeping and lounging' },
    { trait: 'Vocal', description: 'Meows frequently to communicate' },
    { trait: 'Shy', description: 'Hides from strangers or new situations' },
    { trait: 'Confident', description: 'Bold and outgoing personality' },
    { trait: 'Hunter', description: 'Strong prey drive, likes to chase' },
    { trait: 'Lap cat', description: 'Loves sitting on laps' },
    { trait: 'Territorial', description: 'Protective of their space' },
    { trait: 'Social', description: 'Enjoys company of other cats' },
  ],
  bird: [
    { trait: 'Social', description: 'Thrives on interaction and companionship' },
    { trait: 'Vocal', description: 'Sings, chirps, or talks frequently' },
    { trait: 'Intelligent', description: 'Can learn tricks and words' },
    { trait: 'Playful', description: 'Enjoys toys and activities' },
    { trait: 'Curious', description: 'Investigates new things' },
    { trait: 'Affectionate', description: 'Bonds closely with owners' },
    { trait: 'Nervous', description: 'Easily startled or stressed' },
    { trait: 'Active', description: 'High energy, needs flying space' },
    { trait: 'Quiet', description: 'Makes minimal noise' },
  ],
  rabbit: [
    { trait: 'Curious', description: 'Loves exploring new areas' },
    { trait: 'Affectionate', description: 'Enjoys being petted' },
    { trait: 'Playful', description: 'Binkies and plays with toys' },
    { trait: 'Shy', description: 'Takes time to warm up to people' },
    { trait: 'Social', description: 'Enjoys company of other rabbits' },
    { trait: 'Independent', description: 'Content on their own' },
    { trait: 'Timid', description: 'Easily frightened' },
    { trait: 'Energetic', description: 'Active and needs exercise' },
  ],
  hamster: [
    { trait: 'Nocturnal', description: 'Most active at night' },
    { trait: 'Curious', description: 'Explores their environment' },
    { trait: 'Solitary', description: 'Prefers living alone' },
    { trait: 'Active', description: 'Loves running on wheels' },
    { trait: 'Bitey', description: 'May nip when scared' },
    { trait: 'Friendly', description: 'Enjoys handling' },
    { trait: 'Hoarding', description: 'Stores food in cheeks and nest' },
  ],
  fish: [
    { trait: 'Active', description: 'Constantly swimming and exploring' },
    { trait: 'Peaceful', description: 'Gets along with other fish' },
    { trait: 'Aggressive', description: 'May chase or nip other fish' },
    { trait: 'Shy', description: 'Hides frequently' },
    { trait: 'Curious', description: 'Investigates tank decorations' },
    { trait: 'Social', description: 'Prefers schooling with same species' },
  ],
  turtle: [
    { trait: 'Calm', description: 'Relaxed and slow-moving' },
    { trait: 'Curious', description: 'Explores their enclosure' },
    { trait: 'Solitary', description: 'Content being alone' },
    { trait: 'Basking', description: 'Loves sunbathing under heat lamp' },
    { trait: 'Shy', description: 'Retreats into shell when scared' },
    { trait: 'Active', description: 'Swims and moves frequently' },
  ],
  reptile: [
    { trait: 'Calm', description: 'Generally docile when handled properly' },
    { trait: 'Solitary', description: 'Prefers to be alone' },
    { trait: 'Curious', description: 'Explores their enclosure' },
    { trait: 'Defensive', description: 'May show defensive behavior' },
    { trait: 'Nocturnal', description: 'More active at night' },
    { trait: 'Diurnal', description: 'Active during the day' },
  ],
};

// Default temperaments
const DEFAULT_TEMPERAMENTS = [
  { trait: 'Friendly', description: 'Generally welcoming and approachable' },
  { trait: 'Shy', description: 'Takes time to warm up' },
  { trait: 'Active', description: 'High energy and playful' },
  { trait: 'Calm', description: 'Relaxed and easy-going' },
  { trait: 'Curious', description: 'Likes to explore' },
  { trait: 'Affectionate', description: 'Enjoys companionship' },
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { category } = body;

    if (!category) {
      return NextResponse.json(
        { error: 'Category is required' },
        { status: 400 }
      );
    }

    // Use fallback data - AI integration can be added later
    const temperaments = FALLBACK_TEMPERAMENTS[category.toLowerCase()] || DEFAULT_TEMPERAMENTS;

    return NextResponse.json({ temperaments });
  } catch (error) {
    console.error('Temperaments API error:', error);
    return NextResponse.json(
      { error: 'Failed to generate temperaments', temperaments: DEFAULT_TEMPERAMENTS },
      { status: 200 }
    );
  }
}
