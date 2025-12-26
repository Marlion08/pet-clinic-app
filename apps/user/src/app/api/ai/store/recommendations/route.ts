import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

export async function POST(request: NextRequest) {
  try {
    const { pets, products } = await request.json();

    if (!pets || pets.length === 0) {
      return NextResponse.json({ recommendations: [] });
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const prompt = `You are a pet product recommendation AI for S.S Pet Clinic store.

Based on the pet profiles and available products, recommend the most suitable products.

PET PROFILES:
${pets.map((pet: any, idx: number) => `
Pet ${idx + 1}:
- Category: ${pet.category}
- Breed: ${pet.breed}
- Age: ${pet.age} months
- Health Conditions: ${pet.healthConditions?.join(', ') || 'None'}
- Current Diet: ${pet.currentDiet || 'Not specified'}
`).join('\n')}

AVAILABLE PRODUCTS:
${products.map((p: any) => `
- ID: ${p.id}
- Name: ${p.name}
- Category: ${p.category}
- For: ${p.forPetCategories?.join(', ') || 'All pets'}
- Description: ${p.description}
`).join('\n')}

Based on the pet profiles, recommend the top 6 most relevant products. Consider:
1. Pet category compatibility (dog products for dogs, cat products for cats)
2. Age-appropriate products
3. Health condition needs (supplements for health issues)
4. Diet preferences

Return ONLY a JSON array of product IDs in order of relevance. Example:
["product1", "product2", "product3"]

Return ONLY the JSON array, no other text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Extract JSON array from response
    const jsonMatch = text.match(/\[[\s\S]*?\]/);
    if (!jsonMatch) {
      return NextResponse.json({ recommendations: [] });
    }

    const recommendations = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ recommendations });

  } catch (error) {
    console.error('AI recommendations error:', error);
    return NextResponse.json({ recommendations: [] });
  }
}
