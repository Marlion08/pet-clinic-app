// ============================================
// Pet Ailments AI API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';

// Fallback ailment data by category for when AI is unavailable
const FALLBACK_AILMENTS: Record<string, Array<{ name: string; description: string; riskLevel: string }>> = {
  dog: [
    { name: 'Hip Dysplasia', description: 'Joint condition common in larger breeds causing mobility issues', riskLevel: 'medium' },
    { name: 'Parvovirus', description: 'Highly contagious viral illness affecting puppies', riskLevel: 'high' },
    { name: 'Dental Disease', description: 'Buildup of plaque and tartar leading to gum disease', riskLevel: 'low' },
    { name: 'Skin Allergies', description: 'Allergic reactions causing itching and skin irritation', riskLevel: 'low' },
    { name: 'Ear Infections', description: 'Bacterial or yeast infections in the ear canal', riskLevel: 'low' },
    { name: 'Obesity', description: 'Excess weight leading to various health complications', riskLevel: 'medium' },
    { name: 'Tick Fever', description: 'Tick-borne diseases common in India', riskLevel: 'high' },
    { name: 'Gastric Issues', description: 'Digestive problems including vomiting and diarrhea', riskLevel: 'medium' },
  ],
  cat: [
    { name: 'Kidney Disease', description: 'Common in older cats, affects kidney function', riskLevel: 'high' },
    { name: 'Feline Lower Urinary Tract Disease', description: 'Urinary issues causing discomfort', riskLevel: 'medium' },
    { name: 'Hyperthyroidism', description: 'Overactive thyroid gland in older cats', riskLevel: 'medium' },
    { name: 'Dental Disease', description: 'Gum disease and tooth problems', riskLevel: 'low' },
    { name: 'Hairballs', description: 'Accumulated hair in digestive tract', riskLevel: 'low' },
    { name: 'Upper Respiratory Infections', description: 'Viral or bacterial infections affecting breathing', riskLevel: 'medium' },
    { name: 'Feline Panleukopenia', description: 'Highly contagious viral disease', riskLevel: 'high' },
  ],
  bird: [
    { name: 'Psittacosis', description: 'Bacterial infection that can spread to humans', riskLevel: 'high' },
    { name: 'Feather Plucking', description: 'Self-mutilation behavior often due to stress', riskLevel: 'medium' },
    { name: 'Respiratory Infections', description: 'Breathing difficulties and nasal discharge', riskLevel: 'high' },
    { name: 'Nutritional Deficiencies', description: 'Lack of proper vitamins and minerals', riskLevel: 'medium' },
    { name: 'Egg Binding', description: 'Female birds unable to pass eggs (females only)', riskLevel: 'high' },
  ],
  rabbit: [
    { name: 'GI Stasis', description: 'Digestive slowdown that can be life-threatening', riskLevel: 'high' },
    { name: 'Dental Problems', description: 'Overgrown teeth causing eating difficulties', riskLevel: 'medium' },
    { name: 'Snuffles', description: 'Upper respiratory infection with nasal discharge', riskLevel: 'medium' },
    { name: 'Ear Mites', description: 'Parasitic infection causing head shaking', riskLevel: 'low' },
    { name: 'Flystrike', description: 'Maggot infestation requiring emergency care', riskLevel: 'high' },
  ],
  fish: [
    { name: 'Ich (White Spot Disease)', description: 'Parasitic infection showing white spots', riskLevel: 'medium' },
    { name: 'Fin Rot', description: 'Bacterial infection causing fin deterioration', riskLevel: 'medium' },
    { name: 'Swim Bladder Disease', description: 'Buoyancy problems affecting swimming', riskLevel: 'medium' },
    { name: 'Dropsy', description: 'Fluid accumulation causing bloating', riskLevel: 'high' },
  ],
  hamster: [
    { name: 'Wet Tail', description: 'Serious bacterial infection causing diarrhea', riskLevel: 'high' },
    { name: 'Respiratory Infections', description: 'Breathing difficulties and sneezing', riskLevel: 'medium' },
    { name: 'Skin Mites', description: 'Parasites causing hair loss and itching', riskLevel: 'low' },
    { name: 'Diabetes', description: 'Common in dwarf hamsters', riskLevel: 'medium' },
  ],
  turtle: [
    { name: 'Shell Rot', description: 'Bacterial or fungal infection of the shell', riskLevel: 'medium' },
    { name: 'Respiratory Infection', description: 'Breathing difficulties, often from poor habitat', riskLevel: 'high' },
    { name: 'Metabolic Bone Disease', description: 'Calcium deficiency affecting shell and bones', riskLevel: 'high' },
    { name: 'Eye Infections', description: 'Swollen or closed eyes', riskLevel: 'medium' },
  ],
  reptile: [
    { name: 'Metabolic Bone Disease', description: 'Calcium/vitamin D3 deficiency', riskLevel: 'high' },
    { name: 'Respiratory Infections', description: 'Common in snakes and lizards', riskLevel: 'high' },
    { name: 'Mouth Rot', description: 'Bacterial infection of the mouth', riskLevel: 'medium' },
    { name: 'Parasites', description: 'Internal and external parasites', riskLevel: 'medium' },
  ],
};

// Default ailments for unknown categories
const DEFAULT_AILMENTS = [
  { name: 'Parasites', description: 'Internal or external parasitic infections', riskLevel: 'medium' },
  { name: 'Nutritional Deficiency', description: 'Lack of proper nutrients in diet', riskLevel: 'medium' },
  { name: 'Skin Conditions', description: 'Various skin problems and infections', riskLevel: 'low' },
  { name: 'Respiratory Issues', description: 'Breathing difficulties or infections', riskLevel: 'medium' },
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { category, breed, ageMonths, gender } = body;

    if (!category) {
      return NextResponse.json(
        { error: 'Category is required' },
        { status: 400 }
      );
    }

    // Use fallback data - AI integration can be added later
    let ailments = FALLBACK_AILMENTS[category.toLowerCase()] || DEFAULT_AILMENTS;
    
    // Filter by age if provided
    if (ageMonths && ageMonths < 12) {
      // Keep all but add a note that some are more common in young pets
      ailments = ailments.map(a => ({
        ...a,
        description: a.name.includes('Parvo') || a.name.includes('young') 
          ? `${a.description} - More common in young pets`
          : a.description
      }));
    }

    // Add breed-specific note if breed provided
    if (breed && breed !== 'mixed_breed') {
      // Just return the ailments for now, breed-specific logic can be enhanced
    }

    return NextResponse.json({ ailments });
  } catch (error) {
    console.error('Ailments API error:', error);
    return NextResponse.json(
      { error: 'Failed to generate ailments', ailments: DEFAULT_AILMENTS },
      { status: 200 } // Return 200 with fallback data
    );
  }
}
