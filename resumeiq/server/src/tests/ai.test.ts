import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  aiSuggestionsSchema,
  singleBulletRewriteResponseSchema,
  getAiSuggestions,
  rewriteBullet
} from '../services/ai.js';

describe('AI Analysis Service', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('validates structured AI suggestions through the Zod schema', () => {
    const validAiPayload = {
      overallAssessment: 'Strong candidate profile with solid backend foundation.',
      strengths: ['Excellent TypeScript proficiency', 'Distributed systems experience'],
      improvements: ['Add more quantifiable impact metrics to recent roles'],
      matchedKeywords: ['react', 'node.js', 'mongodb'],
      missingKeywords: ['kubernetes', 'aws'],
      rewrittenExamples: [
        'Architected distributed event pipeline, reducing latency by [X%].'
      ],
      bulletRewrites: [
        {
          original: 'Worked on database queries.',
          rewritten: 'Optimized MongoDB indexing strategies, reducing query latency by [X%].',
          explanation: 'Replaced passive phrasing with active verb and quantified impact slot.',
          actionVerbUsed: 'Optimized',
          metricPrompt: 'Replace [X%] with your verified query speed improvement.'
        }
      ],
      roleAlignmentTips: ['Highlight Docker and Kubernetes orchestration if applicable.']
    };

    const parsed = aiSuggestionsSchema.safeParse(validAiPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.bulletRewrites).toHaveLength(1);
      expect(parsed.data.bulletRewrites[0].actionVerbUsed).toBe('Optimized');
    }
  });

  it('validates single bullet rewrite schema correctly', () => {
    const validRewrite = {
      original: 'Responsible for leading the frontend team.',
      rewritten: 'Spearheaded frontend engineering team of [number] developers, delivering [project name] on schedule.',
      explanation: 'Uses strong leadership verb and prompts for real team size.',
      actionVerbUsed: 'Spearheaded',
      metricPrompt: 'Insert your actual team size and project outcome.',
      keywordsIncorporated: ['frontend', 'delivering']
    };

    const parsed = singleBulletRewriteResponseSchema.safeParse(validRewrite);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.actionVerbUsed).toBe('Spearheaded');
    }
  });

  it('handles missing API keys with HTTP 503 error', async () => {
    delete process.env.AI_API_KEY;

    await expect(getAiSuggestions('Valid resume text here...')).rejects.toMatchObject({
      message: expect.stringContaining('AI is not configured'),
      status: 503
    });

    await expect(rewriteBullet('Responsible for frontend.')).rejects.toMatchObject({
      message: expect.stringContaining('AI is not configured'),
      status: 503
    });
  });

  it('handles provider rate limits and quota exhaustion with HTTP 429', async () => {
    process.env.AI_API_KEY = 'test-key-mock';

    // Mock fetch returning 429 credit_balance_exhausted
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({
        error: {
          code: 'credit_balance_exhausted',
          message: 'You have no credits remaining.'
        }
      })
    }));

    await expect(getAiSuggestions('Valid resume text here...')).rejects.toMatchObject({
      message: expect.stringContaining('AI provider quota exhausted'),
      status: 429
    });
  });

  it('handles provider authentication failure (401) with HTTP 502', async () => {
    process.env.AI_API_KEY = 'invalid-test-key';

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: { message: 'Incorrect API key provided' }
      })
    }));

    await expect(getAiSuggestions('Valid resume text here...')).rejects.toMatchObject({
      message: expect.stringContaining('Invalid AI_API_KEY'),
      status: 502
    });
  });

  it('handles malformed JSON from provider safely with HTTP 502', async () => {
    process.env.AI_API_KEY = 'test-key-mock';

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: 'This is not valid JSON string...' } }]
      })
    }));

    await expect(getAiSuggestions('Valid resume text here...')).rejects.toMatchObject({
      message: expect.stringContaining('malformed JSON'),
      status: 502
    });
  });
});
