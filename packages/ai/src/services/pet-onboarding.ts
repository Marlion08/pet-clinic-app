// ============================================
// Pet Onboarding AI Service (Gemini 3 Pro)
// ============================================

import { geminiClient, ThinkingLevel } from '../client';
import { PET_ONBOARDING_PROMPTS } from '../prompts';
import type { Pet, PetCategory, Language } from '@pet-clinic/types';

interface AilmentItem {
  name: string;
  description: string;
  riskLevel: 'low' | 'medium' | 'high';
  category: 'age-related' | 'breed-related' | 'general';
}

interface TemperamentItem {
  trait: string;
  description: string;
  isTypicalForBreed: boolean;
}

interface DietRecommendation {
  portionSize: string;
  feedingFrequency: number;
  recommendedFoods: string[];
  recommendedBrands: string[];
  supplements: string[];
  foodsToAvoid: string[];
}

// Store conversation histories for onboarding chats
const onboardingHistories: Map<string, Array<{ role: 'user' | 'model'; content: string }>> = new Map();

class PetOnboardingAI {
  // Start medical history conversation
  async startMedicalHistoryChat(
    sessionId: string,
    pet: Partial<Pet>,
    language: Language = 'en'
  ): Promise<string> {
    const systemPrompt = PET_ONBOARDING_PROMPTS.medicalHistory(pet, language);
    
    // Initialize conversation
    onboardingHistories.set(sessionId, [
      { role: 'user', content: `System Instructions: ${systemPrompt}` },
      { role: 'model', content: language === 'ta' 
        ? `வணக்கம்! ${pet.name || 'உங்கள் செல்லப்பிராணி'} பற்றி சில கேள்விகள் கேட்க விரும்புகிறேன்...`
        : `Hello! I'd like to learn more about ${pet.name || 'your pet'}. Let's start with their medical history...`
      },
    ]);
    
    const history = onboardingHistories.get(sessionId);
    return history && history[1] ? history[1].content : '';
  }

  // Continue medical history conversation
  async continueChat(sessionId: string, message: string): Promise<string> {
    const history = onboardingHistories.get(sessionId);
    if (!history) {
      throw new Error('Onboarding session not found.');
    }

    history.push({ role: 'user', content: message });

    const result = await geminiClient.chat(sessionId, history, {
      thinkingLevel: ThinkingLevel.LOW, // Faster for conversational flow
    });

    history.push({ role: 'model', content: result.text });
    return result.text;
  }

  // End onboarding session
  endSession(sessionId: string): void {
    onboardingHistories.delete(sessionId);
  }

  // Generate ailment checklist based on pet profile
  async generateAilmentChecklist(
    category: PetCategory,
    breed: string,
    ageMonths: number,
    gender: string
  ): Promise<AilmentItem[]> {
    const prompt = PET_ONBOARDING_PROMPTS.generateAilmentChecklist(
      category,
      breed,
      ageMonths,
      gender
    );

    const schema = {
      type: 'object',
      properties: {
        ailments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              description: { type: 'string' },
              riskLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
              category: { type: 'string', enum: ['age-related', 'breed-related', 'general'] },
            },
            required: ['name', 'description', 'riskLevel', 'category'],
          },
        },
      },
      required: ['ailments'],
    };

    const result = await geminiClient.generateJSON<{ ailments: AilmentItem[] }>(
      prompt,
      schema,
      { thinkingLevel: ThinkingLevel.HIGH } // Deep reasoning for medical conditions
    );

    return result.ailments;
  }

  // Generate temperament checklist
  async generateTemperamentList(
    category: PetCategory,
    breed: string
  ): Promise<TemperamentItem[]> {
    const prompt = PET_ONBOARDING_PROMPTS.generateTemperamentList(category, breed);

    const schema = {
      type: 'object',
      properties: {
        temperaments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              trait: { type: 'string' },
              description: { type: 'string' },
              isTypicalForBreed: { type: 'boolean' },
            },
            required: ['trait', 'description', 'isTypicalForBreed'],
          },
        },
      },
      required: ['temperaments'],
    };

    const result = await geminiClient.generateJSON<{ temperaments: TemperamentItem[] }>(
      prompt,
      schema,
      { thinkingLevel: ThinkingLevel.LOW } // Faster for less critical data
    );

    return result.temperaments;
  }

  // Generate diet recommendations
  async generateDietRecommendation(pet: Partial<Pet>): Promise<DietRecommendation> {
    const prompt = PET_ONBOARDING_PROMPTS.dietRecommendation(pet);

    const schema = {
      type: 'object',
      properties: {
        portionSize: { type: 'string' },
        feedingFrequency: { type: 'number' },
        recommendedFoods: { type: 'array', items: { type: 'string' } },
        recommendedBrands: { type: 'array', items: { type: 'string' } },
        supplements: { type: 'array', items: { type: 'string' } },
        foodsToAvoid: { type: 'array', items: { type: 'string' } },
      },
      required: ['portionSize', 'feedingFrequency', 'recommendedFoods', 'recommendedBrands', 'supplements', 'foodsToAvoid'],
    };

    return geminiClient.generateJSON<DietRecommendation>(
      prompt,
      schema,
      { thinkingLevel: ThinkingLevel.HIGH } // Deep reasoning for diet planning
    );
  }
}

export const petOnboardingAI = new PetOnboardingAI();
