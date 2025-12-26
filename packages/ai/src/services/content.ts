// ============================================
// Content Generation AI Service (Gemini 3 Pro)
// ============================================

import { geminiClient, ThinkingLevel } from '../client';
import { CONTENT_PROMPTS } from '../prompts';

interface SuccessStoryDraft {
  title: string;
  story: string;
  highlights: string[];
  callToAction: string;
  suggestedHashtags: string[];
}

interface PetOfTheWeekAnnouncement {
  announcement: string;
  funFacts: string[];
  congratsMessage: string;
  engagementPrompt: string;
}

interface TipPost {
  title: string;
  content: string;
  keyPoints: string[];
  disclaimer?: string;
}

interface BreedHealthAlert {
  title: string;
  description: string;
  symptoms: string[];
  preventionTips: string[];
  whenToSeeVet: string;
}

class ContentAI {
  // Generate success story draft
  async generateSuccessStory(
    consultationSummary: string,
    clientFeedback: string,
    petName: string
  ): Promise<SuccessStoryDraft> {
    const prompt = CONTENT_PROMPTS.successStory(consultationSummary, clientFeedback);

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        story: { type: 'string' },
        highlights: { type: 'array', items: { type: 'string' } },
        callToAction: { type: 'string' },
        suggestedHashtags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'story', 'highlights', 'callToAction', 'suggestedHashtags'],
    };

    return geminiClient.generateJSON<SuccessStoryDraft>(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW, // Fast for content generation
    });
  }

  // Generate pet of the week announcement
  async generatePetOfTheWeekAnnouncement(
    petName: string,
    petCategory: string,
    breed: string,
    ownerFirstName: string,
    funFact?: string
  ): Promise<PetOfTheWeekAnnouncement> {
    const petDetails = `
      Pet Name: ${petName}
      Category: ${petCategory}
      Breed: ${breed}
      Owner: ${ownerFirstName}
      Fun Fact: ${funFact || 'Not provided'}
    `;

    const prompt = CONTENT_PROMPTS.petOfTheWeekAnnouncement(petDetails);

    const schema = {
      type: 'object',
      properties: {
        announcement: { type: 'string' },
        funFacts: { type: 'array', items: { type: 'string' } },
        congratsMessage: { type: 'string' },
        engagementPrompt: { type: 'string' },
      },
      required: ['announcement', 'funFacts', 'congratsMessage', 'engagementPrompt'],
    };

    return geminiClient.generateJSON<PetOfTheWeekAnnouncement>(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW,
    });
  }

  // Generate educational tip post
  async generateTipPost(
    topic: string,
    targetPetCategory?: string,
    targetAudience?: 'new_pet_parents' | 'experienced' | 'all'
  ): Promise<TipPost> {
    const prompt = `
Generate an educational tip post for S.S Pet Clinic's community:

Topic: ${topic}
Target Pets: ${targetPetCategory || 'All pets'}
Audience: ${targetAudience || 'All pet parents'}

Create engaging, informative content that:
1. Is easy to understand
2. Provides actionable advice
3. Includes safety disclaimers where needed
4. Encourages engagement

Keep it concise but valuable.
`;

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        content: { type: 'string' },
        keyPoints: { type: 'array', items: { type: 'string' } },
        disclaimer: { type: 'string' },
      },
      required: ['title', 'content', 'keyPoints'],
    };

    return geminiClient.generateJSON<TipPost>(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW,
    });
  }

  // Generate breed-specific health alert
  async generateBreedHealthAlert(
    breed: string,
    petCategory: string,
    condition: string
  ): Promise<BreedHealthAlert> {
    const prompt = `
Generate a breed-specific health alert for pet parents:

Breed: ${breed}
Pet Category: ${petCategory}
Health Condition: ${condition}

Create an informative alert that:
1. Explains the condition clearly
2. Lists symptoms to watch for
3. Provides prevention tips
4. Indicates when to see a vet

Be informative but not alarmist. Encourage proactive care.
`;

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        symptoms: { type: 'array', items: { type: 'string' } },
        preventionTips: { type: 'array', items: { type: 'string' } },
        whenToSeeVet: { type: 'string' },
      },
      required: ['title', 'description', 'symptoms', 'preventionTips', 'whenToSeeVet'],
    };

    return geminiClient.generateJSON<BreedHealthAlert>(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep reasoning for medical content
    });
  }

  // Generate product recommendation content
  async generateProductRecommendation(
    productName: string,
    productCategory: string,
    targetPets: string[],
    benefits: string[]
  ): Promise<{
    headline: string;
    description: string;
    bulletPoints: string[];
    callToAction: string;
  }> {
    const prompt = `
Generate product recommendation content for S.S Pet Clinic's store:

Product: ${productName}
Category: ${productCategory}
Suitable for: ${targetPets.join(', ')}
Key Benefits: ${benefits.join(', ')}

Create compelling but honest content that:
1. Highlights benefits
2. Is specific to the target pets
3. Encourages purchase without being pushy
4. Maintains clinic's trusted voice
`;

    const schema = {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        description: { type: 'string' },
        bulletPoints: { type: 'array', items: { type: 'string' } },
        callToAction: { type: 'string' },
      },
      required: ['headline', 'description', 'bulletPoints', 'callToAction'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW,
    });
  }

  // Generate first-aid guide content
  async generateFirstAidGuide(
    emergencyType: string,
    petCategory: string
  ): Promise<{
    title: string;
    overview: string;
    steps: { step: number; instruction: string; caution?: string }[];
    doNot: string[];
    whenToCallVet: string;
    disclaimer: string;
  }> {
    const prompt = `
Generate a pet first-aid guide:

Emergency Type: ${emergencyType}
Pet Category: ${petCategory}

Create a clear, actionable guide that:
1. Provides step-by-step instructions
2. Includes safety cautions
3. Lists what NOT to do
4. Indicates when professional help is needed
5. Includes strong disclaimer

This is for emergency reference - be clear and direct.
`;

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        overview: { type: 'string' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              step: { type: 'number' },
              instruction: { type: 'string' },
              caution: { type: 'string' },
            },
            required: ['step', 'instruction'],
          },
        },
        doNot: { type: 'array', items: { type: 'string' } },
        whenToCallVet: { type: 'string' },
        disclaimer: { type: 'string' },
      },
      required: ['title', 'overview', 'steps', 'doNot', 'whenToCallVet', 'disclaimer'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep reasoning for emergency content
    });
  }

  // Generate bulk message content
  async generateBulkMessageContent(
    purpose: 'profile_completion' | 'vaccination_reminder' | 'offer_announcement' | 'general',
    targetAudience: string,
    additionalContext?: string
  ): Promise<{
    subject: string;
    message: string;
    callToAction: string;
  }> {
    const purposeDescriptions = {
      profile_completion: 'Remind users to complete their pet profile',
      vaccination_reminder: 'Remind about upcoming or overdue vaccinations',
      offer_announcement: 'Announce special offers or discounts',
      general: 'General clinic announcement',
    };

    const prompt = `
Generate a bulk message for S.S Pet Clinic:

Purpose: ${purposeDescriptions[purpose]}
Target Audience: ${targetAudience}
Additional Context: ${additionalContext || 'None'}

Create a message that:
1. Is friendly and professional
2. Has clear purpose
3. Includes a call-to-action
4. Is concise (suitable for SMS/notification)
`;

    const schema = {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        message: { type: 'string' },
        callToAction: { type: 'string' },
      },
      required: ['subject', 'message', 'callToAction'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW,
    });
  }
}

export const contentAI = new ContentAI();
