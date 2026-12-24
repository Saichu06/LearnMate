import { FolderKanban, Wand2 } from 'lucide-react';
import {
  LEARNING_CATEGORIES,
  type CategorySelection,
} from '../../types/learning';

export interface CategorySelectorProps {
  selectedCategory: CategorySelection;
  onSelectCategory: (category: CategorySelection) => void;
}

/**
 * Allows the learner to use AI auto-detection or explicitly override the learning category.
 */
export function CategorySelector({
  selectedCategory,
  onSelectCategory,
}: CategorySelectorProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Learning Category
          </h2>
        </div>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {selectedCategory === 'auto' ? 'AI Auto-detect' : 'Manual Override'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Learning category">
        <button
          type="button"
          role="radio"
          aria-checked={selectedCategory === 'auto'}
          onClick={() => onSelectCategory('auto')}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            selectedCategory === 'auto'
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs dark:border-indigo-500 dark:bg-indigo-500'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Wand2 className="h-3 w-3" />
          <span>Auto-detect</span>
        </button>

        {LEARNING_CATEGORIES.map((category) => {
          const isSelected = category === selectedCategory;
          return (
            <button
              key={category}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectCategory(category)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs dark:border-indigo-500 dark:bg-indigo-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>
    </section>
  );
}
