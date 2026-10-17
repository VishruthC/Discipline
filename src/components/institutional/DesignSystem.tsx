import React from 'react';
import { cn } from '../../lib/utils';
import { LucideIcon, Check, AlertTriangle, ShieldCheck } from 'lucide-react';

/* ==========================================================================
   INSTITUTIONAL DESIGN SYSTEM TOKENS & COMPONENTS
   Reference: Academic Disciplinary Governance Design Specification
   Palette: Navy #062D78 / #08215c, Soft Blue #EEF4FF, Accent Orange #F47B32
   ========================================================================== */

/**
 * 1. SECTION CARD
 * Physical institutional record card with clean 1px border and soft shadow.
 */
interface SectionCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({ children, className, ...props }) => {
  return (
    <div
      className={cn(
        "bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[12px] shadow-[0_1px_3px_rgba(7,33,88,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.4)] overflow-hidden transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

/**
 * 2. SECTION HEADER
 * Clean serif heading with institutional line icon and optional status badge.
 */
interface SectionHeaderProps {
  title: string;
  icon?: LucideIcon;
  badge?: React.ReactNode;
  subtitle?: string;
  className?: string;
  action?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  icon: Icon,
  badge,
  subtitle,
  className,
  action,
}) => {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-b border-[#e6edf8] dark:border-[#333333] px-5 py-3.5 bg-white dark:bg-[#1e1e1e] transition-colors", className)}>
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <div className="w-7 h-7 rounded-[6px] bg-[#f0f4fd] dark:bg-[#282828] border border-[#d6e3f8] dark:border-[#383838] flex items-center justify-center text-[#08215c] dark:text-[#F47B32] shrink-0">
            <Icon className="w-4 h-4 text-[#08215c] dark:text-[#F47B32]" />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[15px] font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight truncate">
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="text-[11px] text-[#556987] dark:text-[#a1a1aa] font-normal mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

/**
 * 3. STATUS BADGE
 * Compact institutional badge/pill.
 */
export type StatusBadgeVariant =
  | 'default'
  | 'navy'
  | 'urgent'
  | 'watchlist'
  | 'verified'
  | 'pending'
  | 'review'
  | 'room'
  | 'neutral';

interface StatusBadgeProps {
  children: React.ReactNode;
  variant?: StatusBadgeVariant;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  children,
  variant = 'default',
  className,
}) => {
  const variantStyles: Record<StatusBadgeVariant, string> = {
    default: "bg-[#eef4ff] dark:bg-[#202020] text-[#08215c] dark:text-[#93c5fd] border-[#cdddf8] dark:border-[#383838]",
    navy: "bg-[#08215c] dark:bg-[#2a2a2a] text-white border-transparent",
    urgent: "bg-[#fde8e8] dark:bg-[#3b1219] text-[#9b1c1c] dark:text-[#fca5a5] border-[#f8b4b4] dark:border-[#7f1d1d] font-bold",
    watchlist: "bg-[#fef0e7] dark:bg-[#381c0d] text-[#c2410c] dark:text-[#fdba74] border-[#fed7aa] dark:border-[#9a3412]",
    verified: "bg-[#edfdf7] dark:bg-[#06281e] text-[#087a69] dark:text-[#6ee7b7] border-[#bbf7d0] dark:border-[#065f46]",
    pending: "bg-[#fef9c3] dark:bg-[#34270a] text-[#854d0e] dark:text-[#fde047] border-[#fef08a] dark:border-[#854d0e]",
    review: "bg-[#e0e7ff] dark:bg-[#2a243d] text-[#3730a3] dark:text-[#a5b4fc] border-[#c7d2fe] dark:border-[#4338ca]",
    room: "bg-[#eaf1fc] dark:bg-[#222222] text-[#1e40af] dark:text-[#93c5fd] border-[#bfdbfe] dark:border-[#383838]",
    neutral: "bg-[#f1f5f9] dark:bg-[#262626] text-[#475569] dark:text-[#d4d4d8] border-[#cbd5e1] dark:border-[#383838]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[4px] border",
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
};

/**
 * 4. VIOLATION CLASS BADGE
 * Soft pastel rectangular badges matching the proctorial incident classification in the screenshot.
 */
export type ViolationTone = 'orange' | 'purple' | 'red' | 'blue' | 'gray';

interface ViolationBadgeProps {
  label: string;
  tone?: ViolationTone;
  subtext?: string;
}

export const ViolationBadge: React.FC<ViolationBadgeProps> = ({
  label,
  tone = 'blue',
  subtext,
}) => {
  const toneStyles: Record<ViolationTone, { badge: string; text: string }> = {
    orange: {
      badge: "bg-[#fff1e7] dark:bg-[#381c0d] text-[#9a3412] dark:text-[#fdba74] border-[#ffedd5] dark:border-[#9a3412]",
      text: "text-[#7c2d12] dark:text-[#fdba74]",
    },
    purple: {
      badge: "bg-[#f2efff] dark:bg-[#2a203a] text-[#5b21b6] dark:text-[#c4b5fd] border-[#ede9fe] dark:border-[#581c87]",
      text: "text-[#4c1d95] dark:text-[#c4b5fd]",
    },
    red: {
      badge: "bg-[#feeef0] dark:bg-[#381219] text-[#991b1b] dark:text-[#fca5a5] border-[#fecdd3] dark:border-[#881337]",
      text: "text-[#881337] dark:text-[#fca5a5]",
    },
    blue: {
      badge: "bg-[#eef5ff] dark:bg-[#282828] text-[#1e40af] dark:text-[#93c5fd] border-[#dbeafe] dark:border-[#383838]",
      text: "text-[#1e3a8a] dark:text-[#93c5fd]",
    },
    gray: {
      badge: "bg-[#f1f5f9] dark:bg-[#262626] text-[#334155] dark:text-[#d4d4d8] border-[#e2e8f0] dark:border-[#383838]",
      text: "text-[#475569] dark:text-[#d4d4d8]",
    },
  };

  return (
    <div className="space-y-1">
      <span
        className={cn(
          "inline-block text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-[3px] border leading-tight",
          toneStyles[tone].badge
        )}
      >
        {label}
      </span>
      {subtext && (
        <p className="text-[11px] text-[#556987] dark:text-[#CDCDCD] leading-tight font-normal">
          {subtext}
        </p>
      )}
    </div>
  );
};

/**
 * 5. METADATA ITEM
 * Compact label-value block with optional icon.
 */
interface MetadataItemProps {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export const MetadataItem: React.FC<MetadataItemProps> = ({
  label,
  value,
  icon: Icon,
  className,
}) => {
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      {Icon && (
        <div className="w-5 h-5 rounded-[4px] bg-[#f0f4fd] dark:bg-[#282828] flex items-center justify-center text-[#08215c] dark:text-[#93c5fd] shrink-0 mt-0.5">
          <Icon className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
        </div>
      )}
      <div className="min-w-0">
        <span className="block text-[10px] font-bold text-[#64748b] dark:text-[#a1a1aa] uppercase tracking-wider">
          {label}
        </span>
        <span className="block text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5] mt-0.5 truncate">
          {value}
        </span>
      </div>
    </div>
  );
};

/**
 * 6. ALERT BANNER / EXECUTIVE SUMMONS CARD
 * Deep navy announcement card with warm orange icon container and serif title.
 */
interface AlertBannerProps {
  refCode?: string;
  categoryTag?: string;
  title: string;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({
  refCode,
  categoryTag = "EXECUTIVE SUMMONS",
  title,
  description,
  primaryActionLabel = "OPEN DOSSIER",
  onPrimaryAction,
  secondaryActionLabel = "Dismiss",
  onSecondaryAction,
  className,
}) => {
  return (
    <div
      className={cn(
        "relative rounded-[12px] bg-[#072159] dark:bg-[#222222] text-white p-5 border border-[#0d2a6b] dark:border-[#383838] shadow-md overflow-hidden transition-colors",
        className
      )}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 border border-[#0B2568] dark:border-[#222222]">
        <div className="flex items-start gap-4">
          {/* Orange Emblem Container */}
          <div className="w-10 h-10 rounded-[8px] bg-[#f47b32] flex items-center justify-center text-white shrink-0 shadow-sm mt-0.5">
            <AlertTriangle className="w-5 h-5 text-white bg-[#F47B32] dark:bg-[#2A2A2A]" />
          </div>

          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold text-[#f47b32] tracking-wider uppercase bg-[#f47b32]/15 px-2 py-0.5 rounded border border-[#f47b32]/30">
                {categoryTag}
              </span>
              {refCode && (
                <span className="text-[11px] text-[#93c5fd] font-medium">
                  REF: {refCode}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
              {title}
            </h2>
            <p className="text-xs text-[#cbd5e1] leading-relaxed font-normal">
              {description}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white text-xs font-bold tracking-wide uppercase transition-colors shadow-sm cursor-pointer border border-[#2A2A2A]"
            >
              {primaryActionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] bg-[#ffffff] hover:bg-white/90 text-[#2A2A2A] text-xs font-medium transition-colors cursor-pointer border border-white/10"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * 7. STAT METRIC CARD
 * Matches the 4-column metric blocks at the top of the reference screenshot.
 */
interface StatMetricCardProps {
  label: string;
  value: string | number;
  badge?: React.ReactNode;
  subtitle: string;
  subBadge?: string;
  icon?: LucideIcon;
  iconBg?: string;
  iconColor?: string;
}

export const StatMetricCard: React.FC<StatMetricCardProps> = ({
  label,
  value,
  badge,
  subtitle,
  subBadge,
  icon: Icon,
  iconBg = "bg-[#eaf1fc] dark:bg-[#262626]",
  iconColor = "text-[#08215c] dark:text-[#93c5fd]",
}) => {
  return (
    <SectionCard className="p-4 sm:p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] tracking-wider uppercase">
            {label}
          </span>
          {Icon && (
            <div className={cn("w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 border border-black/5 dark:border-white/5", iconBg)}>
              <Icon className={cn("w-4 h-4", iconColor)} />
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-2.5 mt-2">
          <span className="text-3xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            {value}
          </span>
          {badge}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#64748b] dark:text-[#a1a1aa] pt-3 mt-3 border-t border-[#f0f4fa] dark:border-[#333333]">
        <span>{subtitle}</span>
        {subBadge && (
          <span className="font-semibold text-[10px] text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-1.5 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
            {subBadge}
          </span>
        )}
      </div>
    </SectionCard>
  );
};

/**
 * 8. RESOLUTION OPTION
 * Selectable decision item with custom checkbox indicator, light blue background when selected.
 */
interface ResolutionOptionProps {
  title: string;
  description?: string;
  selected: boolean;
  onSelect: () => void;
  badge?: string;
  disabled?: boolean;
}

export const ResolutionOption: React.FC<ResolutionOptionProps> = ({
  title,
  description,
  selected,
  onSelect,
  badge,
  disabled = false,
}) => {
  return (
    <div
      onClick={() => {
        if (!disabled) onSelect();
      }}
      className={cn(
        "p-4 rounded-[8px] border transition-all cursor-pointer flex items-start gap-3.5",
        selected
          ? "bg-[#eef4ff] dark:bg-[#282828] border-[#2563eb] dark:border-[#3b82f6] shadow-xs"
          : "bg-white dark:bg-[#1e1e1e] border-[#dbe3ef] dark:border-[#333333] hover:bg-[#f8fafc] dark:hover:bg-[#262626]",
        disabled && "opacity-60 cursor-not-allowed"
      )}
    >
      {/* Custom styled checkbox indicator */}
      <div
        className={cn(
          "w-5 h-5 rounded-[4px] border flex items-center justify-center shrink-0 mt-0.5 transition-colors",
          selected
            ? "bg-[#f47b32] border-[#ea6b20] text-white"
            : "border-[#94a3b8] dark:border-[#444444] bg-white dark:bg-[#181818]"
        )}
      >
        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className={cn("text-xs font-bold leading-tight", selected ? "text-[#08215c] dark:text-[#93c5fd]" : "text-[#1e293b] dark:text-[#f5f5f5]")}>
            {title}
          </h3>
          {badge && (
            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-white/70 dark:bg-white/10 border border-[#cbd5e1] dark:border-[#383838] text-[#475569] dark:text-[#d4d4d8]">
              {badge}
            </span>
          )}
        </div>
        <p className="text-[11px] text-[#556987] dark:text-[#a1a1aa] leading-relaxed mt-1">
          {description}
        </p>
      </div>
    </div>
  );
};

/**
 * 9. EVIDENCE CARD
 * Thumbnail preview with filename and verification status.
 */
interface EvidenceCardProps {
  fileName: string;
  fileSize?: string;
  verified?: boolean;
  thumbnailUrl?: string;
  onView?: () => void;
}

export const EvidenceCard: React.FC<EvidenceCardProps> = ({
  fileName,
  fileSize,
  verified = true,
  thumbnailUrl,
  onView,
}) => {
  return (
    <div className="group border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] overflow-hidden bg-white dark:bg-[#1e1e1e] hover:border-[#08215c] dark:hover:border-[#555555] transition-colors">
      <div className="relative aspect-video w-full bg-[#f1f5f9] dark:bg-[#181818] flex items-center justify-center overflow-hidden">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={fileName}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="text-center p-3">
            <span className="text-xs font-semibold text-[#64748b] dark:text-[#a1a1aa] uppercase">
              {fileName.split('.').pop() || 'FILE'}
            </span>
          </div>
        )}
        {verified && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 text-[9px] font-bold uppercase bg-[#087a69] text-white px-1.5 py-0.5 rounded shadow-xs">
            <ShieldCheck className="w-3 h-3" />
            Verified
          </span>
        )}
      </div>
      <div className="p-2.5 flex items-center justify-between gap-2 border-t border-[#e2e8f0] dark:border-[#333333]">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#08215c] dark:text-[#f5f5f5] truncate">{fileName}</p>
          {fileSize && <p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">{fileSize}</p>}
        </div>
        {onView && (
          <button
            type="button"
            onClick={onView}
            className="text-[11px] font-semibold text-[#2563eb] dark:text-[#60a5fa] hover:underline shrink-0"
          >
            Inspect
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * 10. PRIMARY ACTION BAR
 * Institutional sticky bottom bar or action strip.
 */
interface PrimaryActionBarProps {
  primaryLabel: string;
  onPrimaryClick?: () => void;
  primaryType?: 'button' | 'submit';
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
  statusText?: string;
  className?: string;
}

export const PrimaryActionBar: React.FC<PrimaryActionBarProps> = ({
  primaryLabel,
  onPrimaryClick,
  primaryType = "submit",
  primaryDisabled = false,
  primaryLoading = false,
  secondaryLabel,
  onSecondaryClick,
  statusText,
  className,
}) => {
  return (
    <div
      className={cn(
        "p-4 rounded-[10px] bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 transition-colors",
        className
      )}
    >
      {statusText ? (
        <span className="text-xs text-[#556987] dark:text-[#a1a1aa] font-medium">{statusText}</span>
      ) : (
        <span className="text-xs text-[#556987] dark:text-[#a1a1aa] font-medium tracking-wide">OFFICIAL TRANSCRIPTION RECORD</span>
      )}

      <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
        {secondaryLabel && onSecondaryClick && (
          <button
            type="button"
            onClick={onSecondaryClick}
            className="px-4 py-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-xs font-bold text-[#08215c] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer w-full sm:w-auto uppercase tracking-wide"
          >
            {secondaryLabel}
          </button>
        )}
        <button
          type={primaryType}
          disabled={primaryDisabled || primaryLoading}
          onClick={onPrimaryClick}
          className="px-5 py-2.5 rounded-[6px] bg-[#08215c] dark:bg-[#333333] hover:bg-[#061845] dark:hover:bg-[#444444] disabled:bg-[#94a3b8] text-white text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto uppercase tracking-wider shadow-sm flex items-center justify-center gap-2"
        >
          {primaryLoading && <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" />}
          {primaryLabel}
        </button>
      </div>
    </div>
  );
};
