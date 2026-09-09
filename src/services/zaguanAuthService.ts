import { doc, getDoc, collection, query, where, getDocs, limit, setDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { firestore } from '../config/firebaseSetup';
import { PatioProfile } from '../types';

export interface ZaguanCheckResult {
  hasZaguanAccount: boolean;
  zaguanData?: {
    displayName?: string;
    email?: string;
    faculty?: string;
    campus?: string;
    avatarUrl?: string;
  };
}

/**
 * Comprueba si el usuario autenticado tiene ya una cuenta previa en Zaguán
 * consultando las colecciones de Firestore del proyecto compartido (zaguan-3a02a).
 */
export async function checkZaguanAccount(
  uid: string,
  email?: string | null
): Promise<ZaguanCheckResult> {
  if (!uid) return { hasZaguanAccount: false };

  try {
    // 1. Comprobar en la colección 'users' por UID
    const userDocRef = doc(firestore, 'users', uid);
    const userDocSnap = await getDoc(userDocRef);

    if (userDocSnap.exists()) {
      const data = userDocSnap.data();
      return {
        hasZaguanAccount: true,
        zaguanData: {
          displayName: data.displayName || data.name || data.alias,
          email: data.email || email || undefined,
          faculty: data.faculty,
          campus: data.campus,
          avatarUrl: data.avatarUrl || data.photoURL,
        },
      };
    }

    // 2. Comprobar en la colección 'userPreferences' por UID
    const prefDocRef = doc(firestore, 'userPreferences', uid);
    const prefDocSnap = await getDoc(prefDocRef);

    if (prefDocSnap.exists()) {
      const data = prefDocSnap.data();
      return {
        hasZaguanAccount: true,
        zaguanData: {
          displayName: data.displayName,
          faculty: data.faculty,
          campus: data.campus,
        },
      };
    }

    // 3. Comprobar si el usuario tiene eventos guardados/asistidos en Zaguán
    const eventsQuery = query(
      collection(firestore, 'events'),
      where('attendeeIds', 'array-contains', uid),
      limit(1)
    );
    const eventsSnap = await getDocs(eventsQuery);

    if (!eventsSnap.empty) {
      return {
        hasZaguanAccount: true,
        zaguanData: {},
      };
    }

    // 4. Si tenemos email, buscar en 'users' por coincidencia de email
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      const emailQuery = query(
        collection(firestore, 'users'),
        where('email', '==', cleanEmail),
        limit(1)
      );
      const emailSnap = await getDocs(emailQuery);

      if (!emailSnap.empty) {
        const data = emailSnap.docs[0].data();
        return {
          hasZaguanAccount: true,
          zaguanData: {
            displayName: data.displayName || data.name,
            email: cleanEmail,
            faculty: data.faculty,
            campus: data.campus,
          },
        };
      }
    }
  } catch (err) {
    console.warn('Error al verificar existencia de cuenta en Zaguán:', err);
  }

  return { hasZaguanAccount: false };
}

/**
 * Enlaza la cuenta de Zaguán con Patio y actualiza el perfil en Firestore y almacenamiento local.
 */
export async function linkZaguanUserToPatio(
  user: User,
  currentProfile: PatioProfile | null,
  zaguanResult: ZaguanCheckResult,
  saveProfile: (data: Partial<PatioProfile>) => Promise<void>
): Promise<PatioProfile> {
  const email = user.email?.trim().toLowerCase() || currentProfile?.ugrEmail || '';
  const fallbackAlias = user.displayName
    ? user.displayName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '')
    : zaguanResult.zaguanData?.displayName
    ? zaguanResult.zaguanData.displayName.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '')
    : 'pato_zaguan';

  const updatedProfile: Partial<PatioProfile> = {
    uid: user.uid,
    alias: currentProfile?.alias && currentProfile.alias !== 'Invitado' && currentProfile.alias !== 'PatoGranada'
      ? currentProfile.alias
      : fallbackAlias || 'pato_granada',
    avatarId: currentProfile?.avatarId || 'pato-clasico',
    campusId: currentProfile?.campusId || 'fuentenueva',
    faculty: currentProfile?.faculty || zaguanResult.zaguanData?.faculty || 'Comunidad General',
    onboardingCompleted: true,
    isUgrVerified: true, // Cuenta Patio completamente activa
    ugrEmail: email,
    ugrVerifiedAt: new Date().toISOString(),
  };

  // Guardar en almacenamiento local
  await saveProfile(updatedProfile);

  // Guardar en Firestore colección 'patioProfiles'
  try {
    const docRef = doc(firestore, 'patioProfiles', user.uid);
    await setDoc(
      docRef,
      {
        ...updatedProfile,
        email,
        isZaguanLinked: zaguanResult.hasZaguanAccount,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Error al persistir perfil Patio en Firestore:', err);
  }

  return {
    alias: updatedProfile.alias || 'pato_granada',
    avatarId: updatedProfile.avatarId || 'pato-clasico',
    campusId: updatedProfile.campusId || 'fuentenueva',
    faculty: updatedProfile.faculty || 'Comunidad General',
    createdAt: currentProfile?.createdAt || new Date().toISOString(),
    onboardingCompleted: true,
    isUgrVerified: true,
    ugrEmail: email,
    ugrVerifiedAt: updatedProfile.ugrVerifiedAt,
  };
}
