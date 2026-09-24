import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 max-w-[1400px] animate-pulse">
      {/* Top Banner Skeleton */}
      <div className="h-16 rounded-[12px] bg-[#e2e8f0]/60 dark:bg-[#202020] border border-[#dbe3ef] dark:border-[#333333]" />

      {/* Hero / Urgent Banner Skeleton */}
      <div className="h-28 rounded-[12px] bg-[#e2e8f0]/50 dark:bg-[#202020] border border-[#dbe3ef] dark:border-[#333333]" />

      {/* Metrics Row Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-[10px] bg-[#e2e8f0]/60 dark:bg-[#202020] border border-[#dbe3ef] dark:border-[#333333]"
          />
        ))}
      </div>

      {/* Main Content & Sidebar Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="h-80 rounded-[12px] bg-[#e2e8f0]/50 dark:bg-[#202020] border border-[#dbe3ef] dark:border-[#333333]" />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <div className="h-80 rounded-[12px] bg-[#e2e8f0]/50 dark:bg-[#202020] border border-[#dbe3ef] dark:border-[#333333]" />
        </div>
      </div>
    </div>
  );
};
