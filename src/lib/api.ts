import { collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { uploadToCloudinary, validateEvidenceFile } from './cloudinary';
import { Case, User, UserRole, Evidence, CounsellingRecord, CounsellingStatus, ParentMeeting } from '../types';

// v2 keys: the original keys previously held seeded demo records; they are
// purged once below so fabricated data can never resurface from cache.
const STORAGE_KEY = 'disciplinary_system_cases_v2';
const USERS_STORAGE_KEY = 'disciplinary_system_users_v2';

// One-time cleanup of legacy caches that may contain seeded mock data
try {
  ['disciplinary_system_cases', 'disciplinary_db_initialized', 'disciplinary_system_users', 'disciplinary_users_db_initialized']
    .forEach((k) => localStorage.removeItem(k));
} catch {
  // localStorage unavailable (private mode) — nothing to purge
}

function normalizeRole(role: any): UserRole {
  if (!role) return 'STUDENT';
  const r = String(role).toUpperCase();
  if (r === 'ADMIN' || r === 'ADMINISTRATOR') return 'ADMIN';
  if (r === 'COMMITTEE') return 'COMMITTEE';
  if (r === 'FACULTY') return 'FACULTY';
  if (r === 'HOD' || r === 'HEAD OF DEPARTMENT') return 'HOD';
  if (r === 'PRINCIPAL') return 'PRINCIPAL';
  if (r === 'COUNSELLOR' || r === 'COUNSELOR') return 'COUNSELLOR';
  return 'STUDENT';
}

// Firestore document IDs cannot contain '/', so derive a safe deterministic key.
// The original case id is preserved inside the document's `id` field.
function firestoreDocId(caseId: string): string {
  return String(caseId).replace(/\//g, '-');
}

// ── GENERIC COLLECTION STORE ──────────────────────────────────────────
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
        await setDoc(doc(db, config.collectionName, record.id), record as any);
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
      const payload = { ...updates, updatedAt: new Date().toISOString() };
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

// ── COUNSELLING RECORDS (Requirement 8) ───────────────────────────────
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

// ── PARENT MEETINGS (Requirement 7) ───────────────────────────────────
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

// Shared user field mapping (Firestore doc → User)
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
          const d = caseDoc.data();
          firestoreCases.push({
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
            disciplinaryAction: d.disciplinaryAction
          });
        }
      }

      // Local offline cache (real records saved here when Firestore was unreachable)
      let localCases: Case[] = [];
      const localStored = localStorage.getItem(STORAGE_KEY);

      if (localStored !== null) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {
          console.warn('Failed to parse local storage cases', e);
        }
      }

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
      let localCases: Case[] = [];
      const localStored = localStorage.getItem(STORAGE_KEY);
      if (localStored !== null) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {
          console.warn('Failed to parse local storage cases', e);
        }
      }
      return localCases;
    }
  },

  async createCase(caseData: Case): Promise<Case> {
    try {
      try {
        // Deterministic doc ID (sanitized case id) so future updates can
        // address the document directly.
        await setDoc(doc(db, 'cases', firestoreDocId(caseData.id)), caseData);
      } catch (err) {
        console.warn('Firestore write omitted or offline, saving in local database:', err);
      }

      let localCases: Case[] = [];
      const localStored = localStorage.getItem(STORAGE_KEY);
      if (localStored) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {}
      }

      localCases = [caseData, ...localCases.filter(c => c.id !== caseData.id)];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localCases));
      return caseData;
    } catch (e) {
      console.error('Error creating case:', e);
      throw e;
    }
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

  // EVIDENCE UPLOAD
  // Uploads a real file to Cloudinary (storage) and returns the evidence record.
  // Validation: images (.jpg/.png) and PDFs, 25MB max.
  async uploadEvidence(file: File, caseId: string, uploadedBy: string): Promise<Evidence> {
    validateEvidenceFile(file);

    let fileUrl = '';
    try {
      fileUrl = await uploadToCloudinary(file, caseId);
    } catch (err) {
      console.warn('Evidence upload failed, recording metadata only:', err);
    }

    return {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      caseId,
      uploadedBy,
      fileUrl,
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      context: 'REPORT',
      createdAt: new Date().toISOString(),
    };
  },

  // UTILS
  // Taxonomies come from the Firestore `categories` / `action_types`
  // collections (admin-managed configuration). No hardcoded fallbacks:
  // an empty collection means the taxonomy genuinely hasn't been set up.
  async getCategories() {
    try {
      const snapshot = await getDocs(collection(db, 'categories'));
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
    } catch (e) {
      console.warn('Failed to load violation categories:', e);
      return [];
    }
  },

  async getActionTypes() {
    try {
      const snapshot = await getDocs(collection(db, 'action_types'));
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
    } catch (e) {
      console.warn('Failed to load disciplinary action types:', e);
      return [];
    }
  }
};
