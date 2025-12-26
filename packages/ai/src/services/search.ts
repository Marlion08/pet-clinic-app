// ============================================
// Semantic Search AI Service (Gemini 3 Pro)
// ============================================

import { geminiClient, ThinkingLevel } from '../client';
import { SEARCH_PROMPTS } from '../prompts';

interface SearchQuery {
  interpretedQuery: string;
  entities: { type: string; value: string }[];
  filters: Record<string, unknown>;
  suggestedRefinements: string[];
}

interface InsightReport {
  summary: string;
  keyFindings: string[];
  trends: { trend: string; direction: 'up' | 'down' | 'stable'; significance: string }[];
  recommendations: string[];
  dataPoints: { metric: string; value: string; context: string }[];
}

interface UserSegment {
  name: string;
  criteria: string;
  estimatedSize: string;
  characteristics: string[];
  suggestedActions: string[];
}

class SearchAI {
  // Parse natural language search query
  async parseSearchQuery(
    query: string,
    searchContext: 'users' | 'pets' | 'consultations' | 'orders' | 'community'
  ): Promise<SearchQuery> {
    const contextDescriptions = {
      users: 'User database with tags (guest/online/regular), engagement metrics, session data',
      pets: 'Pet profiles with health records, journals, risk levels',
      consultations: 'Consultation records, feedback, success stories',
      orders: 'Store orders, products, inventory',
      community: 'Posts, comments, reports, donations',
    };

    const prompt = `
${SEARCH_PROMPTS.semanticSearch(query, contextDescriptions[searchContext])}

Search Context: ${searchContext}
`;

    const schema = {
      type: 'object',
      properties: {
        interpretedQuery: { type: 'string' },
        entities: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              value: { type: 'string' },
            },
            required: ['type', 'value'],
          },
        },
        filters: { type: 'object' },
        suggestedRefinements: { type: 'array', items: { type: 'string' } },
      },
      required: ['interpretedQuery', 'entities', 'filters', 'suggestedRefinements'],
    };

    return geminiClient.generateJSON<SearchQuery>(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW, // Fast for search parsing
    });
  }

  // Generate insights from data
  async generateInsights(
    data: Record<string, unknown>[],
    analysisType: 
      | 'user_engagement'
      | 'pet_health_trends'
      | 'consultation_outcomes'
      | 'sales_performance'
      | 'community_activity'
  ): Promise<InsightReport> {
    const dataString = JSON.stringify(data.slice(0, 100), null, 2); // Limit data size

    const prompt = SEARCH_PROMPTS.insightGeneration(dataString, analysisType);

    const schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        keyFindings: { type: 'array', items: { type: 'string' } },
        trends: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              trend: { type: 'string' },
              direction: { type: 'string', enum: ['up', 'down', 'stable'] },
              significance: { type: 'string' },
            },
            required: ['trend', 'direction', 'significance'],
          },
        },
        recommendations: { type: 'array', items: { type: 'string' } },
        dataPoints: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              metric: { type: 'string' },
              value: { type: 'string' },
              context: { type: 'string' },
            },
            required: ['metric', 'value', 'context'],
          },
        },
      },
      required: ['summary', 'keyFindings', 'trends', 'recommendations', 'dataPoints'],
    };

    return geminiClient.generateJSON<InsightReport>(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH, // Deep analysis for insights
    });
  }

  // Segment users based on criteria
  async segmentUsers(
    criteria: string,
    userData: Record<string, unknown>[]
  ): Promise<UserSegment[]> {
    const prompt = `
Analyze this user data and create segments based on the criteria:

Criteria: ${criteria}

User Data Sample:
${JSON.stringify(userData.slice(0, 50), null, 2)}

Create meaningful user segments that could be used for:
1. Content targeting
2. Personalization
3. Marketing campaigns
4. Retention strategies

Each segment should have clear characteristics and actionable suggestions.
`;

    const schema = {
      type: 'object',
      properties: {
        segments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              criteria: { type: 'string' },
              estimatedSize: { type: 'string' },
              characteristics: { type: 'array', items: { type: 'string' } },
              suggestedActions: { type: 'array', items: { type: 'string' } },
            },
            required: ['name', 'criteria', 'estimatedSize', 'characteristics', 'suggestedActions'],
          },
        },
      },
      required: ['segments'],
    };

    const result = await geminiClient.generateJSON<{ segments: UserSegment[] }>(
      prompt,
      schema,
      { thinkingLevel: ThinkingLevel.HIGH }
    );

    return result.segments;
  }

  // Answer analytics questions
  async answerAnalyticsQuestion(
    question: string,
    availableData: {
      dataType: string;
      fields: string[];
      sampleSize: number;
    }[]
  ): Promise<{
    answer: string;
    methodology: string;
    limitations: string[];
    suggestedVisualization: string;
    followUpQuestions: string[];
  }> {
    const prompt = `
Answer this analytics question for S.S Pet Clinic:

Question: "${question}"

Available Data:
${availableData.map(d => `- ${d.dataType}: ${d.fields.join(', ')} (${d.sampleSize} records)`).join('\n')}

Provide:
1. A clear answer based on the available data
2. The methodology you would use
3. Any limitations to consider
4. Suggested visualization type
5. Follow-up questions that could provide more insight
`;

    const schema = {
      type: 'object',
      properties: {
        answer: { type: 'string' },
        methodology: { type: 'string' },
        limitations: { type: 'array', items: { type: 'string' } },
        suggestedVisualization: { type: 'string' },
        followUpQuestions: { type: 'array', items: { type: 'string' } },
      },
      required: ['answer', 'methodology', 'limitations', 'suggestedVisualization', 'followUpQuestions'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.HIGH,
    });
  }

  // Find similar records
  async findSimilarRecords(
    targetRecord: Record<string, unknown>,
    recordType: 'pet' | 'consultation' | 'user',
    similarityFocus: string
  ): Promise<{
    similarityQuery: string;
    keyAttributes: string[];
    searchStrategy: string;
  }> {
    const prompt = `
Help find records similar to this one:

Record Type: ${recordType}
Target Record: ${JSON.stringify(targetRecord, null, 2)}
Similarity Focus: ${similarityFocus}

Generate:
1. A query string for semantic similarity search
2. Key attributes to match on
3. Strategy for finding similar records
`;

    const schema = {
      type: 'object',
      properties: {
        similarityQuery: { type: 'string' },
        keyAttributes: { type: 'array', items: { type: 'string' } },
        searchStrategy: { type: 'string' },
      },
      required: ['similarityQuery', 'keyAttributes', 'searchStrategy'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW, // Fast for search queries
    });
  }

  // Generate report summary
  async generateReportSummary(
    reportData: Record<string, unknown>,
    reportType: 'daily' | 'weekly' | 'monthly',
    audience: 'admin' | 'doctor' | 'owner'
  ): Promise<{
    title: string;
    executiveSummary: string;
    highlights: string[];
    concerns: string[];
    actionItems: string[];
  }> {
    const prompt = `
Generate a ${reportType} report summary for ${audience}:

Data:
${JSON.stringify(reportData, null, 2)}

Create a clear, actionable summary appropriate for the audience.
`;

    const schema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        executiveSummary: { type: 'string' },
        highlights: { type: 'array', items: { type: 'string' } },
        concerns: { type: 'array', items: { type: 'string' } },
        actionItems: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'executiveSummary', 'highlights', 'concerns', 'actionItems'],
    };

    return geminiClient.generateJSON(prompt, schema, {
      thinkingLevel: ThinkingLevel.LOW, // Fast for summaries
    });
  }
}

export const searchAI = new SearchAI();
