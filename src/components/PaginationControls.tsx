import React from 'react';
import { ChevronLeft, ChevronRight, Layers, ScrollText } from 'lucide-react';

export type BrowseMode = 'paged' | 'continuous';

export const LISTINGS_PER_PAGE = 20;

interface BrowseModeToggleProps {
  mode: BrowseMode;
  onChange: (mode: BrowseMode) => void;
  pageSize?: number;
}

export const BrowseModeToggle: React.FC<BrowseModeToggleProps> = ({
  mode,
  onChange,
  pageSize = LISTINGS_PER_PAGE,
}) => {
  return (
    <div
      role="group"
      aria-label="Listing display mode"
      className="inline-flex items-center p-0.5 md:p-1 rounded-lg md:rounded-xl bg-white border border-[#E5E3DC] gap-0.5 md:gap-1 shrink-0"
    >
      <button
        type="button"
        onClick={() => onChange('paged')}
        aria-pressed={mode === 'paged'}
        className={`min-h-[30px] md:min-h-[36px] px-2 md:px-3 py-1 md:py-1.5 rounded-md md:rounded-lg text-[11px] md:text-xs font-semibold inline-flex items-center gap-1 md:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'paged'
            ? 'bg-[#181A1B] text-white'
            : 'text-[#5E6266] hover:text-[#181A1B] hover:bg-[#FAF9F6]'
        }`}
      >
        <Layers className="w-3 h-3 md:w-3.5 md:h-3.5" />
        <span className="sm:hidden">Pages</span>
        <span className="hidden sm:inline">Pages ({pageSize}/page)</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('continuous')}
        aria-pressed={mode === 'continuous'}
        className={`min-h-[30px] md:min-h-[36px] px-2 md:px-3 py-1 md:py-1.5 rounded-md md:rounded-lg text-[11px] md:text-xs font-semibold inline-flex items-center gap-1 md:gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'continuous'
            ? 'bg-[#1B5E3F] text-white'
            : 'text-[#5E6266] hover:text-[#181A1B] hover:bg-[#FAF9F6]'
        }`}
      >
        <ScrollText className="w-3 h-3 md:w-3.5 md:h-3.5" />
        <span className="sm:hidden">All</span>
        <span className="hidden sm:inline">Continuous scroll</span>
      </button>
    </div>
  );
};

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalItems,
  pageSize = LISTINGS_PER_PAGE,
  onPageChange,
  itemLabel = 'listings',
}) => {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const getPageNumbers = (): Array<number | 'ellipsis'> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);

    if (start > 2) pages.push('ellipsis');
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E5E3DC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-xs sm:text-sm text-[#5E6266] tabular-nums">
        Showing <strong className="text-[#181A1B]">{startItem}–{endItem}</strong> of{' '}
        <strong className="text-[#181A1B]">{totalItems}</strong> {itemLabel} · Page{' '}
        <strong className="text-[#181A1B]">{safePage}</strong> of{' '}
        <strong className="text-[#181A1B]">{totalPages}</strong>
      </p>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-semibold text-[#181A1B] hover:border-[#181A1B] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>

          {getPageNumbers().map((entry, idx) =>
            entry === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-2 text-xs text-[#6B7075] select-none"
              >
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                aria-current={entry === safePage ? 'page' : undefined}
                className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  entry === safePage
                    ? 'bg-[#1B5E3F] text-white'
                    : 'border border-[#E5E3DC] bg-white text-[#42464A] hover:border-[#181A1B]'
                }`}
              >
                {entry}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs font-semibold text-[#181A1B] hover:border-[#181A1B] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </nav>
      )}
    </div>
  );
};
