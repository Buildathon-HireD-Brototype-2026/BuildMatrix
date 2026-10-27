import React, { ReactNode } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T, index: number) => ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  isLoading?: boolean;
  emptyMessage?: string;
  emptySubtext?: string;
  emptyIcon?: string;
  onRowClick?: (item: T) => void;
  /** Optional per-row className — receives the row item and index */
  rowClassName?: (item: T, index: number) => string;
  className?: string;
  minWidth?: string;
  zebra?: boolean;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyMessage = 'No records found',
  emptySubtext = 'Try adjusting your filters or check back later.',
  emptyIcon = 'folder_open',
  onRowClick,
  rowClassName,
  className = '',
  minWidth = 'min-w-[600px]',
  zebra = false,
}: DataTableProps<T>): React.ReactElement {
  if (isLoading) {
    return (
      <div className={`w-full overflow-hidden rounded-2xl border border-border bg-surface-container ${className}`}>
        <div className="p-4 space-y-3">
          <div className="h-6 w-1/3 rounded-lg animate-shimmer" />
          <div className="space-y-2 pt-2">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="h-10 w-full rounded-xl animate-shimmer opacity-70" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className={`w-full rounded-2xl border border-border bg-surface-container p-10 flex flex-col items-center justify-center text-center ${className}`}>
        <div className="w-14 h-14 rounded-2xl bg-surface-container-high border border-border flex items-center justify-center text-outline mb-3 shadow-xs">
          <span className="material-symbols-outlined text-[28px]">{emptyIcon}</span>
        </div>
        <h4 className="font-headline-sm text-sm font-semibold text-on-surface">
          {emptyMessage}
        </h4>
        {emptySubtext && (
          <p className="font-body-sm text-xs text-on-surface-variant max-w-sm mt-1">
            {emptySubtext}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full rounded-2xl border border-border bg-surface-container overflow-hidden shadow-xs ${className}`}>
      <div className="overflow-x-auto w-full min-w-0 scrollbar-thin">
        <table className={`w-full text-left font-body-md text-xs sm:text-[13px] ${minWidth}`}>
          <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase tracking-wider text-[10px] sm:text-[11px] border-b border-border select-none">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-3.5 px-3.5 sm:px-4 font-bold ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/80">
            {data.map((item, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <tr
                  key={keyExtractor(item, idx)}
                  onClick={() => onRowClick?.(item)}
                  className={`transition-colors duration-150 ${
                    zebra && !isEven ? 'bg-surface-container-low/40' : ''
                  } ${
                    onRowClick
                      ? 'hover:bg-surface-container-high cursor-pointer'
                      : 'hover:bg-surface-container-high/50'
                  } ${rowClassName ? rowClassName(item, idx) : ''}`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3.5 px-3.5 sm:px-4 ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render
                        ? col.render(item, idx)
                        : (item as Record<string, unknown>)[col.key] !== undefined
                        ? String((item as Record<string, unknown>)[col.key])
                        : null}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
