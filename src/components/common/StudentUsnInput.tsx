import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { User } from '../../types';
import { searchStudents, StudentOption } from '../../lib/studentSearch';

interface StudentUsnInputProps {
  id?: string;
  value: string;
  /** Registered student accounts to search (from useUsers). */
  users: User[];
  placeholder?: string;
  required?: boolean;
  /** Show the clear (X) button — render only when a student is committed. */
  showClear?: boolean;
  onClear?: () => void;
  /** Fires on every keystroke with the raw field value. */
  onValueChange: (usn: string) => void;
  /** Fires when a student is picked from the dropdown or committed via Enter/Tab. */
  onSelect: (student: StudentOption) => void;
}

/**
 * Shared USN field with live search results: typing shows matching registered
 * students (USN digits, full USN, or name); picking one canonicalizes the USN
 * and hands the full student record to the caller for auto-fill. Used by every
 * form that takes a USN — keep behavior identical across screens.
 */
export const StudentUsnInput: React.FC<StudentUsnInputProps> = ({
  id,
  value,
  users,
  placeholder,
  required,
  showClear,
  onClear,
  onValueChange,
  onSelect,
}) => {
  const [predictions, setPredictions] = useState<StudentOption[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Recompute live results whenever the typed value or the directory changes
  useEffect(() => {
    if (!value.trim()) {
      setPredictions([]);
      setIsOpen(false);
      return;
    }
    const matches = searchStudents(value, users);
    setPredictions(matches);
    setHighlightedIndex(0);
    setIsOpen(matches.length > 0);
  }, [value, users]);

  // Close the dropdown on outside clicks
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectStudent = (student: StudentOption) => {
    onValueChange(student.usn);
    onSelect(student);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || predictions.length === 0) {
      // Commit the top match on Enter/Tab — but only when the field doesn't
      // already hold an exact registered USN, so Enter can still submit the form.
      if ((e.key === 'Enter' || e.key === 'Tab') && value.trim().length >= 2) {
        const top = searchStudents(value, users)[0];
        if (top && top.usn.toLowerCase() !== value.trim().toLowerCase()) {
          e.preventDefault();
          selectStudent(top);
        }
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < predictions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : predictions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (predictions[highlightedIndex]) selectStudent(predictions[highlightedIndex]);
    } else if (e.key === 'Tab') {
      if (predictions[highlightedIndex]) selectStudent(predictions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type="text"
          required={required}
          disabled={false}
          autoComplete="off"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onFocus={() => {
            if (value.trim().length > 0) {
              const matches = searchStudents(value, users);
              setPredictions(matches);
              setHighlightedIndex(0);
              setIsOpen(matches.length > 0);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full text-xs p-2.5 pr-8 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-mono tracking-tight"
        />

        {showClear && onClear ? (
          <button
            type="button"
            onClick={() => {
              onClear();
              inputRef.current?.focus();
            }}
            aria-label="Clear student selection"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        )}
      </div>

      {/* LIVE RESULTS DROPDOWN */}
      {isOpen && predictions.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#1f1f1f] border border-[#cbd5e1] dark:border-[#3d3d3d] rounded-[8px] shadow-xl overflow-hidden animate-in fade-in duration-150"
        >
          <div className="p-2 bg-[#f8fafc] dark:bg-[#252525] border-b border-[#e2e8f0] dark:border-[#333333] flex items-center justify-between text-[10px] font-bold text-[#475569] dark:text-[#a1a1aa] uppercase tracking-wider">
            <span>Found Students ({predictions.length})</span>
            <span className="text-[#2563eb] dark:text-[#60a5fa] font-normal normal-case">
              ↑↓ to choose • ↵ to select
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-[#f1f5f9] dark:divide-[#2d2d2d]">
            {predictions.map((student, idx) => {
              const isSelected = idx === highlightedIndex;
              return (
                <div
                  key={student.id + student.usn}
                  onClick={() => selectStudent(student)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`p-2.5 text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#eef4ff] dark:bg-[#2a2a2a] text-[#08215c] dark:text-white'
                      : 'hover:bg-[#f8fafc] dark:hover:bg-[#252525] text-[#334155] dark:text-[#d1d5db]'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-mono font-bold text-[#08215c] dark:text-[#93c5fd]">
                      {student.usn}
                    </span>
                    <p className="text-[11px] font-medium text-[#475569] dark:text-[#cbd5e1] truncate">
                      {student.fullName}
                    </p>
                    {student.email && (
                      <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate">
                        {student.email}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                    {student.section && (
                      <span className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
                        Section {student.section}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa] flex items-center gap-0.5">
                      <span>Select</span>
                      <span>↵</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
