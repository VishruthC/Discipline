import { collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { PERMISSION_DENIED_CODE } from './errorMessages';
import {
  Case,
  User,
  UserRole,
  CounsellingRecord,
  CounsellingStatus,
  ParentMeeting,
  ViolationCategory,
  DisciplinaryActionType,
  ClassAssignment,
  ClassTeacherObservation,
} from '../types';

// v2 keys: the original keys previously held seeded demo records; they are
// purged once below so fabricated data can never resurface from cache.
const STORAGE_KEY = 'disciplinary_system_cases_v2';
const USERS_STORAGE_KEY = 'disciplinary_system_users_v2';

// One-time cleanup of legacy caches that may contain seeded mock data
try {
  ['disciplinary_system_cases', 'disciplinary_db_initialized', 'disciplinary_system_users', 'disciplinary_users_db_initialized']
    .forEach((k) => localStorage.removeItem(k));
} catch {
  // localStorage unavailable (private mode) â€” nothing to purge
}

function normalizeRole(role: any): UserRole {
  if (!role) return 'STUDENT';
  const r = String(role).toUpperCase().replace(/[\s-]+/g, '_');
  if (r === 'ADMIN' || r === 'ADMINISTRATOR') return 'ADMIN';
  if (r === 'COMMITTEE') return 'COMMITTEE';
  if (r === 'FACULTY') return 'FACULTY';
  if (r === 'CLASS_TEACHER' || r === 'CLASSTEACHER') return 'CLASS_TEACHER';
  if (r === 'HOD' || r === 'HEAD_OF_DEPARTMENT') return 'HOD';
  if (r === 'PRINCIPAL') return 'PRINCIPAL';
  if (r === 'COUNSELLOR' || r === 'COUNSELOR') return 'COUNSELLOR';
  return 'STUDENT';
}

// Firestore document IDs cannot contain '/', so derive a safe deterministic key.
// The original case id is preserved inside the document's `id` field.
function firestoreDocId(caseId: string): string {
  return String(caseId).replace(/\//g, '-');
}

// Firestore rejects `undefined` field values. Records are assembled from
// optional form fields, so undefined keys are removed before a write instead
// of letting the whole write fail and silently fall back to a local copy.
function stripUndefined<T extends object>(value: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) clean[key] = entry;
  }
  return clean as T;
}

// â”€â”€ GENERIC COLLECTION STORE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Firestore + local dual persistence for standalone workflow records
// (counselling records, parent meetings). Mirrors the case store pattern.
function createCollectionStore<T extends { id: string }>(config: {
  collectionName: string;
  storageKey: string;
  initKey: string;
  fromFirestore: (data: any, docId: string) => T;
}) {
  return {
    async getAll(): Promise<T[]> {
      let remote: T[] = [];
      try {
        const snapshot = await getDocs(collection(db, config.collectionName));
        if (!snapshot.empty) {
          remote = snapshot.docs.map(d => config.fromFirestore(d.data(), d.id));
        }
      } catch (e) {
        console.warn(`${config.collectionName} Firestore read failed, reading local database:`, e);
      }

      let local: T[] = [];
      try {
        const localStored = localStorage.getItem(config.storageKey);
        if (localStored !== null) {
          local = JSON.parse(localStored);
        }
      } catch (e) {
        console.warn(`${config.collectionName} local read failed:`, e);
      }

      // Merge; remote wins on id conflict (same convention as cases)
      const all = [...local];
      for (const r of remote) {
        const idx = all.findIndex(x => x.id === r.id);
        if (idx >= 0) all[idx] = r; else all.push(r);
      }
      return all;
    },

    async create(record: T): Promise<T> {
      try {
        await setDoc(doc(db, config.collectionName, record.id), stripUndefined(record) as any);
      } catch (err) {
        console.warn(`${config.collectionName} Firestore write omitted, saving locally:`, err);
      }

      let local: T[] = [];
      try {
        const localStored = localStorage.getItem(config.storageKey);
        if (localStored) local = JSON.parse(localStored);
      } catch (e) {}

      local = [record, ...local.filter(x => x.id !== record.id)];
      localStorage.setItem(config.storageKey, JSON.stringify(local));
      localStorage.setItem(config.initKey, 'true');
      return record;
    },

    async update(id: string, updates: Partial<T>): Promise<T | null> {
      const payload = stripUndefined({ ...updates, updatedAt: new Date().toISOString() });
      try {
        await updateDoc(doc(db, config.collectionName, id), payload as any);
      } catch (err) {
        console.warn(`${config.collectionName} Firestore update omitted, saving locally:`, err);
      }

      let local: T[] = [];
      try {
        const localStored = localStorage.getItem(config.storageKey);
        if (localStored) local = JSON.parse(localStored);
      } catch (e) {}

      const idx = local.findIndex(x => x.id === id);
      if (idx >= 0) {
        local[idx] = { ...local[idx], ...payload };
        localStorage.setItem(config.storageKey, JSON.stringify(local));
        return local[idx];
      }
      return null;
    },

    async delete(id: string): Promise<boolean> {
      try {
        await deleteDoc(doc(db, config.collectionName, id));
      } catch (err) {
        console.warn(`${config.collectionName} Firestore delete omitted:`, err);
      }

      let local: T[] = [];
      try {
        const localStored = localStorage.getItem(config.storageKey);
        if (localStored) local = JSON.parse(localStored);
      } catch (e) {}

      localStorage.setItem(config.storageKey, JSON.stringify(local.filter(x => x.id !== id)));
      return true;
    }
  };
}

// â”€â”€ COUNSELLING RECORDS (Requirement 8) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function mapCounsellingDoc(docId: string, data: any): CounsellingRecord {
  return {
    id: data.id || docId,
    studentUsn: data.student_usn || data.studentUsn || '',
    studentName: data.student_name || data.studentName || '',
    counsellor: data.counsellor || '',
    counsellingDate: data.counselling_date || data.counsellingDate || '',
    reason: data.reason || '',
    discussionSummary: data.discussion_summary || data.discussionSummary,
    advice: data.advice,
    followUpDate: data.follow_up_date || data.followUpDate,
    status: (data.status || 'ONGOING') as CounsellingStatus,
    caseId: data.case_id || data.caseId,
    createdBy: data.created_by || data.createdBy,
    createdAt: data.created_at || data.createdAt || new Date().toISOString(),
    updatedAt: data.updated_at || data.updatedAt || new Date().toISOString(),
  };
}

const counsellingStore = createCollectionStore<CounsellingRecord>({
  collectionName: 'counselling_records',
  storageKey: 'disciplinary_system_counselling',
  initKey: 'disciplinary_counselling_initialized',
  fromFirestore: mapCounsellingDoc,
});

// â”€â”€ PARENT MEETINGS (Requirement 7) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function mapParentMeetingDoc(docId: string, data: any): ParentMeeting {
  return {
    id: data.id || docId,
    studentUsn: data.student_usn || data.studentUsn || '',
    studentName: data.student_name || data.studentName || '',
    parentName: data.parent_name || data.parentName || '',
    issue: data.issue || '',
    dateContacted: data.date_contacted || data.dateContacted,
    meetingDate: data.meeting_date || data.meetingDate,
    parentAttended: data.parent_attended ?? data.parentAttended,
    discussion: data.discussion,
    caseId: data.case_id || data.caseId,
    actionTaken: data.action_taken || data.actionTaken,
    followUpDate: data.follow_up_date || data.followUpDate,
    remarks: data.remarks,
    createdBy: data.created_by || data.createdBy,
    createdAt: data.created_at || data.createdAt || new Date().toISOString(),
    updatedAt: data.updated_at || data.updatedAt || new Date().toISOString(),
  };
}

const parentMeetingStore = createCollectionStore<ParentMeeting>({
  collectionName: 'parent_meetings',
  storageKey: 'disciplinary_system_parent_meetings',
  initKey: 'disciplinary_parent_meetings_initialized',
  fromFirestore: mapParentMeetingDoc,
});

// Shared case field mapping (Firestore doc â†’ Case). Kept at module scope so
// every case read path maps documents identically.
function mapCaseDoc(caseDoc: any): Case {
  const d = caseDoc.data();
  return {
    id: d.id || caseDoc.id,
    studentId: d.student_id || d.studentId,
    studentName: d.studentName,
    usn: d.usn,
    department: d.department,
    semester: d.semester,
    reportedBy: d.reported_by || d.reportedBy,
    reporterName: d.reporterName,
    categoryId: d.category_id || d.categoryId,
    categoryName: d.categoryName,
    violationClass: d.violationClass,
    violationTone: d.violationTone,
    severity: d.severity,
    status: d.status,
    incidentDate: d.incident_date || d.incidentDate,
    incidentTime: d.incident_time || d.incidentTime,
    location: d.location,
    description: d.description,
    witness: d.witness,
    remarks: d.remarks,
    repeatViolator: d.repeatViolator,
    guardianNotified: d.guardianNotified,
    guardianStatus: d.guardianStatus,
    createdAt: d.created_at || d.createdAt,
    updatedAt: d.updated_at || d.updatedAt,
    resolvedAt: d.resolved_at || d.resolvedAt,
    evidence: d.evidence || [],
    studentResponse: d.studentResponse,
    disciplinaryAction: d.disciplinaryAction,
    classTeacherId: d.classTeacherId,
    followUpNotes: d.followUpNotes || [],
  };
}

function readLocalCases(): Case[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) return JSON.parse(stored);
  } catch (e) {
    console.warn('Failed to parse local storage cases', e);
  }
  return [];
}

function writeLocalCases(cases: Case[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
}

// Shared user field mapping (Firestore doc â†’ User)
function mapUserDoc(docId: string, data: any): User {
  const rawStatus = data.status ? String(data.status).toUpperCase() : undefined;
  const validStatus: User['status'] | undefined =
    rawStatus === 'ACTIVE' || rawStatus === 'ON_LEAVE' || rawStatus === 'GRADUATED'
      ? (rawStatus as User['status'])
      : undefined;

  return {
    id: docId,
    role: normalizeRole(data.role),
    email: data.email || '',
    fullName: data.full_name || data.fullName || 'Unknown User',
    identifier: data.identifier,
    section: data.section,
    departmentId: data.department_id || data.departmentId || data.department,
    classKey: data.class_key || data.classKey,
classTeacher: data.class_teacher || data.classTeacher,
    contact: data.contact,
    parentName: data.parent_name || data.parentName,
    parentContact: data.parent_contact || data.parentContact,
    status: validStatus
  };
}

export const api = {
  // USER METHODS
  async getUser(id: string): Promise<User | null> {
    try {
      const userDoc = await getDoc(doc(db, 'users', id));
      if (userDoc.exists()) {
        return mapUserDoc(userDoc.id, userDoc.data());
      }
    } catch (e) {
      console.warn("Error fetching user from Firestore:", e);
    }

    // Local storage lookup
    try {
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);
      if (localStored) {
        const localUsers: User[] = JSON.parse(localStored);
        const found = localUsers.find(u => u.id === id || u.identifier === id || u.email === id);
        if (found) return found;
      }
    } catch (e) {}

    return null;
  },
  
  async getAllUsers(): Promise<User[]> {
    let firestoreUsers: User[] = [];
    try {
      const snapshot = await getDocs(collection(db, 'users'));
      if (!snapshot.empty) {
        firestoreUsers = snapshot.docs.map(d => mapUserDoc(d.id, d.data()));
      }
    } catch (e) {
      console.warn("Firestore user query omitted or failed, reading local database:", e);
    }

    let localUsers: User[] = [];
    try {
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);

      if (localStored !== null) {
        localUsers = JSON.parse(localStored);
      }
    } catch (e) {
      console.warn("Local storage users read failed:", e);
    }

    // Merge and deduplicate by id or email
    const allUsers = [...localUsers];
    for (const fu of firestoreUsers) {
      const existingIdx = allUsers.findIndex(u => u.id === fu.id || (u.email && u.email.toLowerCase() === fu.email.toLowerCase()));
      if (existingIdx >= 0) {
        allUsers[existingIdx] = fu;
      } else {
        allUsers.push(fu);
      }
    }

    return allUsers;
  },

  async createUser(userData: {
    email: string;
    fullName: string;
    role: string;
    identifier?: string;
    section?: string;
    classTeacher?: string;
    contact?: string;
    parentName?: string;
    parentContact?: string;
    status?: string;
  }): Promise<User> {
    const roleNormalized = normalizeRole(userData.role);
    const identifierTrimmed = userData.identifier?.trim();
    const docId = identifierTrimmed || userData.email.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || `usr-${Date.now()}`;

    const newUser: User = {
      id: docId,
      email: userData.email.trim(),
      fullName: userData.fullName.trim(),
      role: roleNormalized,
      identifier: identifierTrimmed || undefined,
      section: userData.section?.trim() || undefined,
      classTeacher: userData.classTeacher?.trim() || undefined,
      contact: userData.contact?.trim() || undefined,
      parentName: userData.parentName?.trim() || undefined,
      parentContact: userData.parentContact?.trim() || undefined,
      status: (userData.status as User['status']) || 'ACTIVE'
    };

    // 1. Best-effort Firestore write
    try {
      await setDoc(doc(db, 'users', docId), {
        email: newUser.email,
        full_name: newUser.fullName,
        identifier: newUser.identifier || null,
        role: newUser.role.toLowerCase(),
        section: newUser.section || null,
        class_teacher: newUser.classTeacher || null,
        contact: newUser.contact || null,
        parent_name: newUser.parentName || null,
        parent_contact: newUser.parentContact || null,
        status: (newUser.status || 'ACTIVE').toLowerCase(),
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn("Firestore write skipped, user recorded in local database:", err);
    }

    // 2. Local storage persistence
    try {
      let localUsers: User[] = [];
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);
      if (localStored) {
        localUsers = JSON.parse(localStored);
      }

      // Add or update
      const existingIdx = localUsers.findIndex(u => u.id === newUser.id || u.email.toLowerCase() === newUser.email.toLowerCase());
      if (existingIdx >= 0) {
        localUsers[existingIdx] = newUser;
      } else {
        localUsers.push(newUser);
      }
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(localUsers));
    } catch (e) {
      console.error("Failed to save user to local storage:", e);
    }

    return newUser;
  },

  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    const roleNormalized = updates.role ? normalizeRole(updates.role) : undefined;
    
    // 1. Best effort Firestore update
    try {
      const payload: any = {};
      if (updates.email) payload.email = updates.email.trim();
      if (updates.fullName) payload.full_name = updates.fullName.trim();
      if (updates.identifier !== undefined) payload.identifier = updates.identifier?.trim() || null;
      if (roleNormalized) payload.role = roleNormalized.toLowerCase();
      if (updates.section !== undefined) payload.section = updates.section?.trim() || null;
      if (updates.classTeacher !== undefined) payload.class_teacher = updates.classTeacher?.trim() || null;
      if (updates.contact !== undefined) payload.contact = updates.contact?.trim() || null;
      if (updates.parentName !== undefined) payload.parent_name = updates.parentName?.trim() || null;
      if (updates.parentContact !== undefined) payload.parent_contact = updates.parentContact?.trim() || null;
      if (updates.status !== undefined) payload.status = (updates.status || '').toLowerCase();

      await updateDoc(doc(db, 'users', id), payload);
    } catch (err) {
      console.warn("Firestore update skipped, applying local database update:", err);
    }

    // 2. Local storage update
    try {
      let localUsers: User[] = [];
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);
      if (localStored) {
        localUsers = JSON.parse(localStored);
      }

      const index = localUsers.findIndex(u => u.id === id);
      if (index >= 0) {
        localUsers[index] = {
          ...localUsers[index],
          ...updates,
          role: roleNormalized || localUsers[index].role
        };
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(localUsers));
        return localUsers[index];
      }
    } catch (e) {
      console.error("Error updating local user:", e);
    }

    return null;
  },

  async deleteUser(id: string): Promise<boolean> {
    // 1. Firestore delete
    try {
      await deleteDoc(doc(db, 'users', id));
    } catch (err) {
      console.warn("Firestore user delete skipped, deleting from local database:", err);
    }

    // 2. Local storage delete
    try {
      let localUsers: User[] = [];
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);
      if (localStored) {
        localUsers = JSON.parse(localStored);
      }
      localUsers = localUsers.filter(u => u.id !== id);
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(localUsers));
      return true;
    } catch (e) {
      console.error("Error deleting local user:", e);
      return false;
    }
  },

  // CASE METHODS (Fully Persistent)
  async getCases(): Promise<Case[]> {
    try {
      const snapshot = await getDocs(collection(db, 'cases'));
      const firestoreCases: Case[] = [];
      if (!snapshot.empty) {
        for (const caseDoc of snapshot.docs) {
          firestoreCases.push(mapCaseDoc(caseDoc));
        }
      }

      // Local offline cache (real records saved here when Firestore was unreachable)
      const localCases = readLocalCases();

      // Combine firestore cases & local cases with deduplication.
      // When the same case exists in both, keep whichever copy was updated
      // more recently so a locally-saved decision is not clobbered by a
      // stale remote copy (and vice versa).
      const allCases = [...localCases];
      for (const fc of firestoreCases) {
        const existingIdx = allCases.findIndex(c => c.id === fc.id);
        if (existingIdx >= 0) {
          const localTs = new Date(allCases[existingIdx].updatedAt || allCases[existingIdx].createdAt || 0).getTime();
          const fsTs = new Date(fc.updatedAt || fc.createdAt || 0).getTime();
          if (fsTs >= localTs) {
            allCases[existingIdx] = fc;
          }
        } else {
          allCases.push(fc);
        }
      }

      return allCases;
    } catch (error) {
      console.warn("Error fetching cases from remote, reading local database:", error);
      return readLocalCases();
    }
  },

  /**
   * Faculty-scoped read: the reports filed by one faculty member.
   *
   * The query is CONSTRAINED to the reporter on purpose. Firestore rules that
   * scope a document by a field can never satisfy an unfiltered collection
   * read â€” "get everything" is rejected because the engine cannot prove that
   * every document names the caller. Querying the reporter directly is both
   * permitted and the narrowest possible request.
   *
   * `reporterKeys` is the member's uid and staff identifier; both are accepted
   * by the rules. The snake_case variants cover records written before the
   * application switched to camelCase keys.
   *
   * Unlike getCases(), a read failure is NOT converted into an empty list â€” it
   * rejects, so the page can tell "no reports" apart from "could not load".
   */
  async getFacultyCases(reporterKeys: string[]): Promise<Case[]> {
    const keys = Array.from(new Set(reporterKeys.filter(Boolean)));
    if (keys.length === 0) return [];

    const queries = keys.flatMap((key) => [
      query(collection(db, 'cases'), where('reportedBy', '==', key)),
      query(collection(db, 'cases'), where('reported_by', '==', key)),
    ]);

    // Every query is attempted. A deployed ruleset may authorise only one of
    // the two field spellings; a denial on one of them must not hide the
    // results of the other. Only a failure of every query is a failure.
    const settled = await Promise.all(
      queries.map(async (q) => {
        try {
          const snapshot = await getDocs(q);
          return { ok: true as const, cases: snapshot.docs.map(mapCaseDoc) };
        } catch (err: any) {
          return { ok: false as const, code: String(err?.code || ''), message: String(err?.message || err) };
        }
      })
    );

    const successful = settled.filter((r) => r.ok);
    if (successful.length === 0) {
      const denied = settled.filter((r) => !r.ok && r.code.includes('permission-denied'));
      const first = settled[0];
      throw Object.assign(new Error(first.message || 'The case register could not be read.'), {
        code: denied.length === settled.length ? PERMISSION_DENIED_CODE : first.code,
      });
    }

    const merged: Case[] = [];
    for (const result of successful) {
      for (const c of result.cases) {
        const idx = merged.findIndex((existing) => existing.id === c.id);
        if (idx >= 0) {
          // Same incident from two spellings â€” keep the most recently updated.
          const localTs = new Date(merged[idx].updatedAt || merged[idx].createdAt || 0).getTime();
          const fsTs = new Date(c.updatedAt || c.createdAt || 0).getTime();
          if (fsTs >= localTs) merged[idx] = c;
        } else {
          merged.push(c);
        }
      }
    }

    // Offline cache entries written by this device, same reporter only.
    for (const local of readLocalCases()) {
      if (!keys.includes(local.reportedBy)) continue;
      const idx = merged.findIndex((c) => c.id === local.id);
      if (idx < 0) merged.push(local);
    }

    return merged;
  },

  /**
   * Best-effort create for screens that do not need write confirmation. It
   * never reports a failure: a rejected write still produces a browser-local
   * record. Faculty report filing deliberately uses createCaseConfirmed()
   * instead so a report is only ever announced as filed once Firestore has it.
   */
  async createCase(caseData: Case): Promise<Case> {
    try {
      try {
        // Deterministic doc ID (sanitized case id) so future updates can
        // address the document directly.
        await setDoc(doc(db, 'cases', firestoreDocId(caseData.id)), stripUndefined(caseData));
      } catch (err) {
        console.warn('Firestore write omitted or offline, saving in local database:', err);
      }

      const localCases = [caseData, ...readLocalCases().filter(c => c.id !== caseData.id)];
      writeLocalCases(localCases);
      return caseData;
    } catch (e) {
      console.error('Error creating case:', e);
      throw e;
    }
  },

  /**
   * Faculty report submission: persists to Firestore and only reports success
   * once the database has confirmed the write. Unlike createCase(), a failed or
   * rejected write is surfaced to the caller instead of quietly becoming a
   * browser-local record, so a report is never announced as filed when it is
   * not. The local cache copy is kept as an offline copy of a confirmed write.
   */
  async createCaseConfirmed(caseData: Case): Promise<Case> {
    await setDoc(doc(db, 'cases', firestoreDocId(caseData.id)), stripUndefined(caseData));

    const localCases = [caseData, ...readLocalCases().filter(c => c.id !== caseData.id)];
    try {
      writeLocalCases(localCases);
    } catch (e) {
      // A full or unavailable cache must not invalidate a confirmed write.
      console.warn('Local copy of the filed report could not be cached:', e);
    }
    return caseData;
  },

  async updateCase(id: string, updates: Partial<Case>): Promise<Case | null> {
    try {
      const payload = { ...updates, updatedAt: new Date().toISOString() };

      // 1. Best-effort Firestore update:
      //    a) direct doc ref using the sanitized deterministic id
      //    b) fall back to querying by the `id` field for legacy documents
      //       created via addDoc (auto-generated doc ids)
      try {
        await updateDoc(doc(db, 'cases', firestoreDocId(id)), payload as any);
      } catch (err) {
        try {
          const q = query(collection(db, 'cases'), where('id', '==', id));
          const snapshot = await getDocs(q);
          if (!snapshot.empty) {
            await updateDoc(doc(db, 'cases', snapshot.docs[0].id), payload as any);
          } else {
            console.warn('Firestore update omitted, saving locally:', err);
          }
        } catch (err2) {
          console.warn('Firestore update omitted, saving locally:', err2);
        }
      }

      // 2. Local storage update
      let localCases: Case[] = [];
      const localStored = localStorage.getItem(STORAGE_KEY);
      if (localStored) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {}
      }

      const index = localCases.findIndex(c => c.id === id);
      if (index >= 0) {
        localCases[index] = {
          ...localCases[index],
          ...payload
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localCases));
        return localCases[index];
      }
      return null;
    } catch (e) {
      console.error('Error updating case:', e);
      throw e;
    }
  },

  async deleteCase(id: string): Promise<boolean> {
    try {
      try {
        await deleteDoc(doc(db, 'cases', firestoreDocId(id)));
      } catch (err) {
        try {
          const q = query(collection(db, 'cases'), where('id', '==', id));
          const snapshot = await getDocs(q);
          if (!snapshot.empty) {
            await deleteDoc(doc(db, 'cases', snapshot.docs[0].id));
          }
        } catch (err2) {}
      }

      let localCases: Case[] = [];
      const localStored = localStorage.getItem(STORAGE_KEY);
      if (localStored) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {}
      }

      localCases = localCases.filter(c => c.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localCases));
      return true;
    } catch (e) {
      console.error('Error deleting case:', e);
      return false;
    }
  },

  async clearDatabase(): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
  },

  async getCaseById(id: string): Promise<Case | null> {
    const cases = await this.getCases();
    return cases.find(c => c.id === id) || null;
  },

  // COUNSELLING RECORDS (Requirement 8)
  getCounsellingRecords(): Promise<CounsellingRecord[]> {
    return counsellingStore.getAll();
  },
  createCounsellingRecord(record: CounsellingRecord): Promise<CounsellingRecord> {
    return counsellingStore.create(record);
  },
  updateCounsellingRecord(id: string, updates: Partial<CounsellingRecord>) {
    return counsellingStore.update(id, updates);
  },
  deleteCounsellingRecord(id: string) {
    return counsellingStore.delete(id);
  },

  // PARENT MEETINGS (Requirement 7)
  getParentMeetings(): Promise<ParentMeeting[]> {
    return parentMeetingStore.getAll();
  },
  createParentMeeting(record: ParentMeeting): Promise<ParentMeeting> {
    return parentMeetingStore.create(record);
  },
  updateParentMeeting(id: string, updates: Partial<ParentMeeting>) {
    return parentMeetingStore.update(id, updates);
  },
  deleteParentMeeting(id: string) {
    return parentMeetingStore.delete(id);
  },

  // â”€â”€ CLASS TEACHER ASSIGNMENTS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // A class is assigned to exactly one Class Teacher per academic year. The
  // document id is the classKey, so re-assigning updates rather than
  // duplicates. Reads are scoped by the rules to the teacher who holds the
  // class (admins read all); a failed read is surfaced, never faked as empty.
  async getClassAssignments(teacherKeys: string[]): Promise<ClassAssignment[]> {
    const keys = Array.from(new Set(teacherKeys.filter(Boolean)));
    if (keys.length === 0) return [];

    const results = await Promise.all(
      keys.map(async (key) => {
        const snapshot = await getDocs(query(collection(db, 'class_assignments'), where('teacherId', '==', key)));
        return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ClassAssignment));
      })
    );

    return results.flat();
  },

  /** Administrator view of every class assignment. */
  async listAllClassAssignments(): Promise<ClassAssignment[]> {
    const snapshot = await getDocs(collection(db, 'class_assignments'));
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ClassAssignment));
  },

  /**
   * Creates or replaces a class assignment and links the given students to it
   * in one atomic batch: the class record and every student's class reference
   * either both change or neither does.
   */
  async saveClassAssignment(input: {
    classKey: string;
    department: string;
    semester: string;
    section: string;
    academicYear: string;
    label: string;
    teacherId: string;
    teacherIdentifier?: string;
    teacherName: string;
    assignedBy: string;
    studentIds: string[];
  }): Promise<ClassAssignment> {
    const batch = writeBatch(db);
    const assignmentRef = doc(db, 'class_assignments', input.classKey);
    const now = new Date().toISOString();

    batch.set(assignmentRef, {
      classKey: input.classKey,
      department: input.department,
      semester: input.semester,
      section: input.section,
      academicYear: input.academicYear,
      label: input.label,
      teacherId: input.teacherId,
      teacherIdentifier: input.teacherIdentifier || null,
      teacherName: input.teacherName,
      assignedBy: input.assignedBy,
      assignedAt: now,
      studentCount: input.studentIds.length,
    });

    for (const studentId of input.studentIds) {
      batch.set(
        doc(db, 'users', studentId),
        { class_key: input.classKey, class_teacher: input.teacherId, class_teacher_identifier: input.teacherIdentifier || null },
        { merge: true }
      );
    }

    await batch.commit();

    return {
      id: input.classKey,
      classKey: input.classKey,
      department: input.department,
      semester: input.semester,
      section: input.section,
      academicYear: input.academicYear,
      label: input.label,
      teacherId: input.teacherId,
      teacherIdentifier: input.teacherIdentifier,
      teacherName: input.teacherName,
      assignedBy: input.assignedBy,
      assignedAt: now,
      studentCount: input.studentIds.length,
    };
  },

  /** Removes a class assignment and detaches the students it held. */
  async deleteClassAssignment(classKey: string, studentIds: string[] = []): Promise<void> {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'class_assignments', classKey));
    for (const studentId of studentIds) {
      batch.set(
        doc(db, 'users', studentId),
        { class_key: null, class_teacher: null, class_teacher_identifier: null },
        { merge: true }
      );
    }
    await batch.commit();
  },

  /** Students the given Class Teacher is accountable for. */
  async getClassStudents(teacherKeys: string[]): Promise<User[]> {
    const keys = Array.from(new Set(teacherKeys.filter(Boolean)));
    if (keys.length === 0) return [];

    const results = await Promise.all(
      keys.map(async (key) => {
        const snapshot = await getDocs(query(collection(db, 'users'), where('class_teacher', '==', key)));
        return snapshot.docs.map((d) => mapUserDoc(d.id, d.data()));
      })
    );

    const merged: User[] = [];
    for (const batchResult of results) {
      for (const student of batchResult) {
        if (student.role !== 'STUDENT') continue;
        if (!merged.some((s) => s.id === student.id)) merged.push(student);
      }
    }
    return merged.sort((a, b) => a.fullName.localeCompare(b.fullName));
  },

  /**
   * Cases concerning this Class Teacher's students. Distinct from their own
   * reports, which are read separately by reporter.
   */
  async getClassTeacherCases(teacherKeys: string[]): Promise<Case[]> {
    const keys = Array.from(new Set(teacherKeys.filter(Boolean)));
    if (keys.length === 0) return [];

    const results = await Promise.all(
      keys.map(async (key) => {
        const snapshot = await getDocs(query(collection(db, 'cases'), where('classTeacherId', '==', key)));
        return snapshot.docs.map(mapCaseDoc);
      })
    );

    const merged: Case[] = [];
    for (const batchResult of results) {
      for (const c of batchResult) {
        if (!merged.some((existing) => existing.id === c.id)) merged.push(c);
      }
    }
    return merged;
  },

  /**
   * Appends one Class Teacher observation to a case.
   *
   * Append-only by design: the previous list is re-sent with exactly one entry
   * appended, and the security rules independently reject any update that does
   * not grow the list by one. An observation therefore cannot be edited or
   * deleted â€” it is part of the case's audit trail.
   */
  async addClassTeacherObservation(input: {
    caseId: string;
    authorId: string;
    authorName: string;
    note: string;
    existing: ClassTeacherObservation[];
  }): Promise<ClassTeacherObservation> {
    const note = input.note.trim();
    if (!note) throw new Error('An observation cannot be blank.');

    const observation: ClassTeacherObservation = {
      id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      caseId: input.caseId,
      authorId: input.authorId,
      authorName: input.authorName,
      note,
      createdAt: new Date().toISOString(),
    };

    await updateDoc(doc(db, 'cases', firestoreDocId(input.caseId)), {
      followUpNotes: [...input.existing, observation],
      updatedAt: new Date().toISOString(),
    } as never);

    return observation;
  },

  // UTILS
  // Taxonomies come from the Firestore `categories` / `action_types`
  // collections (admin-managed configuration). No hardcoded fallbacks:
  // an empty collection means the taxonomy genuinely hasn't been set up.
  //
  // Reads deliberately do NOT swallow errors: a permission or network failure
  // must surface as an error state, never as "no categories configured".
  // Writes are gated by firestore.rules (`allow write: if isAdmin()`).
  async getCategories(): Promise<ViolationCategory[]> {
    const snapshot = await getDocs(collection(db, 'categories'));
    return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ViolationCategory, 'id'>) }));
  },

  /**
   * Creates a category. Pass `id` for a stable document id (used by the
   * idempotent recommended-category seed); omit it for an auto-generated id.
   */
  async createCategory(input: { id?: string; name: string; description?: string }): Promise<ViolationCategory> {
    const name = input.name.trim();
    if (!name) throw new Error('A category name is required.');

    const ref = input.id ? doc(db, 'categories', input.id) : doc(collection(db, 'categories'));
    const description = input.description?.trim();

    await setDoc(
      ref,
      {
        name,
        description: description || null,
        disabled: false,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return { id: ref.id, name, description: description || undefined, disabled: false };
  },

  /** Updates an existing category (rename, description, enable/disable). */
  async updateCategory(id: string, updates: Partial<Omit<ViolationCategory, 'id'>>): Promise<ViolationCategory> {
    const payload: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (updates.name !== undefined) {
      const name = updates.name.trim();
      if (!name) throw new Error('A category name is required.');
      payload.name = name;
    }
    if (updates.description !== undefined) payload.description = updates.description.trim() || null;
    if (updates.disabled !== undefined) payload.disabled = updates.disabled;

    await setDoc(doc(db, 'categories', id), payload, { merge: true });
    return { id, ...(updates as Omit<ViolationCategory, 'id'>) };
  },

  async createActionType(input: { id?: string; name: string; description?: string }) {
    const name = input.name.trim();
    if (!name) throw new Error('A disciplinary action type name is required.');

    const ref = input.id ? doc(db, 'action_types', input.id) : doc(collection(db, 'action_types'));
    const description = input.description?.trim();

    await setDoc(
      ref,
      {
        name,
        description: description || null,
        disabled: false,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return { id: ref.id, name, description: description || undefined, disabled: false };
  },

  async getActionTypes(): Promise<DisciplinaryActionType[]> {
    // Read failures must surface. Returning an empty list here made a denied
    // read look like "the institution has configured no action types".
    const snapshot = await getDocs(collection(db, 'action_types'));
    return snapshot.docs.map((entry) => {
      const data = entry.data() as Record<string, any>;
      const description =
        typeof data.description === 'string' && data.description.trim()
          ? data.description.trim()
          : undefined;
      return {
        id: entry.id,
        name: String(data.name ?? '').trim(),
        description,
        disabled: data.disabled === true,
      };
    });
  }
};

