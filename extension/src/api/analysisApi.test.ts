import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from './client';
import { analyzeVideoNotes, isValidNoteAnalysisResponse } from './analysisApi';
import type { NoteAnalysisRequest, NoteAnalysisResponse } from '../types/learning';

const SAMPLE_REQUEST: NoteAnalysisRequest = {
  videoId: 'abc123XYZ',
  videoUrl: 'https://www.youtube.com/watch?v=abc123XYZ',
  title: 'Binary Search Deep Dive',
  selectedCategory: 'DSA',
  language: 'en',
  source: 'youtube_captions',
  segments: [
    { startSeconds: 0, durationSeconds: 5, text: 'Binary search divides the search space in half.' },
  ],
};

const SAMPLE_RESPONSE: NoteAnalysisResponse = {
  videoMetadata: {
    videoId: 'abc123XYZ',
    title: 'Binary Search Deep Dive',
    videoUrl: 'https://www.youtube.com/watch?v=abc123XYZ',
    language: 'en',
    source: 'youtube_captions',
    totalDurationSeconds: 5,
    formattedDuration: '00:05',
    segmentCount: 1,
    wordCount: 8,
  },
  categoryDetection: {
    primaryCategory: 'DSA',
    subcategory: 'User-selected',
    secondaryCategories: [],
    explanation: 'Category explicitly selected by the user.',
    confidenceScore: 1,
    uncertain: false,
    userSelected: true,
  },
  notes: {
    summary: 'Binary search locates elements in sorted arrays in O(log n) time.',
    keyConcepts: [
      {
        name: 'Binary Search',
        explanation: 'Halves search interval each step.',
        groundedInTranscript: true,
      },
    ],
    importantPoints: ['Requires sorted input'],
    topicSections: [{ heading: 'Time & Space Complexity', items: ['O(log n) time'] }],
    examples: [],
    importantTimestamps: [],
    relatedReferences: [],
    revisionQuestions: [],
    supplementaryExplanations: [],
  },
  analysisMetadata: {
    model: 'gemini-2.5-flash',
    promptTemplate: 'dsa-v1',
    chunkCount: 1,
    cached: false,
    processingTimeMs: 420,
    analyzedAt: '2026-12-15T14:00:00Z',
  },
};

describe('analysisApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts payload to /api/v1/notes/analyze and unwraps valid response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: 'Learning notes generated successfully',
          data: SAMPLE_RESPONSE,
          timestamp: '2026-12-15T14:00:00Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await analyzeVideoNotes(SAMPLE_REQUEST, 'http://localhost:8080');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/v1/notes/analyze',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
    expect(response.success).toBe(true);
    expect(isValidNoteAnalysisResponse(response.data)).toBe(true);
  });

  it('surfaces HTTP 429 rate-limit errors as ApiClientError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            status: 429,
            error: 'Too Many Requests',
            message: 'Gemini API rate limit exceeded.',
            path: '/api/v1/notes/analyze',
            timestamp: '2026-12-15T14:00:00Z',
          }),
          { status: 429, headers: { 'content-type': 'application/json' } }
        )
      )
    );

    await expect(analyzeVideoNotes(SAMPLE_REQUEST)).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 429,
      message: 'Gemini API rate limit exceeded.',
    });
  });

  it('rejects incomplete or invalid analysis responses via validator', () => {
    expect(isValidNoteAnalysisResponse(null)).toBe(false);
    expect(
      isValidNoteAnalysisResponse({
        ...SAMPLE_RESPONSE,
        notes: { ...SAMPLE_RESPONSE.notes, summary: '   ' },
      })
    ).toBe(false);
  });

  it('throws ApiClientError with status 0 on network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(analyzeVideoNotes(SAMPLE_REQUEST)).rejects.toBeInstanceOf(ApiClientError);
  });
});
