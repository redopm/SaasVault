import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { API_URL } from '../utils/api';
import { AuthContext } from './useAuth';
import type { UserProfileData } from './useAuth';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [credits, setCredits] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [planTier, setPlanTier] = useState('free');
  const [proExpiry, setProExpiry] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);

  const snapshotUnsubRef = useRef<(() => void) | null>(null);

  const syncWithBackend = useCallback(async (currentUser: User) => {
    try {
      const token = await currentUser.getIdToken();
      await fetch(`${API_URL}/api/user/init`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: currentUser.displayName || '' }),
      });

      const profRes = await fetch(`${API_URL}/api/user/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const profJson = await profRes.json();
      if (profJson.success && profJson.data) {
        const d: UserProfileData = profJson.data;
        setProfileData(d);
        setCredits(d.vault_credits ?? 0);
        setIsAdmin(Boolean(d.isAdmin));
        setIsPro(Boolean(d.isPro));
        setPlanTier(d.plan_tier || 'free');
        setProExpiry(d.proExpiry || null);
      }
    } catch (err) {
      console.error('Failed to sync user profile:', err);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await syncWithBackend(auth.currentUser);
    }
  }, [syncWithBackend]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (snapshotUnsubRef.current) {
        snapshotUnsubRef.current();
        snapshotUnsubRef.current = null;
      }

      setUser(currentUser);

      if (currentUser) {
        await syncWithBackend(currentUser);

        snapshotUnsubRef.current = onSnapshot(
          doc(db, 'users', currentUser.uid),
          (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              setCredits(data.vault_credits ?? 0);
              setIsPro(Boolean(data.isPro));
              if (data.plan_tier) setPlanTier(data.plan_tier);
            }
          },
          () => {}
        );
      } else {
        setCredits(0);
        setIsAdmin(false);
        setIsPro(false);
        setPlanTier('free');
        setProExpiry(null);
        setProfileData(null);
      }

      setAuthLoading(false);
    });

    return () => {
      unsubAuth();
      if (snapshotUnsubRef.current) {
        snapshotUnsubRef.current();
        snapshotUnsubRef.current = null;
      }
    };
  }, [syncWithBackend]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        credits,
        isAdmin,
        isPro,
        planTier,
        proExpiry,
        profileData,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
