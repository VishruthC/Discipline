import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { auth, signInWithGoogle, logOut, db } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Hardcoded super admin fallback for the creator
          if (firebaseUser.email === 'cvishruthnaidu@gmail.com') {
            setUser({
              id: firebaseUser.uid,
              role: 'ADMIN',
              email: firebaseUser.email,
              fullName: firebaseUser.displayName || 'System Admin',
            });
            setLoading(false);
            return;
          }

          // Query Firestore users collection by email
          if (firebaseUser.email) {
            const usersRef = collection(db, 'users');
            const q = query(usersRef, where('email', '==', firebaseUser.email));
            const querySnapshot = await getDocs(q);
            
            if (!querySnapshot.empty) {
              const userDoc = querySnapshot.docs[0];
              const userData = userDoc.data();
              
              let rawRole = userData.role as string;
              
              if (rawRole) {
                // Map the lowercase custom claim to the uppercase application UserRole type
                let userRole: UserRole | undefined;
                switch(rawRole.toLowerCase()) {
                  case 'student': userRole = 'STUDENT'; break;
                  case 'faculty': userRole = 'FACULTY'; break;
                  case 'committee': userRole = 'COMMITTEE'; break;
                  case 'administrator': userRole = 'ADMIN'; break;
                  case 'admin': userRole = 'ADMIN'; break;
                }

                if (userRole) {
                  setUser({
                    id: userDoc.id, // Use the firestore doc ID (could be USN)
                    role: userRole,
                    email: firebaseUser.email,
                    fullName: userData.full_name || userData.fullName || firebaseUser.displayName || 'User',
                    identifier: userData.identifier
                  });
                } else {
                  // Unknown role
                  setUser(null);
                  await logOut();
                }
              } else {
                // User authenticated but has no role field
                setUser(null);
                await logOut();
              }
            } else {
              // User not found in Firestore
              setUser(null);
              await logOut();
            }
          } else {
             setUser(null);
             await logOut();
          }
        } catch (error) {
          console.error("Failed to fetch user data:", error);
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

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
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
