// ============================================
// Pet Medical History Chat API Route
// ============================================

import { NextRequest, NextResponse } from 'next/server';

// Store simple conversation state (in production, use Redis or database)
const conversationStore = new Map<string, {
  messages: Array<{ role: 'user' | 'ai'; content: string }>;
  petName: string;
  medicalHistory: string;
  questionIndex: number;
}>();

// Pre-defined follow-up questions
const FOLLOW_UP_QUESTIONS = {
  en: [
    "Has your pet had any surgeries in the past?",
    "Are there any allergies you've noticed (food, environmental, or medication)?",
    "How is their appetite and energy level usually?",
    "Have they had any recent illnesses or health issues?",
    "Are they on any medications or supplements currently?",
    "When was their last vet visit?",
    "Is there anything else about their health I should know?",
  ],
  ta: [
    "உங்கள் செல்லப்பிராணிக்கு கடந்த காலத்தில் ஏதேனும் அறுவை சிகிச்சை செய்யப்பட்டதா?",
    "நீங்கள் கவனித்த ஏதேனும் ஒவ்வாமைகள் உள்ளதா?",
    "அவர்களின் பசி மற்றும் ஆற்றல் நிலை எப்படி இருக்கும்?",
    "சமீபத்தில் ஏதேனும் நோய்கள் அல்லது உடல்நலப் பிரச்சினைகள் இருந்ததா?",
    "தற்போது ஏதேனும் மருந்துகள் அல்லது சப்ளிமெண்ட்ஸ் எடுத்துக்கொள்கிறார்களா?",
  ],
};

const GREETING_MESSAGES = {
  en: (petName: string) => 
    `Hello! I'd like to learn more about ${petName}'s health history. Let's start - can you tell me about any past illnesses, surgeries, or health concerns ${petName} has had?`,
  ta: (petName: string) => 
    `வணக்கம்! ${petName} இன் உடல்நல வரலாறு பற்றி மேலும் அறிய விரும்புகிறேன். ${petName}க்கு கடந்த காலத்தில் ஏதேனும் நோய்கள், அறுவை சிகிச்சைகள் அல்லது உடல்நல கவலைகள் இருந்ததா?`,
};

const ACKNOWLEDGMENT_MESSAGES = {
  en: [
    "Thank you for sharing that. It's helpful to know. ",
    "I appreciate you telling me about that. ",
    "That's good information. ",
    "Thanks for letting me know. ",
  ],
  ta: [
    "அதைப் பகிர்ந்ததற்கு நன்றி. ",
    "அதை சொன்னதற்கு நன்றி. ",
    "நல்ல தகவல். ",
  ],
};

const CLOSING_MESSAGES = {
  en: "Thank you for sharing all this information about your pet's health history. This will help us provide better care. You can always update this information later.",
  ta: "உங்கள் செல்லப்பிராணியின் உடல்நல வரலாறு பற்றிய இந்த தகவலைப் பகிர்ந்ததற்கு நன்றி. இது சிறந்த கவனிப்பை வழங்க உதவும்.",
};

function getRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)] as T;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, sessionId, message, petName, language = 'en' } = body;

    const lang = language === 'ta' ? 'ta' : 'en';

    if (action === 'start') {
      // Start a new conversation
      const greeting = GREETING_MESSAGES[lang](petName || 'your pet');
      
      conversationStore.set(sessionId, {
        messages: [{ role: 'ai', content: greeting }],
        petName: petName || 'your pet',
        medicalHistory: '',
        questionIndex: 0,
      });

      return NextResponse.json({
        message: greeting,
        sessionId,
      });
    }

    if (action === 'continue') {
      let conversation = conversationStore.get(sessionId);
      
      if (!conversation) {
        // Session expired or not found, start fresh
        const greeting = GREETING_MESSAGES[lang](petName || 'your pet');
        conversation = {
          messages: [{ role: 'ai', content: greeting }],
          petName: petName || 'your pet',
          medicalHistory: '',
          questionIndex: 0,
        };
        conversationStore.set(sessionId, conversation);
        return NextResponse.json({
          message: greeting,
          sessionId,
        });
      }

      // Add user message
      conversation.messages.push({ role: 'user', content: message });
      conversation.medicalHistory += `\n${message}`;
      conversation.questionIndex++;

      let aiResponse: string;
      
      // Generate response based on question index
      const questions = FOLLOW_UP_QUESTIONS[lang];
      
      if (conversation.questionIndex >= questions.length) {
        // End of questions
        aiResponse = CLOSING_MESSAGES[lang];
      } else {
        // Ask next question
        const ack = getRandomItem(ACKNOWLEDGMENT_MESSAGES[lang]);
        const nextQuestion = questions[conversation.questionIndex];
        aiResponse = `${ack}${nextQuestion}`;
      }

      conversation.messages.push({ role: 'ai', content: aiResponse });

      return NextResponse.json({
        message: aiResponse,
        medicalHistory: conversation.medicalHistory.trim(),
        messageCount: conversation.questionIndex,
      });
    }

    if (action === 'end') {
      const conversation = conversationStore.get(sessionId);
      const medicalHistory = conversation?.medicalHistory || '';
      
      // Clean up
      conversationStore.delete(sessionId);

      return NextResponse.json({
        message: CLOSING_MESSAGES[lang],
        medicalHistory: medicalHistory.trim(),
      });
    }

    return NextResponse.json(
      { error: 'Invalid action. Use start, continue, or end.' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'Failed to process chat', message: 'Sorry, there was an error. Please try again.' },
      { status: 200 }
    );
  }
}
