import * as React from "react"
import { cn } from "../../lib/utils"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    const variants = {
      default: "bg-gray-900 dark:bg-[#3b82f6] text-white hover:bg-gray-800 dark:hover:bg-[#2563eb] shadow-sm",
      destructive: "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-100 dark:border-red-900/50",
      outline: "border border-gray-200 dark:border-[#383838] bg-transparent hover:bg-gray-50 dark:hover:bg-[#282828] text-gray-900 dark:text-[#f5f5f5]",
      secondary: "bg-gray-100 dark:bg-[#282828] text-gray-900 dark:text-[#f5f5f5] hover:bg-gray-200 dark:hover:bg-[#333333] border border-transparent dark:border-[#383838]",
      ghost: "hover:bg-gray-100 dark:hover:bg-[#282828] hover:text-gray-900 dark:hover:text-[#f5f5f5] text-gray-600 dark:text-[#a1a1aa]",
      link: "text-gray-900 dark:text-[#60a5fa] underline-offset-4 hover:underline",
    }
    
    const sizes = {
      default: "h-9 px-4 py-2",
      sm: "h-8 rounded-md px-3 text-xs",
      lg: "h-10 rounded-md px-8",
      icon: "h-9 w-9",
    }

    return (
      <button
        className={cn(
          "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
