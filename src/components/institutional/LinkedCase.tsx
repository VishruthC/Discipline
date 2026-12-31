import React from 'react';
import { Link } from 'react-router-dom';
import { Case } from '../../types';

/**
 * A reference from a parent-meeting or counselling record back to the case it
 * arose from. It links only when the signed-in role actually has a case page;
 * otherwise it shows the same reference as plain text rather than a dead link.
 */
export const LinkedCase: React.FC<{
  caseId?: string;
  caseRecord?: Case | null;
  /** Case page for this role, or omitted when the role has no case page. */
  to?: string;
}> = ({ caseId, caseRecord, to }) => {
  if (!caseId) {
    return <span className="text-[#94a3b8] dark:text-[#777777]">Not linked</span>;
  }

  const reference = `#${caseId}`;

  return (
    <span className="inline-flex flex-col gap-0.5 min-w-0">
      {to ? (
        <Link
          to={to}
          title={`Open case ${caseId}`}
          className="font-semibold text-[#0b2568] dark:text-[#93c5fd] hover:underline"
        >
          {reference}
        </Link>
      ) : (
        <span className="font-semibold text-[#08215c] dark:text-[#f5f5f5]">{reference}</span>
      )}
      {caseRecord?.categoryName && (
        <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate max-w-[150px]">
          {caseRecord.categoryName}
        </span>
      )}
    </span>
  );
};
