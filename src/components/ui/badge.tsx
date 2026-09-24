import * as React from "react"
import { cn } from "../../lib/utils"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'warning' | 'success' | 'info';
  children?: React.ReactNode;
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = {
    default: "border-transparent bg-gray-100 dark:bg-[#2c2c2c] text-gray-900 dark:text-[#f5f5f5]",
    secondary: "border-transparent bg-gray-50 dark:bg-[#252525] text-gray-600 dark:text-[#a1a1aa] border border-gray-200 dark:border-[#383838]",
    destructive: "border-transparent bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border dark:border-red-900/50",
    outline: "text-gray-700 dark:text-[#d4d4d8] border-gray-200 dark:border-[#383838]",
    warning: "border-transparent bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border dark:border-amber-900/50",
    success: "border-transparent bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border dark:border-emerald-900/50",
    info: "border-transparent bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border dark:border-blue-900/50",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-gray-950 focus:ring-offset-2",
        variants[variant],
        className
      )}
      {...props}
    />
  )
}

export { Badge }
