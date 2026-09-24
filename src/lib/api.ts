import { collection, getDocs, doc, getDoc, addDoc, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { Case, User, UserRole } from '../types';
import { mockCases as INITIAL_SEED_CASES, mockUsers as INITIAL_SEED_USERS, mockCategories, mockActionTypes } from './mockData';

const STORAGE_KEY = 'disciplinary_system_cases';
const DB_INITIALIZED_KEY = 'disciplinary_db_initialized';
const USERS_STORAGE_KEY = 'disciplinary_system_users';
const USERS_DB_INITIALIZED_KEY = 'disciplinary_users_db_initialized';

function normalizeRole(role: any): UserRole {
  if (!role) return 'STUDENT';
  const r = String(role).toUpperCase();
  if (r === 'ADMIN' || r === 'ADMINISTRATOR') return 'ADMIN';
  if (r === 'COMMITTEE') return 'COMMITTEE';
  if (r === 'FACULTY') return 'FACULTY';
  return 'STUDENT';
}

export const api = {
  // USER METHODS
  async getUser(id: string): Promise<User | null> {
    try {
      const userDoc = await getDoc(doc(db, 'users', id));
      if (userDoc.exists()) {
        const data = userDoc.data();
        return {
          id: userDoc.id,
          role: normalizeRole(data.role),
          email: data.email || '',
          fullName: data.full_name || data.fullName || 'Unknown User',
          identifier: data.identifier
        };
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
        firestoreUsers = snapshot.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            role: normalizeRole(data.role),
            email: data.email || '',
            fullName: data.full_name || data.fullName || 'User',
            identifier: data.identifier
          };
        });
      }
    } catch (e) {
      console.warn("Firestore user query omitted or failed, reading local database:", e);
    }

    let localUsers: User[] = [];
    try {
      const localStored = localStorage.getItem(USERS_STORAGE_KEY);
      const isInitialized = localStorage.getItem(USERS_DB_INITIALIZED_KEY);

      if (localStored !== null) {
        localUsers = JSON.parse(localStored);
      } else if (!isInitialized && firestoreUsers.length === 0) {
        localUsers = [...INITIAL_SEED_USERS];
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(localUsers));
        localStorage.setItem(USERS_DB_INITIALIZED_KEY, 'true');
      }
    } catch (e) {
      console.warn("Local storage users read failed:", e);
      localUsers = [...INITIAL_SEED_USERS];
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

    // Ensure initial users exist if empty
    if (allUsers.length === 0) {
      allUsers.push(...INITIAL_SEED_USERS);
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(allUsers));
    }

    return allUsers;
  },

  async createUser(userData: { email: string; fullName: string; role: string; identifier?: string }): Promise<User> {
    const roleNormalized = normalizeRole(userData.role);
    const identifierTrimmed = userData.identifier?.trim();
    const docId = identifierTrimmed || userData.email.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || `usr-${Date.now()}`;
    
    const newUser: User = {
      id: docId,
      email: userData.email.trim(),
      fullName: userData.fullName.trim(),
      role: roleNormalized,
      identifier: identifierTrimmed || undefined
    };

    // 1. Best-effort Firestore write
    try {
      await setDoc(doc(db, 'users', docId), {
        email: newUser.email,
        full_name: newUser.fullName,
        identifier: newUser.identifier || null,
        role: newUser.role.toLowerCase(),
        status: 'active',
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
      } else {
        localUsers = [...INITIAL_SEED_USERS];
      }

      // Add or update
      const existingIdx = localUsers.findIndex(u => u.id === newUser.id || u.email.toLowerCase() === newUser.email.toLowerCase());
      if (existingIdx >= 0) {
        localUsers[existingIdx] = newUser;
      } else {
        localUsers.push(newUser);
      }
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(localUsers));
      localStorage.setItem(USERS_DB_INITIALIZED_KEY, 'true');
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
            location: d.location,
            description: d.description,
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

      // Check local storage cases
      let localCases: Case[] = [];
      const isInitialized = localStorage.getItem(DB_INITIALIZED_KEY);
      const localStored = localStorage.getItem(STORAGE_KEY);

      if (localStored !== null) {
        try {
          localCases = JSON.parse(localStored);
        } catch (e) {
          console.warn('Failed to parse local storage cases', e);
        }
      } else if (!isInitialized && firestoreCases.length === 0) {
        // First run auto-seed into database
        localCases = [...INITIAL_SEED_CASES];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localCases));
        localStorage.setItem(DB_INITIALIZED_KEY, 'true');
      }

      // Combine firestore cases & local cases with deduplication
      const allCases = [...localCases];
      for (const fc of firestoreCases) {
        const existingIdx = allCases.findIndex(c => c.id === fc.id);
        if (existingIdx >= 0) {
          allCases[existingIdx] = fc;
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
        await addDoc(collection(db, 'cases'), caseData);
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
      localStorage.setItem(DB_INITIALIZED_KEY, 'true');
      return caseData;
    } catch (e) {
      console.error('Error creating case:', e);
      throw e;
    }
  },

  async updateCase(id: string, updates: Partial<Case>): Promise<Case | null> {
    try {
      try {
        await updateDoc(doc(db, 'cases', id), updates as any);
      } catch (err) {
        console.warn('Firestore update omitted, saving locally:', err);
      }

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
          ...updates,
          updatedAt: new Date().toISOString()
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
        await deleteDoc(doc(db, 'cases', id));
      } catch (err) {}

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

  async seedDatabase(): Promise<Case[]> {
    try {
      const seeded = [...INITIAL_SEED_CASES];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      localStorage.setItem(DB_INITIALIZED_KEY, 'true');
      return seeded;
    } catch (e) {
      console.error('Error seeding database:', e);
      return [];
    }
  },

  async clearDatabase(): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(DB_INITIALIZED_KEY, 'true');
  },

  async getCaseById(id: string): Promise<Case | null> {
    const cases = await this.getCases();
    return cases.find(c => c.id === id) || null;
  },

  // UTILS
  async getCategories() {
    try {
      const snapshot = await getDocs(collection(db, 'categories'));
      if (snapshot.empty) return mockCategories;
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
    } catch (e) {
      return mockCategories;
    }
  },
  
  async getActionTypes() {
    try {
      const snapshot = await getDocs(collection(db, 'action_types'));
      if (snapshot.empty) return mockActionTypes;
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
    } catch (e) {
      return mockActionTypes;
    }
  }
};
