import { useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileDown,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import type { LibraryFilter } from '../../hooks/useLearningLibrary';
import {
  LEARNING_CATEGORIES,
  type LearningRecord,
  type LibrarySortOrder,
} from '../../types/learning';

export interface LearningLibrarySectionProps {
  records: LearningRecord[];
  totalCount: number;
  searchQuery: string;
  activeFilter: LibraryFilter;
  sortOrder: LibrarySortOrder;
  selectedRecordId: string | null;
  exportingRecordId: string | null;
  isLoading: boolean;
  error: string | null;
  onSearchChange: (query: string) => void;
  onFilterChange: (filter: LibraryFilter) => void;
  onSortOrderChange: (order: LibrarySortOrder) => void;
  onOpenRecord: (record: LearningRecord) => void;
  onExportPdf: (record: LearningRecord) => void;
  onDeleteRecord: (id: string) => void;
}

/**
 * Dedicated Learning Library section inside the Chrome side panel with search,
 * category filter, recent/oldest sorting, reopen-notes viewer, PDF export, and delete confirmation.
 */
export function LearningLibrarySection({
  records,
  totalCount,
  searchQuery,
  activeFilter,
  sortOrder,
  selectedRecordId,
  exportingRecordId,
  isLoading,
  error,
  onSearchChange,
  onFilterChange,
  onSortOrderChange,
  onOpenRecord,
  onExportPdf,
  onDeleteRecord,
}: LearningLibrarySectionProps) {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Learning Library
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {totalCount}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSortOrderChange(sortOrder === 'recent' ? 'oldest' : 'recent')}
          title="Toggle sort order"
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ArrowUpDown className="h-3 w-3" />
          <span>{sortOrder === 'recent' ? 'Recent' : 'Oldest'}</span>
        </button>
      </div>

      {/* Search & Category Filter Controls */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by video title..."
            aria-label="Search saved notes by title"
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Filter library by category"
          value={activeFilter}
          onChange={(event) => onFilterChange(event.target.value as LibraryFilter)}
          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="All">All Categories</option>
          {LEARNING_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading local library...
        </p>
      ) : records.length === 0 ? (
        <div className="rounded-lg bg-slate-50 px-3 py-5 text-center dark:bg-slate-800/50">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
            {totalCount === 0
              ? 'No saved learning notes yet'
              : 'No records match your search or category filter'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {totalCount === 0
              ? 'Analyze a YouTube video and click Save Notes to build your local study library.'
              : 'Clear the search box or switch the category filter to see other saved notes.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {records.map((record) => {
            const isSelected = record.id === selectedRecordId;
            const isExporting = record.id === exportingRecordId;
            const isConfirmingDelete = record.id === pendingDeleteId;

            return (
              <li
                key={record.id}
                className={`rounded-lg border p-2.5 transition ${
                  isSelected
                    ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-600 dark:bg-indigo-950/30'
                    : 'border-slate-200/90 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(record)}
                      className="block w-full truncate text-left text-xs font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                    >
                      {record.title}
                    </button>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {record.category}
                      </span>
                      {record.subcategory && record.subcategory !== 'General' && (
                        <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {record.subcategory}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        {new Date(record.analyzedAt || record.createdAt).toLocaleDateString()}
                      </span>
                      {record.pdfExportStatus === 'exported' && (
                        <span
                          title={record.lastExportPath || 'PDF exported'}
                          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          PDF
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(record)}
                      title="Open saved notes"
                      className="rounded p-1 text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportPdf(record)}
                      disabled={isExporting}
                      title="Export organized PDF"
                      className="rounded p-1 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    >
                      {isExporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <a
                      href={record.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Open on YouTube"
                      className="rounded p-1 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDeleteId(isConfirmingDelete ? null : record.id)
                      }
                      title="Delete record"
                      className="rounded p-1 text-slate-500 transition hover:bg-rose-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Delete Confirmation */}
                {isConfirmingDelete && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] dark:border-rose-900/60 dark:bg-rose-950/40">
                    <span className="font-medium text-rose-800 dark:text-rose-300">
                      Delete this saved note?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="rounded px-2 py-0.5 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingDeleteId(null);
                          onDeleteRecord(record.id);
                        }}
                        className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white hover:bg-rose-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
