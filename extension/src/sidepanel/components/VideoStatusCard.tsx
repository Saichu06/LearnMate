import { useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Youtube,
} from 'lucide-react';
import type {
  TranscriptErrorState,
  TranscriptExtractionStatus,
} from '../../hooks/useTranscript';
import type { VideoDetectionStatus } from '../../hooks/useYouTubeVideo';
import type {
  DetectedVideo,
  ExtractedTranscript,
  TranscriptAvailability,
} from '../../types/learning';
import { formatSecondsToTimestamp } from '../../utils/transcript';

export interface VideoStatusCardProps {
  status: VideoDetectionStatus;
  video: DetectedVideo | null;
  extractionStatus: TranscriptExtractionStatus;
  transcript: ExtractedTranscript | null;
  transcriptError: TranscriptErrorState | null;
  selectedLanguage: string;
  onSelectLanguage: (languageCode: string) => void;
  onRefresh: () => void;
  onExtractTranscript: () => void;
  onRetryExtraction: () => void;
  onApplyManualTranscript: (rawText: string) => boolean;
  onClearTranscript: () => void;
  onSaveBookmark: (video: DetectedVideo) => void;
}

const AVAILABILITY_BADGE: Record<
  TranscriptAvailability,
  { label: string; className: string }
> = {
  available: {
    label: 'Captions Available',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  unavailable: {
    label: 'No Captions Detected',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300',
  },
  unknown: {
    label: 'Captions Unknown',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

const SOURCE_LABELS = {
  youtube_captions: 'YouTube Captions',
  youtube_dom: 'YouTube Transcript Panel',
  manual: 'Manual Transcript',
} as const;

/**
 * Functional video information and transcript extraction section for the LearnMate side panel.
 */
export function VideoStatusCard({
  status,
  video,
  extractionStatus,
  transcript,
  transcriptError,
  selectedLanguage,
  onSelectLanguage,
  onRefresh,
  onExtractTranscript,
  onRetryExtraction,
  onApplyManualTranscript,
  onClearTranscript,
  onSaveBookmark,
}: VideoStatusCardProps) {
  const [showManualInput, setShowManualInput] = useState<boolean>(false);
  const [manualDraft, setManualDraft] = useState<string>('');

  const availabilityBadge = video
    ? AVAILABILITY_BADGE[video.transcriptAvailability]
    : AVAILABILITY_BADGE.unknown;

  const captionTracks = video?.availableCaptionTracks ?? [];
  const shouldSuggestManual =
    video?.transcriptAvailability === 'unavailable' || extractionStatus === 'error';

  const handleApplyManual = () => {
    const applied = onApplyManualTranscript(manualDraft);
    if (applied) {
      setShowManualInput(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Youtube className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Video &amp; Transcript
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Refresh</span>
        </button>
      </div>

      {status === 'checking' && (
        <div className="flex items-center gap-2 py-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Checking current browser tab for a YouTube video...</span>
        </div>
      )}

      {status === 'not_youtube' && (
        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p className="font-medium text-slate-800 dark:text-slate-100">No YouTube video detected</p>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Open an educational video on YouTube to detect its metadata and extract its transcript.
          </p>
        </div>
      )}

      {status === 'unavailable' && (
        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p className="font-medium text-slate-800 dark:text-slate-100">
            Extension tab API unavailable
          </p>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Load the built extension in Chrome to enable automatic YouTube video detection and
            transcript extraction.
          </p>
        </div>
      )}

      {status === 'detected' && video && (
        <div className="space-y-3">
          {/* Video Title & Channel */}
          <div>
            <p className="line-clamp-2 text-sm font-medium leading-snug text-slate-900 dark:text-slate-100">
              {video.title}
            </p>
            {video.channelName && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {video.channelName}
              </p>
            )}
          </div>

          {/* Video Availability Warning */}
          {!video.isAvailable && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{video.availabilityReason || 'This video is currently unavailable.'}</span>
            </div>
          )}

          {/* Video URL */}
          <a
            href={video.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 truncate rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-indigo-600 transition hover:bg-slate-100 dark:bg-slate-800/70 dark:text-indigo-400 dark:hover:bg-slate-800"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="truncate">{video.url}</span>
          </a>

          {/* Status Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                ID: {video.videoId}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${availabilityBadge.className}`}
              >
                {availabilityBadge.label}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onSaveBookmark(video)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BookmarkPlus className="h-3 w-3" />
              <span>Save</span>
            </button>
          </div>

          {/* Caption Track Selector (if multiple tracks available) */}
          {captionTracks.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="caption-language-select"
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                Caption Track
              </label>
              <select
                id="caption-language-select"
                value={selectedLanguage}
                onChange={(e) => onSelectLanguage(e.target.value)}
                className="max-w-[200px] rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Auto (Best English / Manual)</option>
                {captionTracks.map((track) => (
                  <option key={`${track.languageCode}-${track.isAutoGenerated}`} value={track.languageCode}>
                    {track.label} {track.isAutoGenerated ? '(Auto)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Extraction Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExtractTranscript}
              disabled={extractionStatus === 'extracting' || !video.isAvailable}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              {extractionStatus === 'extracting' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Extracting Transcript...</span>
                </>
              ) : (
                <>
                  <FileText className="h-3.5 w-3.5" />
                  <span>{transcript ? 'Re-extract Transcript' : 'Extract Transcript'}</span>
                </>
              )}
            </button>

            {(extractionStatus === 'error' || extractionStatus === 'extracted') && (
              <button
                type="button"
                onClick={onRetryExtraction}
                title="Retry transcript extraction"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>

          {/* Extraction Status / Error Message */}
          {transcriptError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p className="leading-relaxed">{transcriptError.message}</p>
              </div>
            </div>
          )}

          {/* Extracted Transcript Preview */}
          {transcript && (
            <div className="space-y-2 rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Transcript Extracted</span>
                </div>
                <button
                  type="button"
                  onClick={onClearTranscript}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 rounded bg-white/80 px-1.5 py-0.5 dark:bg-slate-900/70">
                  <Clock className="h-3 w-3 text-slate-400" />
                  {transcript.totalDurationSeconds > 0
                    ? formatSecondsToTimestamp(transcript.totalDurationSeconds)
                    : 'Duration N/A'}
                </span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 dark:bg-slate-900/70">
                  {transcript.segments.length} segments
                </span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 dark:bg-slate-900/70">
                  {transcript.wordCount} words
                </span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 dark:bg-slate-900/70">
                  {SOURCE_LABELS[transcript.source]}
                </span>
              </div>

              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-md border border-slate-200/80 bg-white p-2 text-xs dark:border-slate-800 dark:bg-slate-950">
                {transcript.segments.slice(0, 40).map((segment, index) => (
                  <div key={`${segment.startSeconds}-${index}`} className="flex gap-2 leading-relaxed">
                    <span className="shrink-0 font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                      {formatSecondsToTimestamp(segment.startSeconds)}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">{segment.text}</span>
                  </div>
                ))}
                {transcript.segments.length > 40 && (
                  <p className="pt-1 text-center text-[11px] text-slate-400 dark:text-slate-500">
                    Showing first 40 of {transcript.segments.length} segments
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Kept locally in your browser. Nothing is sent to the server until analysis.</span>
              </div>
            </div>
          )}

          {/* Manual Transcript Fallback Toggle & Input */}
          <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowManualInput((prev) => !prev)}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {showManualInput
                ? 'Hide manual transcript fallback'
                : shouldSuggestManual
                  ? 'Paste a manual transcript (Recommended fallback)'
                  : 'Or paste a manual transcript'}
            </button>

            {showManualInput && (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={4}
                  value={manualDraft}
                  onChange={(e) => setManualDraft(e.target.value)}
                  placeholder={'Paste timestamped or plain text transcript...\nExample:\n00:15 Introduction to topic\n01:30 Core concept explanation'}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setManualDraft('')}
                    className="rounded-md px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyManual}
                    disabled={!manualDraft.trim()}
                    className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    Use Manual Transcript
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
