import React from 'react';

export const PageSkeletonLoader = () => {
  return (
    <div className="w-full max-w-md sm:max-w-xl md:max-w-2xl mx-auto space-y-4 animate-pulse">
      {/* Top Banner Skeleton */}
      <div className="h-28 sm:h-32 rounded-3xl bg-blue-100/70 border border-blue-200/40" />

      {/* Header bar skeleton */}
      <div className="flex items-center justify-between px-1 pt-1">
        <div className="h-5 w-32 bg-slate-200 rounded-lg" />
        <div className="h-4 w-20 bg-slate-100 rounded-lg" />
      </div>

      {/* Card 1 Skeleton */}
      <div className="h-20 bg-white rounded-2xl border border-slate-100 shadow-xs p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50" />
          <div className="space-y-1.5">
            <div className="h-4 w-28 bg-slate-200 rounded" />
            <div className="h-3 w-16 bg-slate-100 rounded" />
          </div>
        </div>
        <div className="h-8 w-20 bg-emerald-50 rounded-xl" />
      </div>

      {/* Card 2 Skeleton */}
      <div className="h-20 bg-white rounded-2xl border border-slate-100 shadow-xs p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50" />
          <div className="space-y-1.5">
            <div className="h-4 w-32 bg-slate-200 rounded" />
            <div className="h-3 w-20 bg-slate-100 rounded" />
          </div>
        </div>
        <div className="h-8 w-20 bg-blue-50 rounded-xl" />
      </div>

      {/* Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
        <div className="h-24 bg-white rounded-2xl border border-slate-100" />
        <div className="h-24 bg-white rounded-2xl border border-slate-100" />
        <div className="h-24 bg-white rounded-2xl border border-slate-100" />
        <div className="h-24 bg-white rounded-2xl border border-slate-100" />
      </div>
    </div>
  );
};

export default PageSkeletonLoader;

