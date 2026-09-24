import * as React from "react"

const Switch = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { defaultChecked?: boolean }>(
  ({ className, defaultChecked, ...props }, ref) => {
    const [checked, setChecked] = React.useState(defaultChecked || false);
    
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => setChecked(!checked)}
        className={`peer inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-950 dark:focus-visible:ring-[#f47b32] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#181818] disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "bg-[#0b2568] dark:bg-[#f47b32]" : "bg-gray-200 dark:bg-[#383838]"} ${className || ""}`}
        ref={ref}
        {...props}
      >
        <span
          data-state={checked ? "checked" : "unchecked"}
          className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    )
  }
)
Switch.displayName = "Switch"

export { Switch }
