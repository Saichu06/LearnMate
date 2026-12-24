import type {
  CaptionTrackSummary,
  DetectedVideo,
  ExtensionMessage,
  TranscriptAvailability,
  TranscriptErrorCode,
  TranscriptExtractionResponse,
  TranscriptSegment,
  YouTubeFetchBridgeResponse,
} from '../types/learning';

/**
 * YouTube content script (self-contained with zero runtime imports for MV3 compatibility).
 *
 * Supports both desktop (`www.youtube.com`) and mobile (`m.youtube.com`) YouTube pages.
 *
 * Responsibilities:
 * 1. Event-driven video & availability detection (`yt-navigate-finish`, `yt-page-data-updated`,
 *    and targeted debounced `<title>` MutationObserver — no polling intervals).
 * 2. Reading `ytInitialPlayerResponse` from the current page DOM first, and routing watch/caption
 *    fetches through the MV3 service worker bridge (`FETCH_YOUTUBE_RESOURCE`) to avoid cross-origin
 *    CORS failures on `m.youtube.com`.
 * 3. On-demand transcript extraction:
 *    - Attempt 1: YouTube timedtext JSON3 (preserving all query parameters).
 *    - Attempt 2: YouTube timedtext XML fallback.
 *    - Attempt 3: YouTube DOM transcript panel (modern `<transcript-segment-view-model>` and
 *      legacy `<ytd-transcript-segment-renderer>`), opening YouTube's "Show transcript" panel via
 *      MutationObserver (no polling) if direct timedtext is restricted by PO-token empty 200 responses.
 *
 * Privacy guarantee: Transcript text is only fetched when the user explicitly clicks
 * "Extract Transcript" in the LearnMate side panel, and is never transmitted externally.
 */

interface YouTubeCaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
  name?: {
    simpleText?: string;
    runs?: Array<{ text?: string }>;
  };
}

interface YouTubePlayerResponse {
  playabilityStatus?: {
    status?: string;
    reason?: string;
  };
  videoDetails?: {
    videoId?: string;
    title?: string;
    author?: string;
  };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: YouTubeCaptionTrack[];
    };
  };
}

interface CachedPlayerInfo {
  videoId: string;
  playerResponse: YouTubePlayerResponse | null;
}

let cachedPlayerInfo: CachedPlayerInfo | null = null;
let lastBroadcastSignature = '';
let metadataDebounceTimer: number | null = null;

function extractVideoIdFromUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.pathname === '/watch') {
      return parsed.searchParams.get('v')?.trim() || null;
    }
    if (parsed.pathname.startsWith('/shorts/')) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      return parts[1] || null;
    }
    return null;
  } catch {
    return null;
  }
}

function getCurrentYouTubeOrigin(): string {
  const origin = window.location.origin;
  if (origin === 'https://www.youtube.com' || origin === 'https://m.youtube.com') {
    return origin;
  }
  return 'https://www.youtube.com';
}

/**
 * Routes allowlisted YouTube watch/timedtext GET requests through the MV3 background service worker.
 */
async function fetchYouTubeResource(
  url: string,
  accept?: string
): Promise<YouTubeFetchBridgeResponse> {
  try {
    const message: ExtensionMessage = {
      type: 'FETCH_YOUTUBE_RESOURCE',
      url,
      accept,
    };
    const response = (await chrome.runtime.sendMessage(message)) as
      | YouTubeFetchBridgeResponse
      | undefined;

    if (response && typeof response.ok === 'boolean') {
      return response;
    }

    return {
      ok: false,
      status: 0,
      contentType: '',
      body: '',
      errorKind: 'NETWORK_OR_CORS_ERROR',
      errorMessage: 'Extension service worker returned no response for YouTube fetch.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      contentType: '',
      body: '',
      errorKind: 'NETWORK_OR_CORS_ERROR',
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Failed to communicate with extension service worker.',
    };
  }
}

/**
 * Extracts a balanced JSON object literal starting after a given marker token in an HTML/JS string.
 */
function extractJsonObjectAfterMarker(source: string, marker: string): unknown | null {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) {
    return null;
  }

  const startIdx = source.indexOf('{', markerIdx + marker.length);
  if (startIdx === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < source.length; i += 1) {
    const ch = source[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const candidate = source.slice(startIdx, i + 1);
        try {
          return JSON.parse(candidate) as unknown;
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

/**
 * Reads ytInitialPlayerResponse from inline document <script> tags if it matches videoId.
 * Avoids any network request when the current page already has the video metadata.
 */
function readPlayerResponseFromDom(videoId: string): YouTubePlayerResponse | null {
  const scripts = document.querySelectorAll('script');
  for (const script of scripts) {
    const text = script.textContent;
    if (!text || !text.includes('ytInitialPlayerResponse')) {
      continue;
    }

    const parsed = extractJsonObjectAfterMarker(
      text,
      'ytInitialPlayerResponse'
    ) as YouTubePlayerResponse | null;

    if (parsed?.videoDetails?.videoId === videoId) {
      return parsed;
    }
  }
  return null;
}

/**
 * Retrieves fresh ytInitialPlayerResponse metadata for videoId.
 * Checks cache and current DOM first; only fetches the watch page via the service worker
 * after YouTube SPA navigation when inline <script> metadata is stale.
 */
async function fetchPlayerResponseForVideo(videoId: string): Promise<YouTubePlayerResponse | null> {
  if (cachedPlayerInfo?.videoId === videoId && cachedPlayerInfo.playerResponse) {
    return cachedPlayerInfo.playerResponse;
  }

  const fromDom = readPlayerResponseFromDom(videoId);
  if (fromDom) {
    cachedPlayerInfo = { videoId, playerResponse: fromDom };
    return fromDom;
  }

  const watchUrl = `${getCurrentYouTubeOrigin()}/watch?v=${encodeURIComponent(videoId)}`;
  const res = await fetchYouTubeResource(watchUrl, 'text/html');
  if (!res.ok || !res.body) {
    console.warn(
      `[LearnMate] Watch metadata fetch failed (${res.errorKind ?? 'UNKNOWN'}, HTTP ${res.status})`
    );
    return null;
  }

  const parsed = extractJsonObjectAfterMarker(
    res.body,
    'ytInitialPlayerResponse'
  ) as YouTubePlayerResponse | null;

  cachedPlayerInfo = { videoId, playerResponse: parsed };
  return parsed;
}

function getTrackLabel(track: YouTubeCaptionTrack): string {
  if (track.name?.simpleText) {
    return track.name.simpleText.trim();
  }
  if (Array.isArray(track.name?.runs)) {
    return track.name.runs.map((r) => r.text ?? '').join('').trim() || track.languageCode || 'Unknown';
  }
  return track.languageCode || 'Unknown';
}

function summarizeCaptionTracks(playerResponse: YouTubePlayerResponse | null): {
  availability: TranscriptAvailability;
  tracks: CaptionTrackSummary[];
} {
  if (!playerResponse) {
    return { availability: 'unknown', tracks: [] };
  }

  const rawTracks = playerResponse.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  if (!Array.isArray(rawTracks) || rawTracks.length === 0) {
    return { availability: 'unavailable', tracks: [] };
  }

  const tracks: CaptionTrackSummary[] = rawTracks
    .filter((track) => Boolean(track.baseUrl && track.languageCode))
    .map((track) => ({
      languageCode: track.languageCode ?? 'unknown',
      label: getTrackLabel(track),
      isAutoGenerated: track.kind === 'asr',
    }));

  return {
    availability: tracks.length > 0 ? 'available' : 'unavailable',
    tracks,
  };
}

function readDomErrorReason(): string | undefined {
  const errorEl = document.querySelector<HTMLElement>(
    'yt-playability-error-supported-renderers #reason, .ytp-error-content-wrap-reason'
  );
  const text = errorEl?.textContent?.trim();
  return text || undefined;
}

async function detectCurrentYouTubeVideo(): Promise<DetectedVideo | null> {
  const url = window.location.href;
  const videoId = extractVideoIdFromUrl(url);
  if (!videoId) {
    cachedPlayerInfo = null;
    return null;
  }

  const playerResponse = await fetchPlayerResponseForVideo(videoId);

  const playabilityStatus = playerResponse?.playabilityStatus?.status;
  const domErrorReason = readDomErrorReason();
  const isAvailable =
    !domErrorReason && (!playabilityStatus || playabilityStatus === 'OK');

  const availabilityReason = !isAvailable
    ? domErrorReason || playerResponse?.playabilityStatus?.reason || 'This YouTube video is unavailable.'
    : undefined;

  const headingEl =
    document.querySelector<HTMLElement>('h1.ytd-watch-metadata yt-formatted-string') ??
    document.querySelector<HTMLElement>('h1.title yt-formatted-string') ??
    document.querySelector<HTMLElement>('h2.slim-video-information-title, .slim-video-metadata-header h2');

  const rawTitle =
    headingEl?.textContent?.trim() ||
    playerResponse?.videoDetails?.title?.trim() ||
    document.title;
  const title = rawTitle.replace(/\s*-\s*YouTube\s*$/i, '').trim() || 'Untitled YouTube Video';

  const channelEl = document.querySelector<HTMLElement>(
    'ytd-watch-metadata ytd-channel-name a.yt-simple-endpoint, #owner #channel-name a, ytm-slim-owner-renderer .slim-owner-channel-name'
  );
  const channelName =
    channelEl?.textContent?.trim() || playerResponse?.videoDetails?.author?.trim() || undefined;

  const { availability, tracks } = isAvailable
    ? summarizeCaptionTracks(playerResponse)
    : { availability: 'unavailable' as TranscriptAvailability, tracks: [] };

  return {
    videoId,
    title,
    url,
    channelName,
    isAvailable,
    availabilityReason,
    transcriptAvailability: availability,
    availableCaptionTracks: tracks,
    detectedAt: new Date().toISOString(),
  };
}

function selectBestCaptionTrack(
  tracks: YouTubeCaptionTrack[],
  preferredLanguage?: string
): YouTubeCaptionTrack | null {
  const valid = tracks.filter((t) => Boolean(t.baseUrl));
  if (valid.length === 0) {
    return null;
  }

  if (preferredLanguage) {
    const exactManual = valid.find(
      (t) => t.languageCode === preferredLanguage && t.kind !== 'asr'
    );
    if (exactManual) return exactManual;
    const exactAny = valid.find((t) => t.languageCode === preferredLanguage);
    if (exactAny) return exactAny;
  }

  const englishManual = valid.find(
    (t) => t.languageCode?.startsWith('en') && t.kind !== 'asr'
  );
  if (englishManual) return englishManual;

  const englishAny = valid.find((t) => t.languageCode?.startsWith('en'));
  if (englishAny) return englishAny;

  const anyManual = valid.find((t) => t.kind !== 'asr');
  return anyManual ?? valid[0];
}

function parseDomTimestampToSeconds(raw: string): number {
  const parts = raw
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) {
    return 0;
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

/**
 * Reads transcript segments from YouTube's rendered DOM transcript panel,
 * supporting both modern `<transcript-segment-view-model>` and legacy `<ytd-transcript-segment-renderer>`.
 */
function readOpenDomTranscriptSegments(): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];

  // Modern YouTube transcript web component (2025/2026+)
  const modernNodes = document.querySelectorAll('transcript-segment-view-model');
  if (modernNodes.length > 0) {
    modernNodes.forEach((node) => {
      const timeText =
        node
          .querySelector('.ytwTranscriptSegmentViewModelTimestamp, [class*="Timestamp"]')
          ?.textContent?.trim() ?? '0:00';
      const bodyEl =
        node.querySelector('span.yt-core-attributed-string:not([class*="Timestamp"])') ??
        node.querySelector('[class*="Text"]');
      const bodyText = bodyEl?.textContent?.trim() ?? '';
      if (bodyText) {
        segments.push({
          startSeconds: parseDomTimestampToSeconds(timeText),
          durationSeconds: 0,
          text: bodyText,
        });
      }
    });
    if (segments.length > 0) {
      return segments;
    }
  }

  // Legacy YouTube transcript renderer
  const legacyNodes = document.querySelectorAll('ytd-transcript-segment-renderer');
  legacyNodes.forEach((node) => {
    const timeText = node.querySelector('.segment-timestamp')?.textContent?.trim() ?? '0:00';
    const bodyText = node.querySelector('.segment-text')?.textContent?.trim() ?? '';
    if (bodyText) {
      segments.push({
        startSeconds: parseDomTimestampToSeconds(timeText),
        durationSeconds: 0,
        text: bodyText,
      });
    }
  });

  return segments;
}

/**
 * Attempts to open YouTube's native "Show transcript" panel (if closed) and waits via
 * MutationObserver (no polling) for transcript segments to render.
 */
async function tryOpenAndReadDomTranscriptPanel(): Promise<TranscriptSegment[]> {
  const existing = readOpenDomTranscriptSegments();
  if (existing.length > 0) {
    return existing;
  }

  const showTranscriptBtn =
    document.querySelector<HTMLButtonElement>(
      'ytd-video-description-transcript-section-renderer button'
    ) ??
    document.querySelector<HTMLButtonElement>('button[aria-label*="Show transcript" i]') ??
    Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((btn) =>
      (btn.textContent ?? '').trim().toLowerCase() === 'show transcript'
    );

  if (!showTranscriptBtn) {
    return [];
  }

  console.info('[LearnMate] Opening YouTube native transcript panel as DOM fallback...');
  showTranscriptBtn.click();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: TranscriptSegment[]) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      resolve(result);
    };

    const observer = new MutationObserver(() => {
      const found = readOpenDomTranscriptSegments();
      if (found.length > 0) {
        finish(found);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    const timer = window.setTimeout(() => {
      finish(readOpenDomTranscriptSegments());
    }, 3500);
  });
}

function mapBridgeFailureToErrorCode(res: YouTubeFetchBridgeResponse): TranscriptErrorCode {
  switch (res.errorKind) {
    case 'REQUEST_CONSTRUCTION_ERROR':
      return 'REQUEST_CONSTRUCTION_ERROR';
    case 'HTTP_ERROR':
      return 'HTTP_ERROR';
    case 'EMPTY_RESPONSE':
      return 'EMPTY_RESPONSE';
    case 'NETWORK_OR_CORS_ERROR':
    case 'TIMEOUT':
    default:
      return 'NETWORK_OR_CORS_ERROR';
  }
}

async function extractTranscriptForActiveVideo(
  preferredLanguage?: string
): Promise<TranscriptExtractionResponse> {
  const videoId = extractVideoIdFromUrl(window.location.href);
  if (!videoId) {
    return {
      ok: false,
      code: 'INVALID_VIDEO',
      message: 'No active YouTube video page detected.',
    };
  }

  const playerResponse = await fetchPlayerResponseForVideo(videoId);
  const playabilityStatus = playerResponse?.playabilityStatus?.status;
  if (playabilityStatus && playabilityStatus !== 'OK') {
    return {
      ok: false,
      code: 'VIDEO_UNAVAILABLE',
      message:
        playerResponse?.playabilityStatus?.reason ||
        'This video is unavailable, private, or restricted.',
    };
  }

  const rawTracks = playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  const selectedTrack = selectBestCaptionTrack(rawTracks, preferredLanguage);

  let lastFailure: { code: TranscriptErrorCode; message: string } | null = null;

  if (selectedTrack?.baseUrl) {
    const language = selectedTrack.languageCode || 'unknown';

    // Validate & construct caption URL without losing existing query params
    let baseCaptionUrl: URL | null = null;
    try {
      baseCaptionUrl = new URL(selectedTrack.baseUrl, getCurrentYouTubeOrigin());
    } catch {
      lastFailure = {
        code: 'REQUEST_CONSTRUCTION_ERROR',
        message: 'Caption track URL from YouTube metadata was malformed.',
      };
    }

    if (baseCaptionUrl) {
      // Attempt 1: YouTube timedtext JSON3 format via MV3 service worker bridge
      const jsonUrl = new URL(baseCaptionUrl.toString());
      jsonUrl.searchParams.set('fmt', 'json3');

      const jsonRes = await fetchYouTubeResource(jsonUrl.toString(), 'application/json');
      if (jsonRes.ok) {
        if (jsonRes.body.trim().startsWith('{')) {
          return {
            ok: true,
            data: {
              format: 'json3',
              payload: jsonRes.body,
              language,
              source: 'youtube_captions',
            },
          };
        }
        lastFailure = {
          code: 'UNSUPPORTED_FORMAT',
          message: `YouTube JSON3 caption response had an unexpected format (${jsonRes.contentType || 'unknown'}).`,
        };
      } else {
        lastFailure = {
          code: mapBridgeFailureToErrorCode(jsonRes),
          message: jsonRes.errorMessage || 'Failed to download JSON3 captions from YouTube.',
        };
      }

      // Attempt 2: YouTube timedtext XML format via MV3 service worker bridge
      const xmlRes = await fetchYouTubeResource(baseCaptionUrl.toString(), 'text/xml,application/xml');
      if (xmlRes.ok) {
        if (xmlRes.body.includes('<text')) {
          return {
            ok: true,
            data: {
              format: 'xml',
              payload: xmlRes.body,
              language,
              source: 'youtube_captions',
            },
          };
        }
        lastFailure = {
          code: 'UNSUPPORTED_FORMAT',
          message: `YouTube XML caption response did not contain <text> caption elements (${xmlRes.contentType || 'unknown'}).`,
        };
      } else if (!lastFailure || xmlRes.errorKind !== 'EMPTY_RESPONSE') {
        lastFailure = {
          code: mapBridgeFailureToErrorCode(xmlRes),
          message: xmlRes.errorMessage || 'Failed to download XML captions from YouTube.',
        };
      }
    }
  }

  // Attempt 3: Read YouTube's native DOM transcript panel (auto-opening if available)
  const domSegments = await tryOpenAndReadDomTranscriptPanel();
  if (domSegments.length > 0) {
    return {
      ok: true,
      data: {
        format: 'dom',
        payload: domSegments,
        language: selectedTrack?.languageCode || preferredLanguage || 'unknown',
        source: 'youtube_dom',
      },
    };
  }

  if (rawTracks.length === 0) {
    return {
      ok: false,
      code: 'NO_CAPTIONS',
      message:
        'No captions or transcripts are available for this video. You can paste a manual transcript below.',
    };
  }

  console.warn(
    `[LearnMate] Caption extraction failed (${lastFailure?.code ?? 'FETCH_FAILED'}): ${lastFailure?.message ?? 'unknown'}`
  );

  if (lastFailure?.code === 'EMPTY_RESPONSE') {
    return {
      ok: false,
      code: 'EMPTY_RESPONSE',
      message:
        'YouTube returned an empty caption response (anti-bot/PO-token restriction). Open YouTube\'s "Show transcript" panel on the video and click Retry, or paste a manual transcript below.',
    };
  }

  return {
    ok: false,
    code: lastFailure?.code ?? 'FETCH_FAILED',
    message:
      lastFailure?.message ??
      'YouTube caption tracks were found but could not be downloaded. Try retrying, opening YouTube\'s transcript panel, or pasting a manual transcript.',
  };
}

async function broadcastCurrentVideo(force = false): Promise<void> {
  const video = await detectCurrentYouTubeVideo();
  const signature = video
    ? `${video.videoId}|${video.title}|${video.isAvailable}|${video.transcriptAvailability}`
    : 'none';

  if (!force && signature === lastBroadcastSignature) {
    return;
  }
  lastBroadcastSignature = signature;

  const message: ExtensionMessage = {
    type: 'VIDEO_DETECTED',
    payload: video,
  };

  chrome.runtime.sendMessage(message).catch(() => {
    // Side panel may not be open; safe to ignore disconnected receiver errors.
  });
}

function scheduleMetadataBroadcast(): void {
  if (metadataDebounceTimer !== null) {
    window.clearTimeout(metadataDebounceTimer);
  }
  metadataDebounceTimer = window.setTimeout(() => {
    metadataDebounceTimer = null;
    void broadcastCurrentVideo();
  }, 250);
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message?.type === 'GET_CURRENT_VIDEO') {
    void detectCurrentYouTubeVideo().then(sendResponse);
    return true;
  }

  if (message?.type === 'EXTRACT_TRANSCRIPT') {
    void extractTranscriptForActiveVideo(message.preferredLanguage).then(sendResponse);
    return true;
  }

  return false;
});

// Event-driven YouTube SPA navigation listeners (no polling).
window.addEventListener('yt-navigate-finish', () => {
  cachedPlayerInfo = null;
  scheduleMetadataBroadcast();
});

window.addEventListener('yt-page-data-updated', () => {
  scheduleMetadataBroadcast();
});

// Observe <title> mutations to catch late title updates on YouTube SPA transitions without polling.
const titleElement = document.querySelector('title');
if (titleElement) {
  const titleObserver = new MutationObserver(() => {
    scheduleMetadataBroadcast();
  });
  titleObserver.observe(titleElement, { childList: true, characterData: true, subtree: true });

  window.addEventListener('beforeunload', () => {
    titleObserver.disconnect();
  });
}

// Initial video detection on script load.
void broadcastCurrentVideo(true);
