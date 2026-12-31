import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { auth, signInWithGoogle, logOut, db } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';

// Visible explanation for sign-ins that complete but cannot be granted access.
// Rendered on the Login page so users are never bounced back silently.
interface AuthNotice {
  kind: 'warning' | 'error';
  title: string;
  message: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  authNotice: AuthNotice | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  /** Lets a signed-in user clear a standing notice they have read. */
  dismissAuthNotice: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Map a raw role string (custom claim or Firestore field) to the application UserRole type
function mapRole(rawRole: string | undefined | null): UserRole | undefined {
  if (!rawRole) return undefined;
  switch (rawRole.toLowerCase()) {
    case 'student': return 'STUDENT';
    case 'faculty': return 'FACULTY';
    // Canonical claim value: 'class_teacher'. The other spellings are accepted
    // so an account provisioned by hand still resolves to one role.
    case 'class teacher':
    case 'class_teacher':
    case 'class-teacher':
    case 'classteacher': return 'CLASS_TEACHER';
    case 'hod':
    case 'head of department': return 'HOD';
    case 'principal': return 'PRINCIPAL';
    case 'counsellor':
    case 'counselor': return 'COUNSELLOR';
    case 'committee': return 'COMMITTEE';
    case 'administrator':
    case 'admin': return 'ADMIN';
    default: return undefined;
  }
}

/**
 * The role recorded on this person's directory entry, if it can be read.
 *
 * Used only to notice a disagreement with the access claim. A failure to read
 * the directory is never fatal: access still comes from the claim, exactly as
 * before.
 */
async function readDirectoryRole(email?: string | null): Promise<UserRole | undefined> {
  if (!email) return undefined;
  try {
    const usersRef = collection(db, 'users');
    const trimmed = email.trim();
    let snapshot = await getDocs(query(usersRef, where('email', '==', trimmed)));

    // Administrators sometimes register the email with different casing —
    // Firestore equality is case-sensitive, so retry once lowercased.
    if (snapshot.empty && trimmed !== trimmed.toLowerCase()) {
      snapshot = await getDocs(query(usersRef, where('email', '==', trimmed.toLowerCase())));
    }
    if (snapshot.empty) return undefined;
    return mapRole(snapshot.docs[0].data().role as string | undefined);
  } catch {
    // An unreadable directory must not affect who gets access.
    return undefined;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // 1. Primary: role + identifier from custom claims
          //    (set via scripts/set-user-roles.ts; enforced by firestore.rules)
          const token = await firebaseUser.getIdTokenResult(true);
          const claimedRole = mapRole(token.claims.role as string | undefined);

          if (claimedRole) {
            setUser({
              id: firebaseUser.uid,
              role: claimedRole,
              email: firebaseUser.email || '',
              fullName: firebaseUser.displayName || 'User',
              identifier: (token.claims.identifier as string) || undefined,
            });
            // The claim is what the security rules enforce, so it is what the
            // session uses. But an administrator can change someone's role on
            // the directory screen without that change reaching their access,
            // which leaves a person signed in under a role that is no longer
            // theirs — silently. Say so rather than letting them discover it as
            // unexplained empty screens.
            const directoryRole = await readDirectoryRole(firebaseUser.email);
            if (directoryRole && directoryRole !== claimedRole) {
              setAuthNotice({
                kind: 'warning',
                title: 'Your access is out of date',
                message:
                  'Your role was changed, but your account access still reflects the previous role. You are signed in with the old role until an administrator updates your access. Please contact them if the screens you need are not available.',
              });
            } else {
              setAuthNotice(null);
            }
            setLoading(false);
            return;
          }

          // 2. Fallback: resolve role from the provisioned users collection
          let registeredButNoRole = false;
          if (firebaseUser.email) {
            const usersRef = collection(db, 'users');
            const email = firebaseUser.email.trim();
            let querySnapshot = await getDocs(query(usersRef, where('email', '==', email)));

            // Administrators sometimes register the email with different
            // casing — Firestore equality is case-sensitive, so retry once
            // with the lowercased address before giving up.
            if (querySnapshot.empty && email !== email.toLowerCase()) {
              querySnapshot = await getDocs(query(usersRef, where('email', '==', email.toLowerCase())));
            }

            if (!querySnapshot.empty) {
              const userDoc = querySnapshot.docs[0];
              const userData = userDoc.data();
              const fallbackRole = mapRole(userData.role as string | undefined);

              if (fallbackRole) {
                setAuthNotice(null);
                setUser({
                  id: userDoc.id,
                  role: fallbackRole,
                  email: firebaseUser.email,
                  fullName: userData.full_name || userData.fullName || firebaseUser.displayName || 'User',
                  identifier: userData.identifier,
                });
                setLoading(false);
                return;
              }

              // A record exists, but its role field is missing or unrecognized
              registeredButNoRole = true;
            }
          }

          // Authenticated but no role on record — deny access,
          // and tell the user exactly why instead of bouncing silently
          setAuthNotice({
            kind: 'warning',
            title: 'Account not registered',
            message: registeredButNoRole
              ? `Signed in as ${firebaseUser.email || 'your account'}. Your account record was found, but the role assigned to it is missing or invalid — please ask an administrator to correct it.`
              : `Signed in as ${firebaseUser.email || 'your account'}, but this account hasn't been assigned a role yet. Please contact an administrator to gain access.`,
          });
          setUser(null);
          await logOut();
        } catch (error) {
          console.error('Failed to resolve user role:', error);
          setAuthNotice({
            kind: 'error',
            title: 'Could not verify access',
            message:
              'You signed in successfully, but the system could not confirm which role your account holds, so no screens have been opened for you. Please contact IT Support and quote this message — it is not caused by anything you did.',
          });
          setUser(null);
          await logOut();
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    try {
      setAuthNotice(null);
      await signInWithGoogle();
    } catch (error) {
      console.error("Login failed:", error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await logOut();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const dismissAuthNotice = () => setAuthNotice(null);

  return (
    <AuthContext.Provider value={{ user, loading, authNotice, login, logout, dismissAuthNotice }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
