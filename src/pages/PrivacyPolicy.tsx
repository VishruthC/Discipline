import React from 'react';
import { LegalDocument, LegalSection } from '../components/legal/LegalDocument';
import { SUPPORT_EMAIL } from '../components/common/LegalLinks';

const sections: LegalSection[] = [
  {
    heading: 'Scope',
    paragraphs: [
      'This policy applies to everyone who uses the Discipline Monitoring System — students, faculty, heads of department, the principal, counsellors, discipline committee members, and administrators. The system is operated by the Student Affairs office of RNS First Grade College (Autonomous) to record and manage disciplinary cases.',
    ],
  },
  {
    heading: 'Information we collect',
    paragraphs: ['The system collects only the information required to run the disciplinary process:'],
    bullets: [
      'Your Google account name and email address, when you sign in.',
      'Your assigned role and identifier (such as a USN or staff ID).',
      'Case records: incident date and time, location, violation category, severity, description, witnesses, and remarks.',
      'Your written response, if you are a student responding to a case.',
      'Evidence files you attach (images or PDFs, up to 25 MB per file).',
      'Counselling session summaries and parent-meeting records, where these are maintained as part of a case.',
      'Institutional configuration entered by administrators (institution name, contact email, and workflow preferences).',
    ],
  },
  {
    heading: 'How your information is used',
    paragraphs: [
      'Information is used solely to administer the disciplinary workflow — recording incidents, collecting student responses, supporting committee review, tracking disciplinary actions, and resolving cases. It is also used to notify responsible staff of case status changes and to maintain a complete, auditable case history.',
      'Information in this system is never sold and never used for advertising.',
    ],
  },
  {
    heading: 'Who can see your information',
    paragraphs: ['Visibility is restricted by role, and enforced in the system itself:'],
    bullets: [
      'Students can see only cases filed against them, including the decision recorded on those cases.',
      'Faculty can see the incident reports they have filed.',
      'Heads of department, the discipline committee, and administrators see cases at the stages they are responsible for.',
      'Counselling and parent-meeting records are visible to authorised staff roles only.',
      'Institutional notifications are not shown to students.',
      'Parents and guardians are contacted through official college channels, not through this system.',
    ],
  },
  {
    heading: 'Where information is stored',
    paragraphs: [
      'Sign-in and records are handled by Google Firebase. Evidence files are stored in a managed cloud file-storage service. Sign-in itself is performed by your Google account; the system never sees or stores your Google password.',
    ],
  },
  {
    heading: 'Information on your device',
    paragraphs: [
      'The system stores a small amount of data in your browser (theme preference, which notifications you have read, and an offline cache of recent records). This stays on your device and is removed when you clear your browser data for this site.',
    ],
  },
  {
    heading: 'Retention and access requests',
    paragraphs: [
      'Case records are retained for as long as the institution requires them for audit and compliance purposes. To request access to, correction of, or removal of your information, contact the system administrator or IT Support.',
    ],
  },
  {
    heading: 'Contact',
    paragraphs: [`Questions about this policy can be sent to ${SUPPORT_EMAIL}.`],
  },
  {
    heading: 'Changes to this policy',
    paragraphs: [
      'Updates to this policy are published on this page with a revised date. Continued use of the system after a change means you accept the updated policy.',
    ],
  },
];

export default function PrivacyPolicy() {
  return (
    <LegalDocument
      title="Privacy Policy"
      updated="October 2026"
      intro="This policy explains what information the Discipline Monitoring System collects, how it is used, and who can see it."
      sections={sections}
    />
  );
}
