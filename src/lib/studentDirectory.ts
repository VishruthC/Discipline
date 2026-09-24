export interface StudentDirectoryRecord {
  id: string;
  usn: string;
  fullName: string;
  department: 'BCA' | 'BBA' | 'BCom';
  semester: string;
  email: string;
  section?: string;
  academicYear?: string;
  status?: 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED';
}

export const MASTER_STUDENT_DIRECTORY: StudentDirectoryRecord[] = [
  {
    id: 'stu-101',
    usn: '2023-BCA-084',
    fullName: 'Julian Vance Montgomery',
    department: 'BCA',
    semester: '6th Semester',
    email: 'julian.montgomery@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-102',
    usn: '2022-BBA-119',
    fullName: 'Evelyn Clarisse Thorne',
    department: 'BBA',
    semester: '4th Semester',
    email: 'evelyn.thorne@university.edu',
    section: 'B',
    academicYear: '2022-2026',
    status: 'ACTIVE'
  },
  {
    id: 'stu-103',
    usn: '2020-BCM-045',
    fullName: 'Marcus Donovan Price',
    department: 'BCom',
    semester: '6th Semester',
    email: 'marcus.price@university.edu',
    section: 'A',
    academicYear: '2020-2024',
    status: 'ACTIVE'
  },
  {
    id: 'stu-104',
    usn: '2023-BCA-162',
    fullName: 'Ananya Beatrice Sharma',
    department: 'BCA',
    semester: '2nd Semester',
    email: 'ananya.sharma@university.edu',
    section: 'C',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-105',
    usn: '2021-BCM-019',
    fullName: 'Zachary Cole Sterling',
    department: 'BCom',
    semester: '6th Semester',
    email: 'zachary.sterling@university.edu',
    section: 'A',
    academicYear: '2021-2025',
    status: 'ACTIVE'
  },
  {
    id: 'stu-106',
    usn: '2024-BCA-003',
    fullName: 'Devika Rajesh Nambiar',
    department: 'BCA',
    semester: '2nd Semester',
    email: 'devika.nambiar@university.edu',
    section: 'A',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  },
  {
    id: 'stu-107',
    usn: '2024-BBA-052',
    fullName: 'Rohan Keith Fernandes',
    department: 'BBA',
    semester: '2nd Semester',
    email: 'rohan.fernandes@university.edu',
    section: 'B',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  },
  {
    id: 'stu-108',
    usn: '2023-BCM-018',
    fullName: 'Aditya Vikramaditya Rao',
    department: 'BCom',
    semester: '4th Semester',
    email: 'aditya.rao@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-109',
    usn: '2022-BBA-007',
    fullName: 'Priyanka Sneha Kulkarni',
    department: 'BBA',
    semester: '6th Semester',
    email: 'priyanka.kulkarni@university.edu',
    section: 'A',
    academicYear: '2022-2026',
    status: 'ACTIVE'
  },
  {
    id: 'stu-110',
    usn: '2023-BCM-041',
    fullName: 'Mohammed Farhan Al-Hassan',
    department: 'BCom',
    semester: '4th Semester',
    email: 'farhan.alhassan@university.edu',
    section: 'B',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-111',
    usn: '2024-BCA-099',
    fullName: 'Kavya Sree Subramaniam',
    department: 'BCA',
    semester: '2nd Semester',
    email: 'kavya.subramaniam@university.edu',
    section: 'B',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  },
  {
    id: 'stu-112',
    usn: '2023-BBA-077',
    fullName: 'Tarun Joshua Varghese',
    department: 'BBA',
    semester: '4th Semester',
    email: 'tarun.varghese@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-113',
    usn: '2022-BCA-105',
    fullName: 'Sneha Lakshmi Narayanan',
    department: 'BCA',
    semester: '6th Semester',
    email: 'sneha.narayanan@university.edu',
    section: 'B',
    academicYear: '2022-2026',
    status: 'ACTIVE'
  },
  {
    id: 'stu-114',
    usn: '2021-BCM-062',
    fullName: 'Girish Chandran Nair',
    department: 'BCom',
    semester: '6th Semester',
    email: 'girish.nair@university.edu',
    section: 'B',
    academicYear: '2021-2025',
    status: 'ACTIVE'
  },
  {
    id: 'stu-115',
    usn: '2023-BBA-025',
    fullName: 'Ritika Maria D\'Souza',
    department: 'BBA',
    semester: '4th Semester',
    email: 'ritika.dsouza@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-116',
    usn: '2024-BCA-120',
    fullName: 'Arya Siddharth Menon',
    department: 'BCA',
    semester: '2nd Semester',
    email: 'arya.menon@university.edu',
    section: 'C',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  },
  {
    id: 'stu-117',
    usn: '2023-BBA-088',
    fullName: 'Dhruv Parthasarathy',
    department: 'BBA',
    semester: '4th Semester',
    email: 'dhruv.partha@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-118',
    usn: '2022-BCM-031',
    fullName: 'Abhishek Kumar Pandey',
    department: 'BCom',
    semester: '6th Semester',
    email: 'abhishek.pandey@university.edu',
    section: 'B',
    academicYear: '2022-2026',
    status: 'ACTIVE'
  },
  {
    id: 'stu-119',
    usn: '2023-BCM-015',
    fullName: 'Sanya Meera Chawla',
    department: 'BCom',
    semester: '4th Semester',
    email: 'sanya.chawla@university.edu',
    section: 'A',
    academicYear: '2023-2027',
    status: 'ACTIVE'
  },
  {
    id: 'stu-120',
    usn: '2024-BBA-002',
    fullName: 'Tanya Susan Matthew',
    department: 'BBA',
    semester: '2nd Semester',
    email: 'tanya.matthew@university.edu',
    section: 'A',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  },
  {
    id: 'stu-123',
    usn: 'U03ZX24S0003',
    fullName: 'Test Student',
    department: 'BCA',
    semester: '4th Semester',
    email: 'student@university.edu',
    section: 'A',
    academicYear: '2024-2028',
    status: 'ACTIVE'
  }
];

/**
 * Searches the student directory using admission number digits or student name.
 * Specifically handles queries where users type only the last 3 digits (e.g. "084", "119", "045", "003", "162")
 * as well as full USN prefixes or student names.
 */
export function searchStudentDirectory(
  query: string,
  extraUsers?: Array<{ identifier?: string; fullName?: string; email?: string; id?: string }>
): StudentDirectoryRecord[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  // Combine master directory with any extra dynamically provisioned users
  const pool: StudentDirectoryRecord[] = [...MASTER_STUDENT_DIRECTORY];

  if (extraUsers && extraUsers.length > 0) {
    extraUsers.forEach((u) => {
      if (u.identifier && !pool.some((p) => p.usn.toLowerCase() === u.identifier!.toLowerCase())) {
        // Infer department from identifier if possible
        const upperId = u.identifier.toUpperCase();
        let dept: 'BCA' | 'BBA' | 'BCom' = 'BCA';
        if (upperId.includes('BBA') || upperId.includes('BA')) dept = 'BBA';
        else if (upperId.includes('COM') || upperId.includes('BCM') || upperId.includes('COMMERCE')) dept = 'BCom';
        else if (upperId.includes('BCA') || upperId.includes('CS') || upperId.includes('COMP')) dept = 'BCA';

        pool.push({
          id: u.id || `stu-${u.identifier}`,
          usn: u.identifier,
          fullName: u.fullName || 'Registered Student',
          department: dept,
          semester: '4th Semester',
          email: u.email || `${u.identifier.toLowerCase()}@university.edu`,
          status: 'ACTIVE'
        });
      }
    });
  }

  // Extract digits for numeric matching
  const numericOnly = trimmed.replace(/\D/g, '');

  return pool
    .filter((student) => {
      const usnLower = student.usn.toLowerCase();
      const usnDigits = student.usn.replace(/\D/g, '');
      const nameLower = student.fullName.toLowerCase();

      // 1. Check if user typed last 3 digits (e.g., "084", "119", "045")
      if (numericOnly.length >= 2) {
        // Does USN end with these digits?
        if (usnDigits.endsWith(numericOnly)) return true;
        // Does USN contain these digits?
        if (usnDigits.includes(numericOnly)) return true;
      }

      // 2. Exact or substring match on USN
      if (usnLower.includes(trimmed)) return true;

      // 3. Match on full name
      if (nameLower.includes(trimmed)) return true;

      return false;
    })
    .sort((a, b) => {
      const aUsnDigits = a.usn.replace(/\D/g, '');
      const bUsnDigits = b.usn.replace(/\D/g, '');

      // Prioritize exact suffix match if query has digits
      if (numericOnly.length >= 2) {
        const aEndsWith = aUsnDigits.endsWith(numericOnly);
        const bEndsWith = bUsnDigits.endsWith(numericOnly);
        if (aEndsWith && !bEndsWith) return -1;
        if (!aEndsWith && bEndsWith) return 1;
      }

      // Prioritize USN match over Name match
      const aUsnMatch = a.usn.toLowerCase().includes(trimmed);
      const bUsnMatch = b.usn.toLowerCase().includes(trimmed);
      if (aUsnMatch && !bUsnMatch) return -1;
      if (!aUsnMatch && bUsnMatch) return 1;

      return a.usn.localeCompare(b.usn);
    })
    .slice(0, 6); // Top 6 predictions for clean UI
}

export function findStudentByUSN(
  usn: string,
  extraUsers?: Array<{ identifier?: string; fullName?: string; email?: string; id?: string }>
): StudentDirectoryRecord | null {
  const clean = usn.trim().toLowerCase();
  if (!clean) return null;

  const matches = searchStudentDirectory(clean, extraUsers);
  // Check exact USN match
  const exact = matches.find((m) => m.usn.toLowerCase() === clean);
  if (exact) return exact;

  // If numeric only 3 digits, return the top matching suffix
  const digits = clean.replace(/\D/g, '');
  if (digits.length >= 3) {
    const suffixMatch = matches.find((m) => m.usn.replace(/\D/g, '').endsWith(digits));
    if (suffixMatch) return suffixMatch;
  }

  return matches[0] || null;
}
