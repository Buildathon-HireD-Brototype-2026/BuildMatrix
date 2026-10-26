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
  onRowClick?: (item: T) => void;
  /** Optional per-row className — receives the row item and index */
  rowClassName?: (item: T, index: number) => string;
  className?: string;
  minWidth?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyMessage = 'No records found',
  onRowClick,
  rowClassName,
  className = '',
  minWidth = 'min-w-[600px]',
}: DataTableProps<T>): React.ReactElement {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 text-on-surface-variant">
        <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mr-3" />
        <span className="font-body-md text-body-md">Loading table data...</span>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-on-surface-variant">
        <span className="material-symbols-outlined text-[36px] text-outline mb-2">
          folder_open
        </span>
        <span className="font-body-md text-body-md">{emptyMessage}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-x-auto w-full min-w-0 ${className}`}>
      <table className={`w-full text-left font-body-md text-[13px] ${minWidth}`}>
        <thead className="bg-surface-container-low text-on-surface-variant font-label-sm uppercase tracking-wider text-[11px] border-b border-border">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`py-3 px-3 sm:px-3.5 font-semibold ${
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
        <tbody className="divide-y divide-border">
          {data.map((item, idx) => (
            <tr
              key={keyExtractor(item, idx)}
              onClick={() => onRowClick?.(item)}
              className={`hover:bg-surface-container-high/40 transition-colors ${
                onRowClick ? 'cursor-pointer' : ''
              } ${rowClassName ? rowClassName(item, idx) : ''}`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-3 px-3 sm:px-3.5 ${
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
