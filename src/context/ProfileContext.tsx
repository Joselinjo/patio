import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc } from 'firebase/firestore';
import { setDoc } from '../config/firestoreGuard';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, firestore } from '../config/firebaseSetup';
import { PatioProfile } from '../types';
import { clearLocalPlans, syncUserPlansWithFirestore } from '../services/localPlansService';

const STORAGE_KEY = '@patio_profile';

interface ProfileContextType {
  profile: PatioProfile | null;
  loading: boolean;
  saveProfile: (data: Partial<PatioProfile>) => Promise<void>;
  resetProfile: () => Promise<void>;
  logoutUgr: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<PatioProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    // Carga inicial rápida desde almacenamiento local para evitar parpadeos a 'Invitado'
    AsyncStorage.getItem(STORAGE_KEY).then((localJson) => {
      if (!isMounted || !localJson) return;
      try {
        const parsed = JSON.parse(localJson);
        if (parsed && parsed.alias && parsed.alias !== 'Invitado') {
          setProfile(parsed);
        }
      } catch {
        // ignore
      }
    }).catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;

      if (!user) {
        try {
          const localJson = await AsyncStorage.getItem(STORAGE_KEY);
          const parsed = localJson ? JSON.parse(localJson) : null;
          // Si el usuario ya tenía sesión guardada localmente previa, mantenerla
          if (parsed && parsed.alias && parsed.alias !== 'Invitado' && parsed.uid) {
            setProfile(parsed);
          } else {
            const guest: PatioProfile = {
              alias: 'Invitado',
              avatarId: parsed?.avatarId || 'pato-clasico',
              campusId: parsed?.campusId || 'fuentenueva',
              userRole: parsed?.userRole || 'student',
              isUgrVerified: false,
              isZaguanLinked: false,
              stamps: [],
              onboardingCompleted: false,
              createdAt: parsed?.createdAt || new Date().toISOString(),
            };
            setProfile(guest);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(guest));
          }
        } catch (e) {
          console.error('Error reading profile:', e);
        } finally {
          if (isMounted) setLoading(false);
        }
        return;
      }

      // Usuario autenticado en Firebase Auth
      try {
        const docRef = doc(firestore, 'patioProfiles', user.uid);
        const snap = await getDoc(docRef);

        // Comprobar si el usuario ya tiene cuenta registrada en Zaguán
        let zaguanName = '';
        let hasZaguanAccount = false;
        try {
          const zaguanUserSnap = await getDoc(doc(firestore, 'users', user.uid));
          if (zaguanUserSnap.exists()) {
            hasZaguanAccount = true;
            const zData = zaguanUserSnap.data();
            zaguanName = zData.displayName || zData.name || '';
          }
        } catch (zErr) {
          console.warn('Error checking zaguan user:', zErr);
        }

        let currentProfileData: PatioProfile;

        if (snap.exists()) {
          const data = snap.data() as PatioProfile;
          const isGuestAlias = !data.alias || data.alias === 'Invitado';
          const finalAlias = isGuestAlias && zaguanName ? zaguanName : (data.alias || zaguanName || 'Pato');
          const isLinked = Boolean(data.isZaguanLinked || hasZaguanAccount);
          const isDone = Boolean(data.onboardingCompleted || (finalAlias && finalAlias !== 'Invitado'));

          currentProfileData = {
            ...data,
            uid: user.uid,
            alias: finalAlias,
            avatarId: data.avatarId || 'pato-clasico',
            isZaguanLinked: isLinked,
            onboardingCompleted: isDone,
            isUgrVerified: Boolean(data.isUgrVerified),
            ugrEmail: data.ugrEmail || user.email || undefined,
          };

          // Si se ha enriquecido el perfil desde Zaguán, actualizar en Firestore
          if (finalAlias !== data.alias || isLinked !== data.isZaguanLinked || isDone !== data.onboardingCompleted) {
            await setDoc(
              docRef,
              {
                uid: user.uid,
                alias: finalAlias,
                isZaguanLinked: isLinked,
                onboardingCompleted: isDone,
                isUgrVerified: false,
                ugrEmail: currentProfileData.ugrEmail,
              },
              { merge: true }
            );
          }
        } else {
          // El usuario no tenía patioProfile previo: pendiente de Onboarding para elegir nickname y pato
          currentProfileData = {
            uid: user.uid,
            alias: zaguanName || 'Invitado',
            avatarId: 'pato-clasico',
            campusId: 'fuentenueva',
            userRole: 'student',
            isUgrVerified: false,
            isZaguanLinked: hasZaguanAccount,
            ugrEmail: user.email || undefined,
            stamps: [],
            onboardingCompleted: false,
            createdAt: new Date().toISOString(),
          };
        }

        setProfile(currentProfileData);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(currentProfileData));

        // Sincronizar los planes del usuario entre la App móvil y la Web
        syncUserPlansWithFirestore(user.uid).catch((syncErr) => {
          console.warn('Error syncing user plans on auth change:', syncErr);
        });
      } catch (err) {
        console.warn('Error fetching patioProfile on auth change:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const saveProfile = async (data: Partial<PatioProfile>) => {
    try {
      const effectiveUid = data.uid || profile?.uid || auth.currentUser?.uid;
      const isDifferentUser = Boolean(data.uid && profile?.uid && data.uid !== profile.uid);
      const baseProfile = isDifferentUser ? null : profile;

      const isBaseGuest = !baseProfile || baseProfile.alias === 'Invitado';

      const finalAlias = data.alias !== undefined
        ? data.alias
        : (!isBaseGuest && baseProfile?.alias ? baseProfile.alias : '');

      const finalAvatarId = data.avatarId !== undefined
        ? data.avatarId
        : (!isBaseGuest && baseProfile?.avatarId ? baseProfile.avatarId : 'pato-clasico');

      const updated: PatioProfile = {
        uid: effectiveUid,
        alias: finalAlias || (isBaseGuest ? 'Invitado' : baseProfile?.alias || 'PatoGranada'),
        avatarId: finalAvatarId,
        campusId: data.campusId !== undefined ? data.campusId : (baseProfile?.campusId || 'fuentenueva'),
        userRole: data.userRole !== undefined ? data.userRole : (baseProfile?.userRole || 'student'),
        createdAt: data.createdAt !== undefined ? data.createdAt : (baseProfile?.createdAt || new Date().toISOString()),
        onboardingCompleted: data.onboardingCompleted !== undefined ? data.onboardingCompleted : (baseProfile?.onboardingCompleted ?? false),
        isUgrVerified: Boolean(data.isUgrVerified),
        ugrEmail: data.ugrEmail !== undefined ? data.ugrEmail : baseProfile?.ugrEmail,
        ugrVerifiedAt: data.ugrVerifiedAt !== undefined ? data.ugrVerifiedAt : baseProfile?.ugrVerifiedAt,
        isZaguanLinked: data.isZaguanLinked !== undefined ? data.isZaguanLinked : (baseProfile?.isZaguanLinked ?? false),
        stamps: data.stamps !== undefined ? data.stamps : (baseProfile?.stamps || []),
      };

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setProfile(updated);

      if (effectiveUid) {
        try {
          const docRef = doc(firestore, 'patioProfiles', effectiveUid);
          const firestorePayload: any = {
            ...data,
            uid: effectiveUid,
            updatedAt: new Date().toISOString(),
          };
          if (finalAlias && finalAlias !== 'Invitado') firestorePayload.alias = finalAlias;
          if (finalAvatarId) firestorePayload.avatarId = finalAvatarId;
          await setDoc(docRef, firestorePayload, { merge: true });
        } catch (err) {
          console.warn('Error syncing patioProfile to Firestore:', err);
        }
      }
    } catch (e) {
      console.error('Error saving profile:', e);
    }
  };

  const logoutUgr = async () => {
    try {
      await clearLocalPlans();
      const current = profile;
      const updated: PatioProfile = {
        alias: 'Invitado',
        avatarId: 'pato-clasico',
        campusId: current?.campusId || 'fuentenueva',
        userRole: current?.userRole || 'student',
        isUgrVerified: false,
        isZaguanLinked: false,
        ugrEmail: undefined,
        ugrVerifiedAt: undefined,
        stamps: [],
        onboardingCompleted: false,
        createdAt: current?.createdAt || new Date().toISOString(),
      };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setProfile(updated);
    } catch (e) {
      console.error('Error logging out:', e);
    }
  };

  const resetProfile = async () => {
    try {
      await clearLocalPlans();
      await AsyncStorage.removeItem(STORAGE_KEY);
      setProfile(null);
    } catch (e) {
      console.error('Error resetting profile:', e);
    }
  };

  return (
    <ProfileContext.Provider value={{ profile, loading, saveProfile, resetProfile, logoutUgr }}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
