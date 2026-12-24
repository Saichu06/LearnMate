import {
  AlertCircle,
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Clock,
  FileDown,
  HelpCircle,
  Info,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import type { LibraryFeedback } from '../../hooks/useLearningLibrary';
import type {
  NoteAnalysisError,
  NoteAnalysisStatus,
} from '../../hooks/useNoteAnalysis';
import type {
  CategorySelection,
  DetectedVideo,
  ExtractedTranscript,
  LearningRecord,
  NoteAnalysisResponse,
} from '../../types/learning';

export interface AnalysisPanelProps {
  video: DetectedVideo | null;
  transcript: ExtractedTranscript | null;
  selectedCategory: CategorySelection;
  backendOnline: boolean;
  analysisStatus: NoteAnalysisStatus;
  statusMessage: string | null;
  result: NoteAnalysisResponse | null;
  reopenedRecord: LearningRecord | null;
  error: NoteAnalysisError | null;
  isSaving: boolean;
  isExportingPdf: boolean;
  libraryFeedback: LibraryFeedback | null;
  onAnalyze: () => void;
  onSaveNotes: () => void;
  onExportPdf: () => void;
  onCloseReopenedRecord: () => void;
  onClear: () => void;
}

/**
 * Functional Gemini AI analysis trigger, Save Notes & Export PDF controls,
 * and structured learning notes preview (supporting both live analyses and reopened saved notes).
 */
export function AnalysisPanel({
  video,
  transcript,
  selectedCategory,
  backendOnline,
  analysisStatus,
  statusMessage,
  result,
  reopenedRecord,
  error,
  isSaving,
  isExportingPdf,
  libraryFeedback,
  onAnalyze,
  onSaveNotes,
  onExportPdf,
  onCloseReopenedRecord,
  onClear,
}: AnalysisPanelProps) {
  const activeAnalysis = reopenedRecord?.analysis ?? result;
  const isViewingSaved = Boolean(reopenedRecord);
  const canAnalyze = Boolean(video && transcript && backendOnline && analysisStatus !== 'analyzing');

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isViewingSaved ? 'Saved Study Notes' : 'AI Learning Analysis'}
          </h2>
        </div>

        {isViewingSaved ? (
          <button
            type="button"
            onClick={onCloseReopenedRecord}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Back to Live</span>
          </button>
        ) : (
          result && (
            <button
              type="button"
              onClick={onClear}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Clear
            </button>
          )
        )}
      </div>

      {/* Live Analysis Trigger Row (hidden when viewing a reopened saved record) */}
      {!isViewingSaved && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            {analysisStatus === 'analyzing' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing with Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {result
                    ? 'Re-analyze Video'
                    : transcript
                      ? 'Analyze Video'
                      : 'Extract Transcript to Analyze'}
                </span>
              </>
            )}
          </button>

          {(analysisStatus === 'error' || analysisStatus === 'completed') && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={!canAnalyze}
              title="Retry analysis"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {/* Reopened Saved Record Banner */}
      {isViewingSaved && reopenedRecord && (
        <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/60 p-2.5 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{reopenedRecord.title}</p>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
            Saved on {new Date(reopenedRecord.analyzedAt || reopenedRecord.createdAt).toLocaleString()}
          </p>
        </div>
      )}

      {/* Contextual guidance */}
      {!isViewingSaved && analysisStatus === 'idle' && !result && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {!backendOnline
            ? 'Start the local Spring Boot backend (port 8080) to enable Gemini analysis.'
            : !transcript
              ? 'Extract or paste a transcript above first. Transcript data is sent only when you click Analyze Video.'
              : selectedCategory === 'auto'
                ? 'Ready to analyze. Gemini will detect the learning category and extract grounded notes.'
                : `Ready to analyze using the ${selectedCategory} prompt template.`}
        </p>
      )}

      {/* Loading progress feedback */}
      {!isViewingSaved && analysisStatus === 'analyzing' && statusMessage && (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/70 p-2.5 text-xs text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Error feedback */}
      {!isViewingSaved && error && (
        <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">
                Analysis Failed{error.status ? ` (HTTP ${error.status})` : ''}
              </p>
              <p className="leading-relaxed">{error.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Save Notes & Export PDF Action Bar (when analysis is available) */}
      {(activeAnalysis || reopenedRecord) && (
        <div className="mt-2.5 flex items-center gap-2">
          {!isViewingSaved && result && (
            <button
              type="button"
              onClick={onSaveNotes}
              disabled={isSaving}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{isSaving ? 'Saving...' : 'Save Notes'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            {isExportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>{isExportingPdf ? 'Exporting PDF...' : 'Export PDF'}</span>
          </button>
        </div>
      )}

      {/* Save / Export Status Banner */}
      {libraryFeedback && (
        <div
          className={`mt-2 flex items-start gap-2 rounded-lg border p-2 text-[11px] ${
            libraryFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {libraryFeedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span className="break-all leading-relaxed">{libraryFeedback.message}</span>
        </div>
      )}

      {/* Structured Analysis Preview */}
      {activeAnalysis ? (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          {/* Category Classification Banner */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-indigo-500">
                {activeAnalysis.categoryDetection.primaryCategory}
              </span>
              {activeAnalysis.categoryDetection.subcategory && (
                <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  {activeAnalysis.categoryDetection.subcategory}
                </span>
              )}
              <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                {activeAnalysis.categoryDetection.userSelected
                  ? 'User Selected'
                  : `${Math.round(activeAnalysis.categoryDetection.confidenceScore * 100)}% confidence`}
              </span>
              {activeAnalysis.categoryDetection.uncertain && (
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  Uncertain
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {activeAnalysis.categoryDetection.explanation}
            </p>
          </div>

          {/* Summary */}
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Summary
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {activeAnalysis.notes.summary}
            </p>
          </div>

          {/* Key Concepts */}
          {activeAnalysis.notes.keyConcepts.length > 0 && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Key Concepts
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {activeAnalysis.notes.keyConcepts.map((concept, idx) => (
                  <li
                    key={`${concept.name}-${idx}`}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {concept.name}
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {concept.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Important Points */}
          {activeAnalysis.notes.importantPoints.length > 0 && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Important Points
              </h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300">
                {activeAnalysis.notes.importantPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Category-Specific Topic Sections */}
          {activeAnalysis.notes.topicSections.length > 0 && (
            <div className="space-y-2">
              {activeAnalysis.notes.topicSections.map((section, idx) => (
                <div
                  key={`${section.heading}-${idx}`}
                  className="rounded-lg border border-slate-200/80 p-2.5 dark:border-slate-800"
                >
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <BookMarked className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{section.heading}</span>
                  </h4>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300">
                    {section.items.map((item, itemIdx) => (
                      <li key={itemIdx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Examples */}
          {activeAnalysis.notes.examples.length > 0 && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Examples
              </h3>
              <div className="mt-1.5 space-y-2">
                {activeAnalysis.notes.examples.map((ex, idx) => (
                  <div
                    key={`${ex.title}-${idx}`}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {ex.title}
                      </span>
                      {ex.timestamp && (
                        <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                          {ex.timestamp}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{ex.description}</p>
                    {ex.codeSnippet && (
                      <pre className="mt-1.5 overflow-x-auto rounded bg-slate-900 p-2 font-mono text-[11px] text-slate-100">
                        <code>{ex.codeSnippet}</code>
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Important Timestamps */}
          {activeAnalysis.notes.importantTimestamps.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Clock className="h-3 w-3" />
                <span>Important Timestamps</span>
              </h3>
              <ul className="mt-1.5 space-y-1 text-xs">
                {activeAnalysis.notes.importantTimestamps.map((ts, idx) => (
                  <li key={`${ts.timestamp}-${idx}`} className="flex gap-2">
                    <span className="shrink-0 font-mono text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                      {ts.timestamp}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      <strong className="font-medium text-slate-900 dark:text-slate-100">
                        {ts.topic}:
                      </strong>{' '}
                      {ts.summary}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Revision Questions */}
          {activeAnalysis.notes.revisionQuestions.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <HelpCircle className="h-3 w-3" />
                <span>Revision Questions</span>
              </h3>
              <ul className="mt-1.5 space-y-1.5 text-xs">
                {activeAnalysis.notes.revisionQuestions.map((rq, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-slate-200/80 p-2 dark:border-slate-800"
                  >
                    <p className="font-medium text-slate-900 dark:text-slate-100">{rq.question}</p>
                    {rq.answerHint && (
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Hint: {rq.answerHint}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Supplementary Explanations */}
          {activeAnalysis.notes.supplementaryExplanations.length > 0 && (
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <h3 className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Info className="h-3.5 w-3.5" />
                <span>Supplementary Explanations (AI-Generated)</span>
              </h3>
              <ul className="mt-1.5 space-y-1.5 text-xs">
                {activeAnalysis.notes.supplementaryExplanations.map((sup, idx) => (
                  <li key={idx}>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{sup.topic}</p>
                    <p className="text-slate-700 dark:text-slate-300">{sup.explanation}</p>
                    <p className="mt-0.5 text-[10px] italic text-amber-700 dark:text-amber-400">
                      {sup.disclaimer}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Analysis Metadata Footer */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            <span>Model: {activeAnalysis.analysisMetadata.model}</span>
            <span>•</span>
            <span>Template: {activeAnalysis.analysisMetadata.promptTemplate}</span>
            <span>•</span>
            <span>Chunks: {activeAnalysis.analysisMetadata.chunkCount}</span>
            <span>•</span>
            <span>
              {activeAnalysis.analysisMetadata.cached
                ? 'Cached'
                : `${activeAnalysis.analysisMetadata.processingTimeMs} ms`}
            </span>
          </div>
        </div>
      ) : (
        isViewingSaved &&
        reopenedRecord && (
          <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
            {reopenedRecord.summary}
          </div>
        )
      )}
    </section>
  );
}
