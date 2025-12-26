import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_AI_API_KEY || '' });

const SYSTEM_PROMPT = `You are an AI assistant for veterinarians at S.S Pet Clinic, Madurai. Your role is to help generate professional medical advice based on the doctor's diagnosis and examination.

Given the patient information and clinical findings, generate:
1. Diet advice specific to the pet's condition
2. Medicine administration guidance
3. General care instructions for the pet owner

Be professional, accurate, and provide practical advice that can be easily followed by pet owners.
The advice should be appropriate for pets in South India, considering local climate and available resources.

Respond in JSON format with keys: diet, medicine, general`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { chiefComplaint, symptoms, petInfo, history, examination, diagnosis } = body;

    const prompt = `
Patient Information:
- Species: ${petInfo?.category || 'Unknown'}
- Breed: ${petInfo?.breed || 'Unknown'}
- Age: ${petInfo?.ageYears || 0} years, ${petInfo?.ageMonths || 0} months
- Gender: ${petInfo?.gender || 'Unknown'}
- Weight: ${petInfo?.weight || 'Unknown'} kg

Chief Complaint: ${chiefComplaint || 'Not specified'}
Symptoms: ${symptoms?.join(', ') || 'None reported'}
History: ${history || 'Not provided'}
Examination Findings: ${examination || 'Not provided'}
Diagnosis: ${diagnosis || 'Pending'}

Based on the above, generate comprehensive post-consultation advice for the pet owner in JSON format.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW
        },
        temperature: 1.0,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json'
      }
    });

    let advice;
    try {
      const responseText = response.text || '{}';
      advice = JSON.parse(responseText);
    } catch {
      // If JSON parsing fails, create structured response from text
      const text = response.text || '';
      advice = {
        diet: 'Please provide a balanced diet appropriate for your pet\'s condition.',
        medicine: 'Follow the prescribed medication schedule carefully.',
        general: text || 'Monitor your pet closely and contact the clinic if symptoms worsen.'
      };
    }

    return NextResponse.json({ advice });

  } catch (error) {
    console.error('AI Consultation Advice error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to generate advice',
        advice: {
          diet: 'Unable to generate AI advice. Please enter manually.',
          medicine: 'Unable to generate AI advice. Please enter manually.',
          general: 'Unable to generate AI advice. Please enter manually.'
        }
      },
      { status: 500 }
    );
  }
}
