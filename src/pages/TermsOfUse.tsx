import React from 'react';
import { LegalDocument, LegalSection } from '../components/legal/LegalDocument';
import { SUPPORT_EMAIL } from '../components/common/LegalLinks';

const sections: LegalSection[] = [
  {
    heading: 'Acceptance of terms',
    paragraphs: [
      'By signing in to the Discipline Monitoring System you agree to these terms. If you do not agree, do not sign in or use the system.',
    ],
  },
  {
    heading: 'Eligibility and access',
    paragraphs: [
      'Access is limited to authorised members of RNS First Grade College (Autonomous) who sign in with their institutional Google account and have been assigned a role by an administrator.',
      'Your access is limited to what your role requires. Sharing your account, signing in on behalf of another person, or using another person\u2019s account is not permitted. Administrators may change or revoke roles and access at any time.',
    ],
  },
  {
    heading: 'Acceptable use',
    paragraphs: ['When using the system you must:'],
    bullets: [
      'Use it only for official disciplinary and student-affairs work.',
      'File reports that are accurate, truthful, and based on your own observation.',
      'Keep case records, student responses, evidence files, counselling records, and parent-meeting records confidential, and share them only through official processes.',
      'Access only the records your role entitles you to see.',
      'Not attempt to elevate your privileges, access other users\u2019 accounts, or disrupt the operation of the system.',
    ],
  },
  {
    heading: 'Monitoring and audit',
    paragraphs: [
      'Activity in the system — including sign-ins, case actions, and decisions — is recorded and may be audited for compliance purposes, as stated on the sign-in page.',
    ],
  },
  {
    heading: 'Institutional decisions',
    paragraphs: [
      'The system records and tracks the disciplinary process. All disciplinary findings, hearings, and actions are decided by the authorised authorities of the college. The system itself does not determine disciplinary outcomes.',
    ],
  },
  {
    heading: 'Availability',
    paragraphs: [
      'The system is provided to support institutional operations. It may be updated, changed, or briefly unavailable for maintenance, and features may evolve as the college\u2019s processes change.',
    ],
  },
  {
    heading: 'Misuse',
    paragraphs: [
      'Access may be suspended or revoked if these terms are violated, and serious matters may be referred to the college authorities under the code of conduct.',
    ],
  },
  {
    heading: 'Contact',
    paragraphs: [`Questions about these terms can be sent to ${SUPPORT_EMAIL}.`],
  },
  {
    heading: 'Changes to these terms',
    paragraphs: [
      'These terms may be updated from time to time. Continued use of the system after a change means you accept the updated terms.',
    ],
  },
];

export default function TermsOfUse() {
  return (
    <LegalDocument
      title="Terms of Use"
      updated="October 2026"
      intro="The rules that govern access to and use of the Discipline Monitoring System."
      sections={sections}
    />
  );
}
