import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { cn } from '../../lib/utils';

interface LoadingScreenProps {
  /** Optional status text */
  message?: string;
  /** Fullscreen overlay or inline container */
  fullScreen?: boolean;
  className?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Loading workspace...',
  fullScreen = true,
  className,
}) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center select-none z-50 bg-[#f2f5fa] dark:bg-[#181818] text-[#0d2253] dark:text-[#f5f5f5] transition-colors",
        fullScreen ? "fixed inset-0 min-h-screen" : "w-full h-full min-h-[300px]",
        className
      )}
    >
      <div className="flex flex-col items-center text-center max-w-xs px-6">
        {/* Institutional Crest */}
        <div className="w-12 h-12 rounded-[10px] bg-[#072159] dark:bg-[#252525] border border-[#0d2a6b] dark:border-[#383838] flex items-center justify-center shadow-sm mb-4">
          <ShieldCheck className="w-6 h-6 text-white dark:text-[#f47b32]" />
        </div>

        {/* Title */}
        <h2 className="text-sm font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
          Discipline Monitoring System
        </h2>
        <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-0.5 mb-5 font-medium">
          RNS First Grade College
        </p>

        {/* Clean, quiet indeterminate progress bar */}
        <div className="w-48 h-1 bg-[#dbe3ef] dark:bg-[#333333] rounded-full overflow-hidden mb-3">
          <div className="h-full w-1/3 bg-[#08215c] dark:bg-[#f47b32] rounded-full animate-[shimmer_1.4s_ease-in-out_infinite]" />
        </div>

        <p className="text-xs text-[#64748b] dark:text-[#888888]">
          {message}
        </p>
      </div>
    </div>
  );
};
