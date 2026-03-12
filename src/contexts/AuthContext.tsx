import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/utils';

export type Role = 'student' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  createdAt: any;
}

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  roleOverride: Role | null;
  setRoleOverride: (role: Role | null) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  roleOverride: null,
  setRoleOverride: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleOverride, setRoleOverride] = useState<Role | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const userSnap = await getDoc(userRef);
          
          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfile;
            // Upgrade to admin if email matches
            if (currentUser.email === 'anicetdjossou3@gmail.com' && data.role !== 'admin') {
              const updatedProfile = { ...data, role: 'admin' as Role };
              try {
                await setDoc(userRef, updatedProfile);
              } catch (e) {
                console.warn("Could not update role in Firestore, using local override", e);
              }
              setProfile(updatedProfile);
            } else {
              setProfile(data);
            }
          } else {
            // Create new user profile
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              email: currentUser.email || '',
              displayName: currentUser.displayName || 'Utilisateur',
              role: currentUser.email === 'anicetdjossou3@gmail.com' ? 'admin' : 'student', // Default role
              createdAt: serverTimestamp(),
            };
            
            try {
              await setDoc(userRef, newProfile);
            } catch (e) {
              console.warn("Could not create user profile in Firestore", e);
            }
            setProfile(newProfile);
          }
        } catch (error) {
          console.error("AuthContext error:", error);
          // Don't throw here so setLoading(false) is reached
          setProfile({
            uid: currentUser.uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || 'Utilisateur',
            role: currentUser.email === 'anicetdjossou3@gmail.com' ? 'admin' : 'student',
            createdAt: new Date(),
          });
        }
      } else {
        setProfile(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const effectiveProfile = profile ? { ...profile, role: roleOverride || profile.role } : null;

  return (
    <AuthContext.Provider value={{ user, profile: effectiveProfile, loading, roleOverride, setRoleOverride }}>
      {children}
    </AuthContext.Provider>
  );
};
