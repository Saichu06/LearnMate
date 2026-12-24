import { describe, expect, it } from 'vitest';
import {
  buildExtractedTranscript,
  formatSecondsToTimestamp,
  normalizeTranscriptSegments,
  parseManualTranscript,
  parseTimestampToSeconds,
  parseYouTubeJson3Transcript,
  parseYouTubeXmlTranscript,
} from './transcript';

describe('transcript utilities', () => {
  describe('timestamp parsing and formatting', () => {
    it('parses MM:SS, H:MM:SS, and bracketed timestamps', () => {
      expect(parseTimestampToSeconds('00:45')).toBe(45);
      expect(parseTimestampToSeconds('[02:15]')).toBe(135);
      expect(parseTimestampToSeconds('1:05:30')).toBe(3930);
      expect(parseTimestampToSeconds('00:12.500')).toBe(12.5);
    });

    it('returns null for invalid timestamps', () => {
      expect(parseTimestampToSeconds('00:75')).toBeNull();
      expect(parseTimestampToSeconds('1:75:00')).toBeNull();
      expect(parseTimestampToSeconds('not-a-time')).toBeNull();
      expect(parseTimestampToSeconds('')).toBeNull();
    });

    it('formats seconds into MM:SS and H:MM:SS', () => {
      expect(formatSecondsToTimestamp(0)).toBe('00:00');
      expect(formatSecondsToTimestamp(125)).toBe('02:05');
      expect(formatSecondsToTimestamp(3661)).toBe('1:01:01');
    });
  });

  describe('chronological ordering and normalization', () => {
    it('orders out-of-order segments chronologically and removes blank entries', () => {
      const ordered = normalizeTranscriptSegments([
        { startSeconds: 42.2, durationSeconds: 3, text: 'Third segment' },
        { startSeconds: 5.0, durationSeconds: 2, text: '   ' },
        { startSeconds: 12.5, durationSeconds: 4, text: 'Second &amp; clean' },
        { startSeconds: 1.0, durationSeconds: 3, text: 'First   segment\nline' },
      ]);

      expect(ordered).toEqual([
        { startSeconds: 1, durationSeconds: 3, text: 'First segment line' },
        { startSeconds: 12.5, durationSeconds: 4, text: 'Second & clean' },
        { startSeconds: 42.2, durationSeconds: 3, text: 'Third segment' },
      ]);
    });
  });

  describe('YouTube JSON3 and XML parsing', () => {
    it('parses YouTube json3 timedtext payload preserving timestamps and order', () => {
      const json3 = JSON.stringify({
        events: [
          { tStartMs: 15000, dDurationMs: 4200, segs: [{ utf8: 'Second ' }, { utf8: 'part' }] },
          { tStartMs: 2000, dDurationMs: 3500, segs: [{ utf8: 'Welcome to DBMS' }] },
          { tStartMs: 5000, dDurationMs: 1000, segs: [{ utf8: '\n' }] },
        ],
      });

      const segments = parseYouTubeJson3Transcript(json3);
      expect(segments).toHaveLength(2);
      expect(segments[0]).toEqual({
        startSeconds: 2,
        durationSeconds: 3.5,
        text: 'Welcome to DBMS',
      });
      expect(segments[1]).toEqual({
        startSeconds: 15,
        durationSeconds: 4.2,
        text: 'Second part',
      });
    });

    it('parses YouTube XML timedtext payload and decodes HTML entities', () => {
      const xml = `
        <transcript>
          <text start="18.5" dur="4.0">B+ Trees &amp; Indexing</text>
          <text start="3.2" dur="2.8">Let&#39;s begin</text>
        </transcript>
      `;

      const segments = parseYouTubeXmlTranscript(xml);
      expect(segments).toEqual([
        { startSeconds: 3.2, durationSeconds: 2.8, text: "Let's begin" },
        { startSeconds: 18.5, durationSeconds: 4, text: 'B+ Trees & Indexing' },
      ]);
    });

    it('handles empty or malformed json3/xml inputs safely', () => {
      expect(parseYouTubeJson3Transcript('')).toEqual([]);
      expect(parseYouTubeJson3Transcript('{invalid')).toEqual([]);
      expect(parseYouTubeXmlTranscript('')).toEqual([]);
      expect(parseYouTubeXmlTranscript('<transcript></transcript>')).toEqual([]);
    });
  });

  describe('manual transcript fallback parsing', () => {
    it('parses inline timestamps and YouTube copy-paste multiline timestamps', () => {
      const pasted = `
        [01:10] Operating systems manage hardware resources
        00:15
        Introduction to processes and threads
        02:05 - Context switching overhead
      `;

      const segments = parseManualTranscript(pasted);
      expect(segments).toEqual([
        { startSeconds: 15, durationSeconds: 0, text: 'Introduction to processes and threads' },
        { startSeconds: 70, durationSeconds: 0, text: 'Operating systems manage hardware resources' },
        { startSeconds: 125, durationSeconds: 0, text: 'Context switching overhead' },
      ]);
    });

    it('supports plain untimestamped manual transcripts and rejects empty input', () => {
      const segments = parseManualTranscript('First paragraph.\n\nSecond paragraph.');
      expect(segments).toHaveLength(2);
      expect(segments[0].text).toBe('First paragraph.');
      expect(parseManualTranscript('   \n  ')).toEqual([]);
    });
  });

  describe('buildExtractedTranscript', () => {
    it('calculates total duration, word count, and throws on empty transcript', () => {
      const built = buildExtractedTranscript({
        videoId: 'abc123XYZ',
        language: 'en',
        source: 'youtube_captions',
        segments: [
          { startSeconds: 0, durationSeconds: 4, text: 'Hello learners' },
          { startSeconds: 60, durationSeconds: 5, text: 'Summary of TCP handshake' },
        ],
      });

      expect(built.totalDurationSeconds).toBe(65);
      expect(built.wordCount).toBe(6);
      expect(built.fullText).toBe('Hello learners Summary of TCP handshake');

      expect(() =>
        buildExtractedTranscript({
          videoId: 'abc123XYZ',
          language: 'en',
          source: 'manual',
          segments: [],
        })
      ).toThrow('Transcript is empty');
    });
  });
});
