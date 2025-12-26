import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content, petData, mood, activityLevel, language } = body;

    if (!content) {
      return NextResponse.json({ 
        success: false, 
        error: 'Journal content is required' 
      }, { status: 400 });
    }

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash',
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
      }
    });

    const prompt = `You are an AI veterinary assistant helping pet owners track their pet's health through journaling.

Pet Information:
- Name: ${petData?.name || 'Unknown'}
- Type: ${petData?.category || 'Unknown'}
- Breed: ${petData?.breed || 'Unknown'}
- Age: ${petData?.age ? `${Math.floor(petData.age / 12)} years ${petData.age % 12} months` : 'Unknown'}
- Known ailments: ${petData?.ailments?.join(', ') || 'None'}
- Current medications: ${petData?.medications?.map((m: any) => m.name).join(', ') || 'None'}

Current Journal Entry:
- Mood: ${mood || 'Not specified'}
- Activity Level: ${activityLevel || 'Not specified'}
- Content: ${content}

Language preference: ${language === 'ta' ? 'Tamil' : 'English'}

Please analyze this journal entry and provide:
1. A supportive, empathetic response acknowledging what the pet parent shared
2. Any health insights based on the symptoms or behaviors described
3. Risk assessment (low/mild/moderate/high/critical)
4. Specific concerns if any
5. Actionable recommendations

${language === 'ta' ? 'Please respond in Tamil (தமிழ்).' : 'Please respond in English.'}

Respond in JSON format:
{
  "aiResponse": "Your supportive response and health insights here",
  "riskAssessment": {
    "level": "low|mild|moderate|high|critical",
    "concerns": ["concern1", "concern2"],
    "recommendations": ["recommendation1", "recommendation2"]
  }
}`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    // Parse JSON from response
    let parsedResponse;
    try {
      // Extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedResponse = JSON.parse(jsonMatch[0]);
      } else {
        // If no JSON found, create a default response
        parsedResponse = {
          aiResponse: text,
          riskAssessment: {
            level: 'low',
            concerns: [],
            recommendations: ['Continue regular monitoring', 'Maintain current care routine']
          }
        };
      }
    } catch (parseError) {
      parsedResponse = {
        aiResponse: text,
        riskAssessment: {
          level: 'low',
          concerns: [],
          recommendations: ['Continue regular monitoring', 'Maintain current care routine']
        }
      };
    }

    return NextResponse.json({
      success: true,
      aiResponse: parsedResponse.aiResponse,
      riskAssessment: parsedResponse.riskAssessment
    });
  } catch (error) {
    console.error('Error analyzing journal:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to analyze journal entry' 
    }, { status: 500 });
  }
}
