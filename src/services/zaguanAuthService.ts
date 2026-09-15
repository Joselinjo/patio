import { doc, getDoc, collection, query, where, getDocs, limit, setDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { Linking, Platform } from 'react-native';
import { firestore } from '../config/firebaseSetup';
import { PatioProfile } from '../types';

export const ZAGUAN_IOS_APP_STORE_URL = 'https://apps.apple.com/es/app/zagu%C3%A1n/id6784697748';
export const ZAGUAN_WEB_URL = 'https://zaguanapp.com';

/**
 * Redirige a la descarga o web de Zaguán según la plataforma:
 * - Si estamos en web: redirige directamente a la web oficial (https://zaguanapp.com).
 * - Si estamos en iOS: redirige al enlace oficial de App Store (apps.apple.com/es/app/zaguán/id6784697748).
 * - En otras plataformas: redirige a la web.
 */
export async function openZaguanDownload(): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && window.open) {
        window.open(ZAGUAN_WEB_URL, '_blank');
        return;
      }
    } catch (err) {
      console.warn('Error al abrir web de Zaguán en navegador:', err);
    }
  }

  const targetUrl = Platform.OS === 'ios' ? ZAGUAN_IOS_APP_STORE_URL : ZAGUAN_WEB_URL;
  try {
    await Linking.openURL(targetUrl);
  } catch (err) {
    console.warn('Error al abrir enlace de Zaguán:', err);
  }
}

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
  saveProfile: (data: Partial<PatioProfile>) => Promise<void>,
  customAlias?: string
): Promise<PatioProfile> {
  // 1. Consultar si ya existe este usuario específico en Firestore 'patioProfiles'
  let existingPatioData: any = null;
  try {
    const docRef = doc(firestore, 'patioProfiles', user.uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      existingPatioData = snap.data();
    }
  } catch (err) {
    console.warn('Error fetching user patioProfile:', err);
  }

  // Priorizar siempre los datos persistidos en Firestore para este usuario específico
  const isSameUser = currentProfile?.uid === user.uid;
  const sourceProfile = existingPatioData || (isSameUser ? currentProfile : null);
  const email = user.email?.trim().toLowerCase() || sourceProfile?.ugrEmail || '';

  // Sellos del usuario: los suyos guardados en Firestore o array vacío [] para cuentas nuevas
  const userStamps = existingPatioData?.stamps || (isSameUser ? currentProfile?.stamps || [] : []);

  const existingAlias =
    (sourceProfile?.alias && sourceProfile.alias !== 'Invitado' ? sourceProfile.alias : '') ||
    (customAlias?.trim() || '');
  const zaguanAlias = zaguanResult.zaguanData?.displayName || '';
  const emailAlias = email ? email.split('@')[0] : '';
  const resolvedAlias = existingAlias || zaguanAlias || emailAlias || 'PatoGranada';

  const isOnboardingDone = Boolean(
    sourceProfile?.onboardingCompleted ||
    existingAlias ||
    zaguanAlias ||
    (resolvedAlias && resolvedAlias !== 'Invitado')
  );

  const updatedProfile: Partial<PatioProfile> = {
    uid: user.uid,
    alias: resolvedAlias,
    avatarId: sourceProfile?.avatarId || 'pato-clasico',
    campusId: sourceProfile?.campusId || 'fuentenueva',
    faculty: sourceProfile?.faculty || zaguanResult.zaguanData?.faculty || 'Comunidad General',
    onboardingCompleted: isOnboardingDone,
    isUgrVerified: true,
    isZaguanLinked: Boolean(zaguanResult.hasZaguanAccount),
    ugrEmail: email,
    ugrVerifiedAt: sourceProfile?.ugrVerifiedAt || new Date().toISOString(),
    stamps: userStamps, // ¡Sellos estrictamente propios del usuario!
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
        stamps: userStamps,
        isZaguanLinked: zaguanResult.hasZaguanAccount,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Error al persistir perfil Patio en Firestore:', err);
  }

  return {
    alias: updatedProfile.alias || 'Invitado',
    avatarId: updatedProfile.avatarId || 'pato-clasico',
    campusId: updatedProfile.campusId || 'fuentenueva',
    faculty: updatedProfile.faculty || 'Comunidad General',
    createdAt: sourceProfile?.createdAt || new Date().toISOString(),
    onboardingCompleted: updatedProfile.onboardingCompleted ?? false,
    isUgrVerified: Boolean(updatedProfile.isUgrVerified),
    ugrEmail: email,
    ugrVerifiedAt: updatedProfile.ugrVerifiedAt,
    stamps: userStamps,
  };
}
