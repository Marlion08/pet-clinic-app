// ============================================
// Consultation AI Service (Gemini 3 Pro)
// ============================================

import { geminiClient, ThinkingLevel } from '../client';
import { CONSULTATION_PROMPTS } from '../prompts';
import type { Pet, RiskLevel } from '@pet-clinic/types';

interface SymptomAnalysis {
  possibleCauses: string[];
  severity: 'minor' | 'moderate' | 'urgent' | 'emergency';
  immediateCareSteps: string[];
  recommendConsultation: boolean;
  followUpQuestions: string[];
}

interface PreAnalysis {
  possibleConditions: string[];
  urgencyLevel: RiskLevel;
  suggestedQuestions: string[];
  relevantHistoryPoints: string[];
}

interface PhotoAnalysis {
  observations: string[];
  possibleConditions: string[];
  severity: 'minor' | 'moderate' | 'urgent' | 'emergency';
  recommendation: string;
  disclaimer: string;
}

// Store conversation histories for multi-turn consultations
const conversationHistories: Map<string, Array<{ role: 'user' | 'model'; content: string }>> = new Map();

class ConsultationAI {
  // Start a consultation chat session
  async startConsultation(sessionId: string, petContext: string): Promise<string> {
    const systemMessage = CONSULTATION_PROMPTS.systemPrompt + `\n\nPet Context:\n${petContext}`;
    
    // Initialize conversation with system context
    conversationHistories.set(sessionId, [
      { role: 'user', content: `System Instructions: ${systemMessage}` },
      { role: 'model', content: 'I understand. I am ready to assist with the consultation for this pet. How can I help today?' },
    ]);
    
    return 'Consultation session started. How can I help you today?';
  }

  // Send message in consultation (multi-turn with thought signature handling)
  async sendMessage(sessionId: string, message: string): Promise<string> {
    const history = conversationHistories.get(sessionId);
    if (!history) {
      throw new Error('Consultation session not found. Please start a new session.');
    }

    // Add user message to history
    history.push({ role: 'user', content: message });

    // Use Gemini 3 chat with thought signature handling
    const result = await geminiClient.chat(sessionId, history, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep reasoning for medical consultations
    });

    // Add model response to history
    history.push({ role: 'model', content: result.text });

    return result.text;
  }

  // End consultation session
  endConsultation(sessionId: string): void {
    conversationHistories.delete(sessionId);
  }

  // Analyze a specific symptom
  async analyzeSymptom(
    petContext: string,
    symptomDescription: string
  ): Promise<SymptomAnalysis> {
    const prompt = CONSULTATION_PROMPTS.analyzeSymptom(petContext, symptomDescription);

    const schema = {
      type: 'object',
      properties: {
        possibleCauses: { type: 'array', items: { type: 'string' } },
        severity: { type: 'string', enum: ['minor', 'moderate', 'urgent', 'emergency'] },
        immediateCareSteps: { type: 'array', items: { type: 'string' } },
        recommendConsultation: { type: 'boolean' },
        followUpQuestions: { type: 'array', items: { type: 'string' } },
      },
      required: ['possibleCauses', 'severity', 'immediateCareSteps', 'recommendConsultation', 'followUpQuestions'],
    };

    return geminiClient.generateJSON<SymptomAnalysis>(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep reasoning for symptom analysis
    });
  }

  // Generate pre-consultation analysis
  async generatePreAnalysis(
    chiefComplaint: string,
    pet: Pet
  ): Promise<PreAnalysis> {
    const petProfile = `
      Name: ${pet.name}
      Category: ${pet.category}
      Breed: ${pet.breed}
      Age: ${pet.ageInMonths} months
      Gender: ${pet.gender}
      Weight: ${pet.currentWeight} kg
      Vaccinated: ${pet.isVaccinated}
      Known Conditions: ${pet.ailments?.join(', ') || 'None'}
      Current Medications: ${pet.currentMedications?.map(m => m.name).join(', ') || 'None'}
    `;

    const prompt = CONSULTATION_PROMPTS.generatePreAnalysis(chiefComplaint, petProfile);

    const schema = {
      type: 'object',
      properties: {
        possibleConditions: { type: 'array', items: { type: 'string' } },
        urgencyLevel: { type: 'string', enum: ['low', 'mild', 'moderate', 'high', 'critical'] },
        suggestedQuestions: { type: 'array', items: { type: 'string' } },
        relevantHistoryPoints: { type: 'array', items: { type: 'string' } },
      },
      required: ['possibleConditions', 'urgencyLevel', 'suggestedQuestions', 'relevantHistoryPoints'],
    };

    return geminiClient.generateJSON<PreAnalysis>(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH,
    });
  }

  // Analyze symptom photo (with strong disclaimer)
  async analyzeSymptomPhoto(
    imageBase64: string,
    mimeType: string,
    petContext: string,
    symptomDescription: string
  ): Promise<PhotoAnalysis> {
    const prompt = `
You are analyzing a pet health photo for S.S Pet Clinic.

IMPORTANT DISCLAIMER: This is NOT a diagnosis. This is only a preliminary observation to help guide the pet parent. Always recommend professional veterinary consultation.

Pet Context:
${petContext}

Owner's Description:
${symptomDescription}

Analyze the image and provide:
1. Visual observations (what you see)
2. Possible conditions (with uncertainty noted)
3. Severity assessment
4. Recommended next steps
5. Include a clear disclaimer

Be helpful but cautious. When in doubt, recommend professional consultation.
`;

    const response = await geminiClient.analyzeImage(
      imageBase64,
      mimeType,
      prompt,
      'media_resolution_high' // High resolution for medical image analysis
    );

    // Return structured response with disclaimer
    return {
      observations: [response],
      possibleConditions: [],
      severity: 'moderate',
      recommendation: 'Please consult with a veterinarian for proper diagnosis.',
      disclaimer: 'This AI analysis is for informational purposes only and does not constitute veterinary advice. Please consult a licensed veterinarian for proper diagnosis and treatment.',
    };
  }

  // Generate AI advice for doctor to review
  async generateDoctorAIAdvice(
    consultationNotes: string,
    petProfile: string
  ): Promise<{
    dietAdvice: string;
    medicineAdvice: string;
    generalAdvice: string;
  }> {
    const prompt = `
Based on the consultation, generate advice for the doctor to review and approve:

Pet Profile:
${petProfile}

Consultation Notes:
${consultationNotes}

Generate:
1. Diet advice specific to this case
2. Medicine/treatment guidance
3. General care instructions

The doctor will review and modify before sharing with the pet parent.
`;

    const schema = {
      type: 'object',
      properties: {
        dietAdvice: { type: 'string' },
        medicineAdvice: { type: 'string' },
        generalAdvice: { type: 'string' },
      },
      required: ['dietAdvice', 'medicineAdvice', 'generalAdvice'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH,
    });
  }
}

export const consultationAI = new ConsultationAI();
