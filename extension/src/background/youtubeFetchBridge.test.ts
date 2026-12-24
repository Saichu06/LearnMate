import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseYouTubeJson3Transcript,
  parseYouTubeXmlTranscript,
} from '../utils/transcript';
import {
  handleYouTubeFetchMessage,
  validateYouTubeFetchUrl,
} from './youtubeFetchBridge';

describe('youtubeFetchBridge', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('URL allowlist validation', () => {
    it('allows desktop and mobile YouTube /watch and /api/timedtext HTTPS URLs', () => {
      expect(
        validateYouTubeFetchUrl('https://www.youtube.com/watch?v=fhdPyoO6aXI').valid
      ).toBe(true);
      expect(
        validateYouTubeFetchUrl('https://m.youtube.com/watch?v=fhdPyoO6aXI').valid
      ).toBe(true);
      expect(
        validateYouTubeFetchUrl(
          'https://www.youtube.com/api/timedtext?v=fhdPyoO6aXI&lang=en&fmt=json3'
        ).valid
      ).toBe(true);
      expect(
        validateYouTubeFetchUrl(
          'https://m.youtube.com/api/timedtext?v=fhdPyoO6aXI&lang=en&signature=abc123'
        ).valid
      ).toBe(true);
    });

    it('rejects arbitrary origins, non-HTTPS URLs, and disallowed YouTube paths', () => {
      expect(validateYouTubeFetchUrl('https://evil.example.com/watch?v=123').valid).toBe(false);
      expect(validateYouTubeFetchUrl('http://www.youtube.com/watch?v=123').valid).toBe(false);
      expect(validateYouTubeFetchUrl('https://www.youtube.com/account').valid).toBe(false);
      expect(validateYouTubeFetchUrl('https://www.youtube.com/feed/subscriptions').valid).toBe(false);
      expect(validateYouTubeFetchUrl('not-a-url').valid).toBe(false);
      expect(validateYouTubeFetchUrl('').valid).toBe(false);
    });
  });

  describe('message handling and error classification', () => {
    it('rejects invalid message payloads with REQUEST_CONSTRUCTION_ERROR', async () => {
      const res1 = await handleYouTubeFetchMessage(null);
      expect(res1.ok).toBe(false);
      expect(res1.errorKind).toBe('REQUEST_CONSTRUCTION_ERROR');

      const res2 = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url: 'https://example.com/api/timedtext',
      });
      expect(res2.ok).toBe(false);
      expect(res2.errorKind).toBe('REQUEST_CONSTRUCTION_ERROR');
    });

    it('preserves query params and headers and parses JSON3 captions on desktop and mobile origins', async () => {
      const json3Payload = JSON.stringify({
        events: [
          { tStartMs: 1000, dDurationMs: 3000, segs: [{ utf8: 'Hello from YouTube captions' }] },
        ],
      });

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(json3Payload, {
          status: 200,
          headers: { 'content-type': 'application/json; charset=UTF-8' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      const url =
        'https://m.youtube.com/api/timedtext?v=fhdPyoO6aXI&ei=xyz&expire=999999&signature=sig123&lang=en&fmt=json3';
      const result = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url,
        accept: 'application/json',
      });

      expect(result.ok).toBe(true);
      expect(result.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledWith(
        url,
        expect.objectContaining({
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        })
      );

      const segments = parseYouTubeJson3Transcript(result.body);
      expect(segments).toHaveLength(1);
      expect(segments[0].text).toBe('Hello from YouTube captions');
    });

    it('handles XML fallback caption payloads cleanly', async () => {
      const xmlPayload = '<transcript><text start="4.5" dur="2.0">XML caption line</text></transcript>';
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(xmlPayload, {
            status: 200,
            headers: { 'content-type': 'text/xml; charset=UTF-8' },
          })
        )
      );

      const result = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url: 'https://www.youtube.com/api/timedtext?v=fhdPyoO6aXI&lang=en',
        accept: 'text/xml,application/xml',
      });

      expect(result.ok).toBe(true);
      const segments = parseYouTubeXmlTranscript(result.body);
      expect(segments).toEqual([
        { startSeconds: 4.5, durationSeconds: 2, text: 'XML caption line' },
      ]);
    });

    it('detects empty HTTP 200 PO-token responses as EMPTY_RESPONSE', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('', { status: 200 }))
      );

      const result = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url: 'https://www.youtube.com/api/timedtext?v=fhdPyoO6aXI&lang=en&fmt=json3',
      });

      expect(result.ok).toBe(false);
      expect(result.status).toBe(200);
      expect(result.errorKind).toBe('EMPTY_RESPONSE');
    });

    it('classifies HTTP 403/429/500 failures as HTTP_ERROR', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('Forbidden', { status: 403 }))
      );

      const result = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url: 'https://www.youtube.com/api/timedtext?v=fhdPyoO6aXI&lang=en',
      });

      expect(result.ok).toBe(false);
      expect(result.status).toBe(403);
      expect(result.errorKind).toBe('HTTP_ERROR');
    });

    it('classifies fetch rejection as NETWORK_OR_CORS_ERROR', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

      const result = await handleYouTubeFetchMessage({
        type: 'FETCH_YOUTUBE_RESOURCE',
        url: 'https://m.youtube.com/watch?v=fhdPyoO6aXI',
      });

      expect(result.ok).toBe(false);
      expect(result.errorKind).toBe('NETWORK_OR_CORS_ERROR');
    });
  });
});
