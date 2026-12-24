import { describe, expect, it } from 'vitest';
import { cleanYouTubeTitle, extractYouTubeVideoId } from './youtube';

describe('youtube utilities', () => {
  it('extracts video ID from standard watch URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(
      extractYouTubeVideoId('https://youtube.com/watch?v=abc123XYZ&t=120s&list=PL123')
    ).toBe('abc123XYZ');
    expect(extractYouTubeVideoId('https://m.youtube.com/watch?v=mob123_AB-9')).toBe('mob123_AB-9');
  });

  it('extracts video ID from youtu.be, shorts, and embed URLs', () => {
    expect(extractYouTubeVideoId('https://youtu.be/xyz789')).toBe('xyz789');
    expect(extractYouTubeVideoId('https://youtu.be/xyz789?si=sharetoken')).toBe('xyz789');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/shortId01')).toBe('shortId01');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/embedId02')).toBe('embedId02');
  });

  it('returns null for non-video, missing v param, or non-YouTube URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/watch')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=')).toBeNull();
    expect(extractYouTubeVideoId('https://www.youtube.com/results?search_query=spring+boot')).toBeNull();
    expect(extractYouTubeVideoId('https://example.com/watch?v=123')).toBeNull();
    expect(extractYouTubeVideoId('not-a-valid-url')).toBeNull();
    expect(extractYouTubeVideoId('')).toBeNull();
  });

  it('cleans trailing YouTube suffix from titles', () => {
    expect(cleanYouTubeTitle('Dynamic Programming Explained - YouTube')).toBe(
      'Dynamic Programming Explained'
    );
    expect(cleanYouTubeTitle('   ')).toBe('Untitled YouTube Video');
  });
});
