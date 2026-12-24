import { useCallback, useEffect, useState } from 'react';
import { useBackendHealth } from '../hooks/useBackendHealth';
import { useLearningLibrary } from '../hooks/useLearningLibrary';
import { useNoteAnalysis } from '../hooks/useNoteAnalysis';
import { useTheme } from '../hooks/useTheme';
import { useTranscript } from '../hooks/useTranscript';
import { useYouTubeVideo } from '../hooks/useYouTubeVideo';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../storage/settingsStorage';
import type {
  CategorySelection,
  DetectedVideo,
  LearningCategory,
  LearningRecord,
} from '../types/learning';
import { AnalysisPanel } from './components/AnalysisPanel';
import { CategorySelector } from './components/CategorySelector';
import { Header } from './components/Header';
import { LearningLibrarySection } from './components/LearningLibrarySection';
import { VideoStatusCard } from './components/VideoStatusCard';

/**
 * Root React component for the LearnMate Chrome Side Panel application.
 */
export function App() {
  const { theme, toggleTheme } = useTheme();
  const { status: videoStatus, video, refresh: refreshVideo } = useYouTubeVideo();
  const {
    extractionStatus,
    transcript,
    error: transcriptError,
    selectedLanguage,
    setSelectedLanguage,
    extractTranscript,
    retryExtraction,
    applyManualTranscript,
    clearTranscript,
  } = useTranscript(video);
  const {
    analysisStatus,
    statusMessage,
    result: analysisResult,
    error: analysisError,
    analyzeNotes,
    clearAnalysis,
  } = useNoteAnalysis(video?.videoId ?? null);
  const { connectionState, health, recheck: recheckBackend } = useBackendHealth();
  const {
    records,
    filteredRecords,
    searchQuery,
    activeFilter,
    sortOrder,
    isLoading,
    isSaving,
    exportingRecordId,
    error: libraryError,
    feedback: libraryFeedback,
    setSearchQuery,
    setActiveFilter,
    setSortOrder,
    clearFeedback,
    saveAnalyzedNotes,
    saveVideoBookmark,
    exportRecordPdf,
    removeRecord,
  } = useLearningLibrary();

  const [selectedCategory, setSelectedCategory] = useState<CategorySelection>(
    DEFAULT_SETTINGS.defaultCategory
  );
  const [reopenedRecord, setReopenedRecord] = useState<LearningRecord | null>(null);

  const activeVideoId = video?.videoId ?? null;

  useEffect(() => {
    clearFeedback();
  }, [activeVideoId, clearFeedback]);

  useEffect(() => {
    let active = true;

    loadSettings()
      .then((settings) => {
        if (active) {
          setSelectedCategory(settings.defaultCategory);
        }
      })
      .catch(() => {
        // Retain default category if settings cannot be read.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSelectCategory = useCallback((category: CategorySelection) => {
    setSelectedCategory(category);
    void saveSettings({ defaultCategory: category });
  }, []);

  const handleSaveBookmark = useCallback(
    (detectedVideo: DetectedVideo) => {
      const resolvedCategory: LearningCategory =
        analysisResult?.categoryDetection.primaryCategory ??
        (selectedCategory === 'auto' ? 'Other' : selectedCategory);
      void saveVideoBookmark(detectedVideo, resolvedCategory);
    },
    [saveVideoBookmark, selectedCategory, analysisResult]
  );

  const handleAnalyze = useCallback(() => {
    if (!video || !transcript) {
      return;
    }
    setReopenedRecord(null);
    clearFeedback();
    void analyzeNotes(video, transcript, selectedCategory);
  }, [video, transcript, selectedCategory, analyzeNotes, clearFeedback]);

  const handleSaveAnalyzedNotes = useCallback(async () => {
    if (!analysisResult) {
      return;
    }
    await saveAnalyzedNotes(video, analysisResult);
  }, [video, analysisResult, saveAnalyzedNotes]);

  const handleExportActivePdf = useCallback(async () => {
    if (reopenedRecord) {
      const result = await exportRecordPdf(reopenedRecord);
      if (result) {
        setReopenedRecord((prev) =>
          prev
            ? {
                ...prev,
                pdfExportStatus: 'exported',
                lastExportPath: result.relativePath,
              }
            : null
        );
      }
      return;
    }

    if (!analysisResult) {
      return;
    }

    // Save or update in IndexedDB first so PDF export status and record stay synchronized
    const saved = await saveAnalyzedNotes(video, analysisResult);
    if (saved?.record) {
      await exportRecordPdf(saved.record);
    }
  }, [reopenedRecord, analysisResult, video, saveAnalyzedNotes, exportRecordPdf]);

  const handleOpenSavedRecord = useCallback(
    (record: LearningRecord) => {
      clearFeedback();
      setReopenedRecord(record);
    },
    [clearFeedback]
  );

  const handleDeleteRecord = useCallback(
    (id: string) => {
      if (reopenedRecord?.id === id) {
        setReopenedRecord(null);
      }
      void removeRecord(id);
    },
    [reopenedRecord, removeRecord]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        backendState={connectionState}
        backendVersion={health?.version}
        onRecheckBackend={recheckBackend}
      />

      <main className="mx-auto flex max-w-md flex-col gap-3.5 p-4">
        <VideoStatusCard
          status={videoStatus}
          video={video}
          extractionStatus={extractionStatus}
          transcript={transcript}
          transcriptError={transcriptError}
          selectedLanguage={selectedLanguage}
          onSelectLanguage={setSelectedLanguage}
          onRefresh={refreshVideo}
          onExtractTranscript={() => {
            void extractTranscript();
          }}
          onRetryExtraction={() => {
            void retryExtraction();
          }}
          onApplyManualTranscript={applyManualTranscript}
          onClearTranscript={clearTranscript}
          onSaveBookmark={handleSaveBookmark}
        />

        <CategorySelector
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
        />

        <AnalysisPanel
          video={video}
          transcript={transcript}
          selectedCategory={selectedCategory}
          backendOnline={connectionState === 'online'}
          analysisStatus={analysisStatus}
          statusMessage={statusMessage}
          result={analysisResult}
          reopenedRecord={reopenedRecord}
          error={analysisError}
          isSaving={isSaving}
          isExportingPdf={Boolean(exportingRecordId)}
          libraryFeedback={libraryFeedback}
          onAnalyze={handleAnalyze}
          onSaveNotes={() => {
            void handleSaveAnalyzedNotes();
          }}
          onExportPdf={() => {
            void handleExportActivePdf();
          }}
          onCloseReopenedRecord={() => setReopenedRecord(null)}
          onClear={clearAnalysis}
        />

        <LearningLibrarySection
          records={filteredRecords}
          totalCount={records.length}
          searchQuery={searchQuery}
          activeFilter={activeFilter}
          sortOrder={sortOrder}
          selectedRecordId={reopenedRecord?.id ?? null}
          exportingRecordId={exportingRecordId}
          isLoading={isLoading}
          error={libraryError}
          onSearchChange={setSearchQuery}
          onFilterChange={setActiveFilter}
          onSortOrderChange={setSortOrder}
          onOpenRecord={handleOpenSavedRecord}
          onExportPdf={(record) => {
            void exportRecordPdf(record);
          }}
          onDeleteRecord={handleDeleteRecord}
        />
      </main>
    </div>
  );
}
