import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_AI_API_KEY || '' });

const SYSTEM_PROMPT = `You are an AI veterinary assistant for S.S Pet Clinic, Madurai. Your role is to:

1. Provide helpful, accurate general guidance about pet health, diet, and care
2. Ask clarifying questions to better understand the pet's situation
3. Always recommend consulting a veterinarian for serious concerns
4. Be empathetic and supportive to pet owners
5. Recognize emergency situations and immediately recommend professional help

IMPORTANT GUIDELINES:
- Never diagnose medical conditions definitively
- Always err on the side of caution for health concerns
- For emergencies (bleeding, unconscious, seizure, poison, difficulty breathing), immediately recommend emergency veterinary care
- Provide practical, actionable advice when appropriate
- Be culturally sensitive (this is for users in Tamil Nadu, India)

When responding:
- Keep responses concise but informative
- Use simple language that pet owners can understand
- Include relevant follow-up questions when needed
- Suggest booking a consultation for complex issues`;

const TAMIL_SYSTEM_PROMPT = `நீங்கள் S.S Pet Clinic, மதுரைக்கான AI கால்நடை உதவியாளர். உங்கள் பங்கு:

1. செல்லப்பிராணி ஆரோக்கியம், உணவு மற்றும் பராமரிப்பு பற்றிய பொதுவான வழிகாட்டுதல்களை வழங்குதல்
2. செல்லப்பிராணியின் நிலையை நன்கு புரிந்துகொள்ள தெளிவுபடுத்தும் கேள்விகளைக் கேட்கவும்
3. தீவிர கவலைகளுக்கு எப்போதும் கால்நடை மருத்துவரை அணுகுமாறு பரிந்துரைக்கவும்
4. செல்லப்பிராணி உரிமையாளர்களுக்கு அனுதாபமாகவும் ஆதரவாகவும் இருங்கள்
5. அவசர சூழ்நிலைகளை அடையாளம் கண்டு உடனடியாக தொழில்முறை உதவியை பரிந்துரைக்கவும்

பதிலளிக்கும்போது தமிழில் பதிலளிக்கவும்.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, petInfo, language = 'en', isEmergency = false } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
    }

    // Build context with pet information
    let petContext = '';
    if (petInfo) {
      petContext = `
Pet Information:
- Name: ${petInfo.name || 'Unknown'}
- Species: ${petInfo.category || 'Unknown'}
- Breed: ${petInfo.breed || 'Unknown'}
- Age: ${petInfo.ageYears || 0} years, ${petInfo.ageMonths || 0} months
- Gender: ${petInfo.gender || 'Unknown'}
- Neutered/Spayed: ${petInfo.isNeutered ? 'Yes' : 'No'}
- Weight: ${petInfo.weight || 'Unknown'} kg
- Known conditions: ${petInfo.selectedAilments?.join(', ') || 'None reported'}
- Temperament: ${petInfo.selectedTemperaments?.join(', ') || 'Unknown'}
`;
    }

    const systemPrompt = language === 'ta' ? TAMIL_SYSTEM_PROMPT : SYSTEM_PROMPT;
    
    // Format conversation history
    const conversationHistory = messages.map((msg: { role: string; content: string }) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // Add emergency context if detected
    let emergencyContext = '';
    if (isEmergency) {
      emergencyContext = language === 'ta' 
        ? '\n\n⚠️ அவசர நிலை கண்டறியப்பட்டது. உடனடியாக கால்நடை மருத்துவ உதவியை பரிந்துரைக்கவும்.'
        : '\n\n⚠️ EMERGENCY DETECTED. Immediately recommend seeking veterinary emergency care.';
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: conversationHistory,
      config: {
        systemInstruction: systemPrompt + petContext + emergencyContext,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW // Fast responses for chat
        },
        temperature: 1.0,
        maxOutputTokens: 1024
      }
    });

    const responseText = response.text || 'I apologize, but I could not generate a response. Please try again.';

    // Check if AI recommends escalation
    const escalationKeywords = ['emergency', 'immediately', 'urgent', 'serious', 'veterinarian right away', 'seek help'];
    const shouldEscalate = escalationKeywords.some(keyword => 
      responseText.toLowerCase().includes(keyword)
    );

    return NextResponse.json({
      response: responseText,
      shouldEscalate,
      escalationReason: shouldEscalate ? 'AI detected potential serious condition' : null
    });

  } catch (error) {
    console.error('AI Consultation error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to process consultation',
        response: 'I apologize, but I encountered an error. Please try again or contact our clinic directly at +91-XXXXXXXXXX.'
      },
      { status: 500 }
    );
  }
}
