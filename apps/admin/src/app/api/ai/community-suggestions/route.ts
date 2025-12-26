import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

export async function POST(request: NextRequest) {
  try {
    const model = genAI.getGenerativeModel({ 
      model: process.env.GOOGLE_AI_MODEL || 'gemini-3-pro-preview'
    });

    const prompt = `You are a content strategist for S.S Pet Clinic, a veterinary clinic in Madurai, India. 
    Generate 5 engaging social media post ideas for our pet community app. 
    
    Consider these themes:
    - Pet health tips and seasonal care
    - Success stories from our clinic
    - Pet nutrition and diet advice
    - Vaccination and preventive care reminders
    - Fun pet facts and activities
    - Community engagement ideas
    
    Format: Return only 5 post ideas, each on a new line, starting with an emoji. Keep each under 100 characters.
    Focus on Indian pet owners and their needs.`;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 500
      }
    });

    const response = result.response;
    const text = response.text();
    
    // Parse suggestions from response
    const suggestions = text
      .split('\n')
      .filter(line => line.trim())
      .slice(0, 5)
      .map(line => line.trim());

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error('AI suggestions error:', error);
    // Return fallback suggestions
    return NextResponse.json({
      suggestions: [
        "🐕 5 Tips to Keep Your Pet Cool This Summer in Madurai",
        "🎉 Success Story: How early vaccination saved Tommy's life",
        "🍎 Homemade Pet Treats: Easy recipes for busy pet parents",
        "💉 Is your pet's vaccination up to date? Book a checkup today!",
        "🏠 Preparing for monsoon: Pet care essentials you need"
      ]
    });
  }
}
