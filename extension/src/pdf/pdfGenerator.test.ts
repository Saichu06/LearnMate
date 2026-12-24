import { describe, expect, it } from 'vitest';
import type { LearningRecord } from '../types/learning';
import {
  buildPdfRelativePath,
  buildYouTubeTimestampUrl,
  extractValidHttpUrl,
  sanitizeFileSegment,
  sanitizePdfText,
} from './pdfFormattingHelpers';
import { generateLearningNotesPdf } from './pdfGenerator';

function createRichRecord(extraItemsCount: number = 2): LearningRecord {
  const repeatedPoints = Array.from(
    { length: extraItemsCount },
    (_, i) =>
      `Important point #${i + 1}: Explaining time complexity O(log n) <= O(n) with detailed step-by-step analysis and edge-case handling.`
  );

  return {
    id: 'rec-pdf-1',
    videoId: 'dQw4w9WgXcQ',
    title: 'Binary Search: Edge Cases / Patterns?',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    channelName: 'CS Mastery',
    category: 'DSA',
    subcategory: 'Binary Search',
    secondaryCategories: ['System Design'],
    summary: 'Comprehensive guide to binary search invariants and avoiding overflow.',
    analyzedAt: '2026-12-15T12:00:00Z',
    createdAt: '2026-12-15T12:00:00Z',
    updatedAt: '2026-12-15T12:00:00Z',
    pdfExportStatus: 'not_exported',
    transcriptMetadata: {
      language: 'en',
      source: 'youtube_captions',
      totalDurationSeconds: 720,
      formattedDuration: '12:00',
      segmentCount: 80,
      wordCount: 1400,
    },
    analysis: {
      videoMetadata: {
        videoId: 'dQw4w9WgXcQ',
        title: 'Binary Search: Edge Cases / Patterns?',
        videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        language: 'en',
        source: 'youtube_captions',
        totalDurationSeconds: 720,
        formattedDuration: '12:00',
        segmentCount: 80,
        wordCount: 1400,
      },
      categoryDetection: {
        primaryCategory: 'DSA',
        subcategory: 'Binary Search',
        secondaryCategories: ['System Design'],
        explanation: 'Covers binary search invariants.',
        confidenceScore: 0.96,
        uncertain: false,
        userSelected: false,
      },
      notes: {
        summary: 'Comprehensive guide to binary search invariants and avoiding overflow.',
        keyConcepts: [
          {
            name: 'Midpoint Calculation',
            explanation: 'Use low + (high - low) / 2 to avoid integer overflow.',
            groundedInTranscript: true,
          },
        ],
        importantPoints: repeatedPoints,
        topicSections: [
          { heading: 'Time & Space Complexity', items: ['Time: O(log n)', 'Space: O(1)'] },
          { heading: 'Edge Cases', items: ['Empty array', 'Single element', 'Target out of bounds'] },
        ],
        examples: [
          {
            title: 'Standard Binary Search',
            description: 'Iterative search over a sorted integer array.',
            codeSnippet: 'int mid = low + (high - low) / 2;\nif (arr[mid] == target) return mid;',
            timestamp: '03:15',
          },
        ],
        importantTimestamps: [
          {
            timestamp: '01:20',
            startSeconds: 80,
            topic: 'Loop Invariant',
            summary: 'Why low <= high terminates cleanly.',
          },
        ],
        relatedReferences: [
          'https://en.wikipedia.org/wiki/Binary_search',
          'LeetCode 704 (plain text reference without URL)',
        ],
        revisionQuestions: [
          {
            question: 'Why compute mid as low + (high - low) / 2?',
            answerHint: 'Prevents 32-bit signed integer overflow.',
          },
        ],
        supplementaryExplanations: [
          {
            topic: 'Monotonic Predicate Generalization',
            explanation: 'Binary search applies to any monotonic boolean predicate.',
            disclaimer: 'AI-generated supplementary explanation — not directly stated in transcript',
          },
        ],
      },
      analysisMetadata: {
        model: 'gemini-2.5-flash',
        promptTemplate: 'dsa-v1',
        chunkCount: 1,
        cached: false,
        processingTimeMs: 780,
        analyzedAt: '2026-12-15T12:00:00Z',
      },
    },
  };
}

describe('PDF formatting helpers & generator', () => {
  it('sanitizes invalid filesystem characters and builds organized relative paths', () => {
    expect(sanitizeFileSegment('Binary Search: <Fast> / Safe?*', 'Fallback')).toBe(
      'Binary Search Fast Safe'
    );

    const pathInfo = buildPdfRelativePath({
      title: 'Binary Search: Edge Cases / Patterns?',
      category: 'DSA',
      subcategory: 'Binary Search',
    });

    expect(pathInfo.relativePath).toBe(
      'LearnMate-Library/DSA/Binary Search/Binary Search Edge Cases Patterns - DSA.pdf'
    );
  });

  it('handles missing category and missing subcategory with clean fallbacks', () => {
    const fallbackPath = buildPdfRelativePath({
      title: 'General Productivity Tips',
      category: undefined,
      subcategory: '',
    });

    expect(fallbackPath.categoryFolder).toBe('Other');
    expect(fallbackPath.subcategoryFolder).toBe('General');
    expect(fallbackPath.relativePath).toBe(
      'LearnMate-Library/Other/General/General Productivity Tips - Other.pdf'
    );
  });

  it('builds clickable YouTube timestamp links and validates external HTTP URLs', () => {
    expect(
      buildYouTubeTimestampUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 80, '01:20')
    ).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=80s');

    expect(
      buildYouTubeTimestampUrl('https://youtu.be/dQw4w9WgXcQ', null, '03:15')
    ).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=195s');

    expect(buildYouTubeTimestampUrl('https://example.com/not-youtube', 10)).toBeNull();

    expect(extractValidHttpUrl('See https://spring.io/projects/spring-boot for docs')).toBe(
      'https://spring.io/projects/spring-boot'
    );
    expect(extractValidHttpUrl('CLRS Chapter 4 (no link)')).toBeNull();
  });

  it('normalizes Unicode math/punctuation symbols for jsPDF standard fonts', () => {
    expect(sanitizePdfText('O(n) ≤ Θ(n²) → “clean” — text')).toBe(
      'O(n) <= Theta(n²) -> "clean" - text'
    );
  });

  it('generates multi-page PDF documents with automatic page breaks for long content', () => {
    const longRecord = createRichRecord(45);
    const artifact = generateLearningNotesPdf(longRecord);

    expect(artifact.pageCount).toBeGreaterThan(1);
    expect(artifact.blob.size).toBeGreaterThan(1000);
    expect(artifact.relativePath).toContain('LearnMate-Library/DSA/Binary Search/');
  });

  it('throws a clear error when attempting to generate PDF for an invalid record', () => {
    const invalid = { ...createRichRecord(1), title: '   ' };
    expect(() => generateLearningNotesPdf(invalid)).toThrow('missing a valid title');
  });

  it('handles very long titles, large code snippets, long URLs, and missing optional metadata cleanly', () => {
    const stressRecord = createRichRecord(4);
    stressRecord.title =
      'Comprehensive Deep Dive Into Distributed Consensus Algorithms: Paxos, Raft, Leader Election, Log Replication, Safety Guarantees, and Production Trade-Offs';
    stressRecord.channelName = undefined;
    stressRecord.analysis!.notes.examples = [
      {
        title: 'Very Long Example Title That Must Wrap Cleanly Without Overlapping The Timestamp Badge',
        description: 'Demonstrates multi-page code block splitting.',
        codeSnippet: Array.from(
          { length: 75 },
          (_, i) => `public void step${i + 1}(int[] arr, int target) { /* line ${i + 1} with long comment to test wrapping */ }`
        ).join('\n'),
        timestamp: '14:25',
      },
    ];
    stressRecord.analysis!.notes.relatedReferences = [
      'https://example.com/very/long/path/to/educational/documentation/that/must/wrap/cleanly/without/overflowing/the/right/page/margin?query=distributed-consensus',
    ];
    stressRecord.analysis!.notes.topicSections = [
      { heading: 'Empty Section Should Be Skipped', items: [] },
      { heading: 'Core Trade-offs', items: ['Consistency vs Availability under network partitions'] },
    ];

    const artifact = generateLearningNotesPdf(stressRecord);
    expect(artifact.pageCount).toBeGreaterThan(2);
    expect(artifact.blob.size).toBeGreaterThan(2000);
  });
});
