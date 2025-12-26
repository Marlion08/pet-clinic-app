// ============================================
// Pet Diet AI API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';

// Diet recommendations by category and weight ranges
const DIET_RECOMMENDATIONS: Record<string, {
  portionGuide: Record<string, string>;
  recommendedFoods: string[];
  supplements: string[];
  brands: string[];
}> = {
  dog: {
    portionGuide: {
      'small': '1/2 to 1 cup per day (for dogs under 10kg)',
      'medium': '1 to 2 cups per day (for dogs 10-25kg)',
      'large': '2 to 3 cups per day (for dogs 25-40kg)',
      'giant': '3 to 4+ cups per day (for dogs over 40kg)',
    },
    recommendedFoods: [
      'High-quality dry kibble',
      'Lean chicken or fish',
      'Rice and vegetables',
      'Eggs (cooked)',
      'Pumpkin (digestive health)',
      'Carrots',
      'Sweet potato',
    ],
    supplements: [
      'Fish oil (Omega-3)',
      'Glucosamine (joint health)',
      'Probiotics (digestive health)',
      'Calcium (for growing puppies)',
      'Multivitamin',
    ],
    brands: [
      'Royal Canin',
      'Pedigree',
      'Drools',
      'Farmina N&D',
      'Orijen',
      'Acana',
      'Hills Science Diet',
      'Purina Pro Plan',
    ],
  },
  cat: {
    portionGuide: {
      'kitten': '3-4 small meals per day',
      'adult': '1/4 to 1/2 cup dry food per day, or 1 can wet food',
      'senior': 'Slightly reduced portions, easier to digest food',
    },
    recommendedFoods: [
      'High-protein dry or wet food',
      'Cooked chicken or fish',
      'Small amounts of cooked egg',
      'Cat grass',
    ],
    supplements: [
      'Taurine (essential for cats)',
      'Omega-3 fatty acids',
      'Hairball control supplements',
      'Probiotics',
    ],
    brands: [
      'Royal Canin',
      'Whiskas',
      'Me-O',
      'Farmina',
      'Hills Science Diet',
      'Purina',
      'Sheba',
    ],
  },
  bird: {
    portionGuide: {
      'small': '1-2 teaspoons of seed mix + fresh foods daily',
      'medium': '2-3 tablespoons of pellets + fresh foods daily',
      'large': '1/4 to 1/2 cup pellets + fruits and vegetables daily',
    },
    recommendedFoods: [
      'Species-appropriate seed mix or pellets',
      'Fresh fruits (apple, banana, berries)',
      'Leafy greens',
      'Cooked eggs',
      'Sprouted seeds',
    ],
    supplements: [
      'Cuttlebone (calcium)',
      'Vitamin drops',
      'Mineral blocks',
    ],
    brands: [
      'Zupreem',
      'Harrisons',
      'Tropican',
      'Kaytee',
      'Vitapol',
    ],
  },
  rabbit: {
    portionGuide: {
      'default': 'Unlimited hay + 1/4 cup pellets per 2kg body weight + fresh veggies',
    },
    recommendedFoods: [
      'Timothy hay (unlimited)',
      'Fresh leafy greens daily',
      'Limited pellets',
      'Occasional fruit treats',
      'Herbs (cilantro, parsley, basil)',
    ],
    supplements: [
      'Vitamin C',
      'Probiotics if digestive issues',
    ],
    brands: [
      'Oxbow',
      'Science Selective',
      'Burgess',
    ],
  },
  hamster: {
    portionGuide: {
      'default': '1-2 tablespoons of hamster mix daily',
    },
    recommendedFoods: [
      'Commercial hamster food mix',
      'Small amounts of fresh vegetables',
      'Occasional fruit treats',
      'Protein (mealworms, boiled egg)',
    ],
    supplements: [
      'Mineral chews',
      'Timothy hay for fiber',
    ],
    brands: [
      'Oxbow',
      'Kaytee',
      'Vitapol',
    ],
  },
  fish: {
    portionGuide: {
      'default': 'Small pinch 1-2 times daily (what they can eat in 2-3 minutes)',
    },
    recommendedFoods: [
      'Species-appropriate flakes or pellets',
      'Frozen or freeze-dried treats',
      'Live food (brine shrimp, bloodworms)',
      'Algae wafers (for bottom feeders)',
    ],
    supplements: [
      'Water conditioner',
      'Vitamin supplements for breeding fish',
    ],
    brands: [
      'Tetra',
      'API',
      'Hikari',
      'Sera',
    ],
  },
  turtle: {
    portionGuide: {
      'default': 'Feed amount equal to head size, 3-4 times per week for adults',
    },
    recommendedFoods: [
      'Commercial turtle pellets',
      'Leafy greens (kale, romaine)',
      'Protein (insects, fish, shrimp)',
      'Occasional fruits',
    ],
    supplements: [
      'Calcium powder',
      'Vitamin D3 (with UVB lighting)',
      'Cuttlebone',
    ],
    brands: [
      'ReptoMin',
      'Zoo Med',
      'Mazuri',
    ],
  },
  reptile: {
    portionGuide: {
      'default': 'Varies by species - consult care guide',
    },
    recommendedFoods: [
      'Species-appropriate insects or vegetables',
      'Gut-loaded feeder insects',
      'Fresh leafy greens',
    ],
    supplements: [
      'Calcium with D3',
      'Multivitamin powder',
    ],
    brands: [
      'Zoo Med',
      'Repashy',
      'Arcadia',
    ],
  },
};

// Default diet info
const DEFAULT_DIET = {
  portionSize: 'Consult with a veterinarian for specific portion sizes',
  recommendedFoods: ['Species-appropriate commercial food', 'Fresh clean water'],
  supplements: ['Consult vet before adding supplements'],
};

function getWeightCategory(category: string, weight: number): string {
  if (category === 'dog') {
    if (weight < 10) return 'small';
    if (weight < 25) return 'medium';
    if (weight < 40) return 'large';
    return 'giant';
  }
  if (category === 'cat') {
    if (weight < 1) return 'kitten';
    if (weight > 6) return 'senior';
    return 'adult';
  }
  return 'default';
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { category, ageMonths, weight } = body;

    if (!category) {
      return NextResponse.json(
        { error: 'Category is required' },
        { status: 400 }
      );
    }

    // Use fallback data - AI integration can be added later
    const categoryData = DIET_RECOMMENDATIONS[category.toLowerCase()];
    
    let dietRecommendation;
    
    if (categoryData) {
      const weightCategory = getWeightCategory(category.toLowerCase(), weight || 5);
      let portionSize = categoryData.portionGuide[weightCategory] || 
                        categoryData.portionGuide['default'] ||
                        Object.values(categoryData.portionGuide)[0];
      
      // Add age-specific notes
      if (ageMonths && ageMonths < 6) {
        portionSize = `Young pet: Feed more frequently (3-4 times/day). ${portionSize}`;
      } else if (ageMonths && ageMonths > 84) {
        portionSize = `Senior pet: May need easier to digest food. ${portionSize}`;
      }
      
      dietRecommendation = {
        portionSize,
        recommendedFoods: categoryData.recommendedFoods,
        supplements: categoryData.supplements,
      };
    } else {
      dietRecommendation = DEFAULT_DIET;
    }

    return NextResponse.json(dietRecommendation);
  } catch (error) {
    console.error('Diet API error:', error);
    return NextResponse.json(
      { error: 'Failed to generate diet recommendations', ...DEFAULT_DIET },
      { status: 200 }
    );
  }
}
