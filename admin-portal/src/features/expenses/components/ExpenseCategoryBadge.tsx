import React from 'react';
import { ExpenseType } from '../types';

interface ExpenseCategoryBadgeProps {
  category: ExpenseType | string;
  className?: string;
  showIcon?: boolean;
}

export const ExpenseCategoryBadge: React.FC<ExpenseCategoryBadgeProps> = ({
  category,
  className = '',
  showIcon = true,
}) => {
  const cat = (category || 'other').toLowerCase();

  let label = 'Other';
  let bgClass = 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
  let icon = 'receipt_long';

  switch (cat) {
    case 'toll':
      label = 'Toll';
      bgClass = 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
      icon = 'toll';
      break;
    case 'fuel':
      label = 'Fuel';
      bgClass = 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20';
      icon = 'local_gas_station';
      break;
    case 'parking':
      label = 'Parking';
      bgClass = 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20';
      icon = 'local_parking';
      break;
    default:
      label = category ? category.charAt(0).toUpperCase() + category.slice(1).toLowerCase() : 'Other';
      bgClass = 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
      icon = 'receipt_long';
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${bgClass} ${className}`}
    >
      {showIcon && (
        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
          {icon}
        </span>
      )}
      {label}
    </span>
  );
};
