import React from 'react';

export const Badge = ({ variant = 'default', children, className = '' }) => {
  const styles = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    taken: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    missed: 'bg-rose-50 text-rose-700 border-rose-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
    lowStock: 'bg-orange-50 text-orange-700 border-orange-200',
    accepted: 'bg-blue-50 text-[#2563EB] border-blue-200',
    revoked: 'bg-slate-100 text-slate-500 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[variant] || styles.default
      } ${className}`}
    >
      {children}
    </span>
  );
};
