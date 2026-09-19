import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, Alert, Share } from 'react-native';
import { PlannedEvent, BurstPost, PatioProfile } from '../types';
import { INITIAL_PLANNED_EVENTS } from '../constants/plannedEvents';
import { firestore, auth } from '../config/firebaseSetup';
import { collection, query, where, getDocs, getDoc, limit, addDoc, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { formatTimeAgo } from './postsService';

const STORAGE_KEY = '@patio_user_created_plans';
const ATTENDED_KEY = '@patio_attended_post_ids';

let cachedPlans: PlannedEvent[] = [];
let cachedAttendedIds = new Set<string>();
let isLoaded = false;
type PlanListener = (plans: PlannedEvent[]) => void;
const listeners = new Set<PlanListener>();

function notifyListeners() {
  const copy = [...cachedPlans];
  listeners.forEach((listener) => {
    try {
      listener(copy);
    } catch (e) {
      console.warn('Error in localPlans listener:', e);
    }
  });
}

/**
 * Normaliza cualquier categoría de tapeo/cañas/café estrictamente a 'Café'
 */
export function formatCategory(cat?: string): string {
  if (!cat) return 'General';
  const clean = cat
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}]/gu, '')
    .trim();
  const lower = clean.toLowerCase();
  if (
    lower.includes('cafe') ||
    lower.includes('café') ||
    lower.includes('tapa') ||
    lower.includes('tapeo') ||
    lower.includes('caña') ||
    lower.includes('cerveza') ||
    lower.includes('bar')
  ) {
    return 'Café';
  }
  return clean || 'General';
}

/**
 * Carga inicial de planes creados/asistidos por el usuario desde AsyncStorage
 */
export async function loadLocalCreatedPlans(): Promise<PlannedEvent[]> {
  try {
    const [rawPlans, rawAttended] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(ATTENDED_KEY),
    ]);

    if (rawAttended) {
      const parsedAttended = JSON.parse(rawAttended);
      if (Array.isArray(parsedAttended)) {
        cachedAttendedIds = new Set(parsedAttended);
      }
    }

    if (rawPlans) {
      const parsed = JSON.parse(rawPlans);
      if (Array.isArray(parsed)) {
        cachedPlans = parsed.map((p) => ({
          ...p,
          rawDate: p.rawDate ? new Date(p.rawDate) : undefined,
          isConfirmedByMe: p.isConfirmedByMe !== false,
          category: formatCategory(p.category),
        }));
        isLoaded = true;
        notifyListeners();
        // Sincronizar en segundo plano cualquier plan privado que no se hubiera subido a Firestore
        for (const p of cachedPlans) {
          if (p.isPrivate && p.invitationCode) {
            savePrivatePlanToFirestore(p).catch((syncErr) => {
              console.warn('Error syncing cached private plan on load:', syncErr);
            });
          }
        }
        return cachedPlans;
      }
    }
  } catch (err) {
    console.warn('Error loading local plans from AsyncStorage:', err);
  }
  isLoaded = true;
  return cachedPlans;
}

// Iniciar carga inmediatamente en background
loadLocalCreatedPlans().catch((err) => {
  console.warn('Error bootstrapping local plans cache:', err);
});

/**
 * Comprobar si el usuario se ha apuntado a un post o evento
 */
export function isPostAttendedSync(postId: string): boolean {
  return cachedAttendedIds.has(postId);
}

/**
 * Sincronizar asistencia a un evento de Zaguán sin crear una publicación local duplicada
 */
export async function toggleAttendZaguanSync(
  eventId: string,
  willAttend: boolean,
  eventData?: PlannedEvent
): Promise<void> {
  if (willAttend) {
    cachedAttendedIds.add(eventId);
    if (eventData) {
      const targetUrl = eventData.url || eventData.sourceUrl || (eventData as any).webUrl || undefined;
      const isPatio = isPlanFromPatio(eventData);
      const enriched: PlannedEvent = {
        ...eventData,
        content: isPatio ? eventData.content : undefined,
        isConfirmedByMe: true,
        category: formatCategory(eventData.category),
        url: targetUrl,
        sourceUrl: eventData.sourceUrl || targetUrl,
      };
      const existingIdx = cachedPlans.findIndex((p) => p.id === eventId);
      if (existingIdx >= 0) {
        cachedPlans[existingIdx] = enriched;
      } else {
        cachedPlans = [enriched, ...cachedPlans];
      }
    }
  } else {
    cachedAttendedIds.delete(eventId);
    cachedPlans = cachedPlans.filter((p) => p.id !== eventId);
  }

  notifyListeners();

  try {
    await Promise.all([
      AsyncStorage.setItem(ATTENDED_KEY, JSON.stringify([...cachedAttendedIds])),
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cachedPlans)),
    ]);
  } catch (err) {
    console.warn('Error saving attended ids and plans:', err);
  }

  syncPlansToFirestoreUser().catch((err) => {
    console.warn('Error syncing plans after attend toggle:', err);
  });
}

/**
 * Obtener lista en memoria sincrónica de planes creados por el usuario
 */
export function getLocalCreatedPlansSync(): PlannedEvent[] {
  return [...cachedPlans];
}

/**
 * Guardar o actualizar un plan creado o confirmado por el usuario
 */
export async function saveLocalCreatedPlan(plan: PlannedEvent): Promise<void> {
  const targetUrl = plan.url || plan.sourceUrl || (plan as any).webUrl || undefined;
  const enrichedPlan: PlannedEvent = {
    ...plan,
    isConfirmedByMe: true,
    category: formatCategory(plan.category),
    url: targetUrl,
    sourceUrl: plan.sourceUrl || targetUrl,
  };

  const existingIdx = cachedPlans.findIndex(
    (p) => p.id === plan.id || (p.title === plan.title && p.time === plan.time)
  );
  if (existingIdx >= 0) {
    cachedPlans[existingIdx] = enrichedPlan;
  } else {
    cachedPlans = [enrichedPlan, ...cachedPlans];
  }

  if (plan.id) {
    cachedAttendedIds.add(plan.id);
  }

  notifyListeners();

  try {
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cachedPlans)),
      AsyncStorage.setItem(ATTENDED_KEY, JSON.stringify([...cachedAttendedIds])),
    ]);
  } catch (err) {
    console.warn('Error saving local plan to AsyncStorage:', err);
  }

  // Si es un plan privado con código, asegurar que se sincroniza con Firestore
  if (enrichedPlan.isPrivate && enrichedPlan.invitationCode) {
    savePrivatePlanToFirestore(enrichedPlan).catch((err) => {
      console.warn('Error syncing private plan to Firestore:', err);
    });
  }

  // Sincronizar con el perfil en la nube si el usuario está autenticado
  syncPlansToFirestoreUser().catch((err) => {
    console.warn('Error syncing plans after local save:', err);
  });
}

/**
 * Eliminar un plan de la agenda local
 */
export async function deleteLocalCreatedPlan(planId: string): Promise<void> {
  cachedPlans = cachedPlans.filter((p) => p.id !== planId);
  cachedAttendedIds.delete(planId);
  notifyListeners();
  try {
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cachedPlans)),
      AsyncStorage.setItem(ATTENDED_KEY, JSON.stringify([...cachedAttendedIds])),
    ]);
  } catch (err) {
    console.warn('Error deleting local plan from AsyncStorage:', err);
  }
  syncPlansToFirestoreUser().catch((err) => {
    console.warn('Error syncing plans after local delete:', err);
  });
}

/**
 * Sube la lista actual de planes del usuario a su perfil de Firestore
 * para que estén sincronizados entre la App móvil y la Web.
 */
export async function syncPlansToFirestoreUser(): Promise<void> {
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) return;

  try {
    const userDocRef = doc(firestore, 'patioProfiles', currentUid);
    const cleanPlans = cachedPlans.map((p) => {
      const copy: Record<string, any> = {};
      for (const [k, v] of Object.entries(p)) {
        if (v !== undefined) {
          if (v instanceof Date) {
            copy[k] = v.toISOString();
          } else {
            copy[k] = v;
          }
        }
      }
      return copy;
    });

    await setDoc(
      userDocRef,
      {
        savedPlans: cleanPlans,
        attendedPlanIds: Array.from(cachedAttendedIds),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Error syncing plans to Firestore patioProfiles:', err);
  }
}

/**
 * Descarga y fusiona los planes guardados del usuario desde Firestore hacia el dispositivo actual.
 */
export async function syncUserPlansWithFirestore(userId: string): Promise<PlannedEvent[]> {
  if (!userId) return cachedPlans;

  if (!isLoaded) {
    await loadLocalCreatedPlans();
  }

  try {
    const userDocRef = doc(firestore, 'patioProfiles', userId);
    const snap = await getDoc(userDocRef);

    if (snap.exists()) {
      const data = snap.data();
      const remotePlansRaw = (data.savedPlans || []) as any[];
      const remoteAttendedRaw = (data.attendedPlanIds || []) as string[];

      const remotePlans: PlannedEvent[] = remotePlansRaw.map((p) => ({
        ...p,
        rawDate: p.rawDate ? new Date(p.rawDate) : undefined,
        isConfirmedByMe: true,
        category: formatCategory(p.category),
      }));

      // Fusionar planes sin duplicados
      const mergedMap = new Map<string, PlannedEvent>();
      for (const p of remotePlans) {
        if (p.id) mergedMap.set(p.id, p);
      }
      for (const p of cachedPlans) {
        if (p.id) mergedMap.set(p.id, p);
      }

      cachedPlans = Array.from(mergedMap.values());

      for (const id of remoteAttendedRaw) {
        cachedAttendedIds.add(id);
      }

      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cachedPlans)),
        AsyncStorage.setItem(ATTENDED_KEY, JSON.stringify([...cachedAttendedIds])),
      ]);

      notifyListeners();

      // Si había planes locales nuevos en este dispositivo, subirlos de vuelta
      await syncPlansToFirestoreUser();
    } else if (cachedPlans.length > 0) {
      await syncPlansToFirestoreUser();
    }
  } catch (err) {
    console.warn('Error syncing user plans from Firestore:', err);
  }

  return cachedPlans;
}

/**
 * Vaciar todos los planes locales guardados (p. ej. al cerrar sesión)
 */
export async function clearLocalPlans(): Promise<void> {
  cachedPlans = [];
  cachedAttendedIds.clear();
  notifyListeners();
  try {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEY),
      AsyncStorage.removeItem(ATTENDED_KEY),
    ]);
  } catch (err) {
    console.warn('Error clearing local plans from AsyncStorage:', err);
  }
}

/**
 * Apuntarse o desapuntarse de un BurstPost del Feed y sincronizarlo con Mis Planes
 */
export async function toggleAttendPostSync(
  post: BurstPost,
  willAttend: boolean
): Promise<void> {
  if (willAttend) {
    cachedAttendedIds.add(post.id);
    const plannedEvent: PlannedEvent = {
      id: post.id,
      zaguanId: `patio-${post.id}`,
      title: post.planTitle || post.content,
      category: formatCategory(post.planCategory || 'Café'),
      dateFormatted: post.planTime || 'Hoy',
      time: post.planTime || 'Hoy',
      venueName: post.planLocation || 'Granada',
      location: post.planLocation || 'Granada',
      price: 'A escote',
      attendeesCount: post.attendeesCount || 0,
      attendingCampusDucks: post.attendeesCount || 0,
      myCampus: post.campusId,
      isConfirmedByMe: true,
      isPatioPlan: true,
      hostAlias: post.authorAlias,
      authorAvatarId: post.authorAvatarId,
      faculty: post.faculty,
      timeAgo: post.timeAgo,
      createdAt: post.createdAt,
      isCreatedByMe: Boolean(post.isCreatedByMe),
      commentsCount: post.commentsCount || 0,
      reactions: post.reactions,
      content: post.content,
      bgTheme: post.bgTheme,
      poll: post.poll,
      imageUrl: post.mediaUrl,
      rawDate: post.rawDate ? new Date(post.rawDate) : undefined,
      smartEmbedUrl: post.smartEmbedUrl,
      smartEmbedProvider: post.smartEmbedProvider,
      contactMethod: post.contactMethod,
      contactValue: post.contactValue,
    };
    await saveLocalCreatedPlan(plannedEvent);
  } else {
    cachedAttendedIds.delete(post.id);
    await deleteLocalCreatedPlan(post.id);
  }

  try {
    await AsyncStorage.setItem(ATTENDED_KEY, JSON.stringify([...cachedAttendedIds]));
  } catch (err) {
    console.warn('Error saving attended ids:', err);
  }
}

/**
 * Actualizar reacciones de un plan local
 */
export async function updateLocalPlanReactions(
  planId: string,
  reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee',
  delta: number
): Promise<void> {
  let plan = cachedPlans.find((p) => p.id === planId);
  if (!plan) {
    const initial = INITIAL_PLANNED_EVENTS.find((p) => p.id === planId);
    if (initial) {
      plan = { ...initial };
      cachedPlans.push(plan);
    }
  }
  if (plan) {
    if (!plan.reactions) {
      plan.reactions = { cuacks: 0, fire: 0, skull: 0, coffee: 0 };
    }
    plan.reactions[reactionType] = Math.max(0, (plan.reactions[reactionType] || 0) + delta);

    if (!plan.userReactions) {
      plan.userReactions = [];
    }
    if (delta > 0) {
      if (!plan.userReactions.includes(reactionType)) {
        plan.userReactions.push(reactionType);
      }
    } else {
      plan.userReactions = plan.userReactions.filter((r) => r !== reactionType);
    }

    notifyListeners();
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cachedPlans));
    } catch (err) {
      console.warn('Error saving updated reactions to storage:', err);
    }
  }
}

/**
 * Suscribirse a cambios en los planes creados por el usuario
 */
export function subscribeToLocalPlans(listener: PlanListener): () => void {
  listeners.add(listener);
  // Llamar inmediatamente con los datos actuales
  listener([...cachedPlans]);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Convertir un PlannedEvent creado por el usuario a formato BurstPost para el Feed
 */
export function plannedEventToBurstPost(
  event: PlannedEvent,
  profile?: PatioProfile | null
): BurstPost {
  const isCreatedByMe = Boolean(event.isCreatedByMe || (event.id && event.id.startsWith('pe-user-')));
  return {
    id: event.id,
    authorAlias: isCreatedByMe ? (profile?.alias || event.hostAlias || 'Yo') : (event.hostAlias || 'Estudiante UGR'),
    authorAvatarId: isCreatedByMe ? (profile?.avatarId || event.authorAvatarId || 'pato-clasico') : (event.authorAvatarId || 'pato-clasico'),
    campusId: event.myCampus || profile?.campusId || 'fuentenueva',
    faculty: isCreatedByMe ? (profile?.faculty || event.faculty || 'Campus Universitario') : (event.faculty || 'Campus Universitario'),
    timeAgo: isCreatedByMe ? (event.timeAgo || 'Ahora') : (event.timeAgo || (event.createdAt ? formatTimeAgo(event.createdAt) : 'Hoy')),
    planTitle: event.title,
    planCategory: formatCategory(event.category),
    planLocation: event.location || event.venueName || 'Granada',
    planTime: event.time || event.dateFormatted,
    content: event.content || event.title,
    bgTheme: event.bgTheme || 'amber',
    reactions: event.reactions || { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
    commentsCount: event.commentsCount || 0,
    reportsCount: 0,
    attendeesCount: event.attendeesCount ?? event.attendingCampusDucks ?? 1,
    isAttendingByMe: isPostAttendedSync(event.id) || Boolean(event.isConfirmedByMe),
    isCreatedByMe: isCreatedByMe,
    poll: event.poll,
    mediaUrl: (event as any).mediaUrl || event.imageUrl,
    rawDate: event.rawDate,
    createdAt: event.createdAt || new Date().toISOString(),
    smartEmbedUrl: event.smartEmbedUrl,
    smartEmbedProvider: event.smartEmbedProvider,
    contactMethod: event.contactMethod,
    contactValue: event.contactValue,
  };
}

/**
 * Determina si un evento procede de Patio (creado por usuario, post del feed, quedada privada)
 * o si es un evento oficial de Zaguán.
 */
export function isPlanFromPatio(p?: {
  isPatioPlan?: boolean;
  isCreatedByMe?: boolean;
  isPrivate?: boolean;
  id?: string;
  zaguanId?: string;
}): boolean {
  if (!p) return false;
  return Boolean(
    p.isPatioPlan ||
    p.isCreatedByMe ||
    p.isPrivate ||
    (p.id && (p.id.startsWith('pe-user-') || p.id.startsWith('post-') || p.id.startsWith('plan-') || p.id.startsWith('patio-'))) ||
    (p.zaguanId && (p.zaguanId.startsWith('patio-') || p.zaguanId.startsWith('pe-user-') || p.zaguanId.startsWith('plan-')))
  );
}

/**
 * Guarda un plan privado en la colección global de planes de Firestore (patioPosts)
 * con isPrivate: true para que los amigos puedan encontrarlo mediante el código
 * sin que aparezca en el feed público general.
 */
export async function savePrivatePlanToFirestore(plan: PlannedEvent): Promise<void> {
  if (!plan.isPrivate || !plan.invitationCode) return;
  const rawCode = plan.invitationCode.trim().toUpperCase();
  const normalizedCode = rawCode.replace(/[^A-Z0-9]/g, '');

  try {
    // Si ya existe en patioPosts con este ID, actualizar
    if (plan.id && !plan.id.startsWith('pe-') && !plan.id.startsWith('plan-')) {
      const postRef = doc(firestore, 'patioPosts', plan.id);
      await setDoc(
        postRef,
        {
          invitationCode: rawCode,
          normalizedCode,
          isPrivate: true,
        },
        { merge: true }
      );
      return;
    }

    // Comprobar si ya existe con este código para no duplicar
    const q = query(
      collection(firestore, 'patioPosts'),
      where('normalizedCode', '==', normalizedCode),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return;
    }

    const cleanDoc: Record<string, any> = {
      authorAlias: plan.hostAlias || 'pato_amigo',
      authorAvatarId: (plan as any).authorAvatarId || 'pato-clasico',
      campusId: plan.myCampus || 'fuentenueva',
      faculty: (plan as any).faculty || 'Campus Universitario',
      planTitle: plan.title,
      planCategory: plan.category || 'Café',
      planLocation: plan.venueName || plan.location || 'Granada',
      planTime: plan.time || plan.dateFormatted || 'Hoy',
      content: plan.content || plan.title,
      isPrivate: true,
      invitationCode: rawCode,
      normalizedCode,
      bgTheme: plan.bgTheme || 'amber',
      reactions: plan.reactions || { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
      commentsCount: 0,
      reportsCount: 0,
      attendeesCount: plan.attendeesCount ?? plan.attendingCampusDucks ?? 1,
      createdAt: new Date().toISOString(),
      serverCreatedAt: serverTimestamp(),
    };

    if (plan.rawDate) {
      cleanDoc.rawDate = plan.rawDate instanceof Date ? plan.rawDate.toISOString() : plan.rawDate;
    }
    if (plan.imageUrl) {
      cleanDoc.mediaUrl = plan.imageUrl;
    }
    if (plan.poll) {
      cleanDoc.poll = plan.poll;
    }
    if (plan.smartEmbedUrl) {
      cleanDoc.smartEmbedUrl = plan.smartEmbedUrl;
    }
    if (plan.smartEmbedProvider) {
      cleanDoc.smartEmbedProvider = plan.smartEmbedProvider;
    }
    if (plan.contactMethod) {
      cleanDoc.contactMethod = plan.contactMethod;
    }
    if (plan.contactValue) {
      cleanDoc.contactValue = plan.contactValue;
    }

    const newDoc = await addDoc(collection(firestore, 'patioPosts'), cleanDoc);
    plan.id = newDoc.id;
  } catch (err) {
    console.warn('Error saving private plan to Firestore patioPosts:', err);
  }
}

/**
 * Busca y permite unirse a un plan privado mediante su código de invitación.
 */
export async function joinPlanByInvitationCode(
  rawCode: string,
  userProfile?: PatioProfile,
  options?: { saveLocally?: boolean }
): Promise<{ success: boolean; plan?: PlannedEvent; message: string; isGuest?: boolean }> {
  const code = rawCode.trim().toUpperCase();
  const normalized = code.replace(/[^A-Z0-9]/g, '');
  if (!code && !normalized) {
    return { success: false, message: 'Por favor, introduce un código de invitación.' };
  }

  const shouldSaveLocally = options?.saveLocally !== false;

  // Asegurar que los planes locales estén cargados
  if (!isLoaded) {
    await loadLocalCreatedPlans();
  }

  // 1. Comprobar si ya está en los planes guardados del usuario
  const existing = cachedPlans.find((p) => {
    if (!p.invitationCode) return false;
    const pCode = p.invitationCode.trim().toUpperCase();
    return pCode === code || (normalized && pCode.replace(/[^A-Z0-9]/g, '') === normalized);
  });
  if (existing) {
    return { success: true, plan: existing, isGuest: false, message: `Ya estabas apuntado a "${existing.title}".` };
  }

  // 2. Buscar en Firestore patioPosts (la colección principal con permisos globales garantizados)
  try {
    const q1 = query(
      collection(firestore, 'patioPosts'),
      where('invitationCode', '==', code),
      limit(1)
    );
    let snap = await getDocs(q1);
    if (snap.empty && normalized) {
      const q2 = query(
        collection(firestore, 'patioPosts'),
        where('normalizedCode', '==', normalized),
        limit(1)
      );
      snap = await getDocs(q2);
    }
    if (snap.empty && rawCode.trim() !== code) {
      const q3 = query(
        collection(firestore, 'patioPosts'),
        where('invitationCode', '==', rawCode.trim()),
        limit(1)
      );
      snap = await getDocs(q3);
    }

    if (!snap.empty) {
      const docSnap = snap.docs[0];
      const data = docSnap.data();
      const planContent = (data.content && data.content.trim() !== (data.planTitle || data.title)?.trim()) ? data.content : '';
      const joinedPlan: PlannedEvent = {
        id: docSnap.id,
        zaguanId: `zag-post-${docSnap.id}`,
        title: data.planTitle || data.title || data.content,
        content: planContent,
        category: formatCategory(data.planCategory || data.category || 'Café'),
        dateFormatted: data.planTime || data.dateFormatted || 'Hoy',
        time: data.planTime || data.time || 'Hoy',
        venueName: data.planLocation || data.venueName || data.location || 'Granada',
        location: data.planLocation || data.location || data.venueName || 'Granada',
        price: data.price || 'A escote',
        attendeesCount: (data.attendeesCount || 1) + 1,
        attendingCampusDucks: (data.attendeesCount || 1) + 1,
        myCampus: data.campusId || data.myCampus || 'fuentenueva',
        isConfirmedByMe: true,
        isPrivate: true,
        invitationCode: data.invitationCode || code,
        hostAlias: data.authorAlias || data.hostAlias || 'Amigo',
        fomoBadge: 'Plan de Amigos',
        bgTheme: data.bgTheme || 'amber',
        imageUrl: data.mediaUrl || data.imageUrl || undefined,
        poll: data.poll || undefined,
        rawDate: data.rawDate ? new Date(data.rawDate) : undefined,
      };

      if (shouldSaveLocally) {
        await saveLocalCreatedPlan(joinedPlan);
      }
      return {
        success: true,
        plan: joinedPlan,
        isGuest: !shouldSaveLocally,
        message: shouldSaveLocally
          ? `¡Te has unido con éxito a "${joinedPlan.title}"!`
          : `Plan encontrado: "${joinedPlan.title}". Inicia sesión para guardarlo en tu agenda.`,
      };
    }
  } catch (err) {
    console.warn('Error querying patioPosts by invitation code:', err);
  }

  // 3. Buscar en Firestore patioPrivatePlans
  try {
    const q1 = query(
      collection(firestore, 'patioPrivatePlans'),
      where('invitationCode', '==', code),
      limit(1)
    );
    let snap = await getDocs(q1);
    if (snap.empty && normalized) {
      const q2 = query(
        collection(firestore, 'patioPrivatePlans'),
        where('normalizedCode', '==', normalized),
        limit(1)
      );
      snap = await getDocs(q2);
    }

    if (!snap.empty) {
      const docSnap = snap.docs[0];
      const data = docSnap.data();
      const joinedPlan: PlannedEvent = {
        id: docSnap.id,
        zaguanId: `zag-priv-${docSnap.id}`,
        title: data.title || data.planTitle || 'Plan Privado',
        content: data.content || data.planTitle || data.title,
        category: formatCategory(data.category || 'Café'),
        dateFormatted: data.dateFormatted || data.time || 'Hoy',
        time: data.time || 'Hoy',
        venueName: data.venueName || data.location || 'Granada',
        location: data.location || data.venueName || 'Granada',
        price: data.price || 'A escote',
        attendeesCount: (data.attendeesCount || data.attendingCampusDucks || 1) + 1,
        attendingCampusDucks: (data.attendeesCount || data.attendingCampusDucks || 1) + 1,
        myCampus: data.myCampus || 'fuentenueva',
        isConfirmedByMe: true,
        isPrivate: true,
        invitationCode: data.invitationCode || code,
        hostAlias: data.hostAlias || 'Amigo',
        fomoBadge: 'Plan de Amigos',
        bgTheme: data.bgTheme || 'amber',
        imageUrl: data.imageUrl || undefined,
        poll: data.poll || undefined,
        rawDate: data.rawDate ? new Date(data.rawDate) : undefined,
      };

      if (shouldSaveLocally) {
        await saveLocalCreatedPlan(joinedPlan);
      }
      return {
        success: true,
        plan: joinedPlan,
        isGuest: !shouldSaveLocally,
        message: shouldSaveLocally
          ? `¡Te has unido con éxito a "${joinedPlan.title}"!`
          : `Plan encontrado: "${joinedPlan.title}". Inicia sesión para guardarlo en tu agenda.`,
      };
    }
  } catch (err) {
    console.warn('Error querying patioPrivatePlans:', err);
  }

  // 4. Buscar en eventos precargados de fallback
  const initialMatch = INITIAL_PLANNED_EVENTS.find((p) => {
    if (!p.invitationCode) return false;
    const pCode = p.invitationCode.trim().toUpperCase();
    return pCode === code || (normalized && pCode.replace(/[^A-Z0-9]/g, '') === normalized);
  });
  if (initialMatch) {
    const joinedPlan: PlannedEvent = {
      ...initialMatch,
      isConfirmedByMe: true,
      attendeesCount: (initialMatch.attendeesCount || initialMatch.attendingCampusDucks || 1) + 1,
      attendingCampusDucks: (initialMatch.attendeesCount || initialMatch.attendingCampusDucks || 1) + 1,
    };
    if (shouldSaveLocally) {
      await saveLocalCreatedPlan(joinedPlan);
    }
    return {
      success: true,
      plan: joinedPlan,
      isGuest: !shouldSaveLocally,
      message: shouldSaveLocally
        ? `¡Te has unido con éxito a "${joinedPlan.title}"!`
        : `Plan encontrado: "${joinedPlan.title}". Inicia sesión para guardarlo en tu agenda.`,
    };
  }

  return {
    success: false,
    message: 'Código no encontrado. Revisa que esté bien escrito o pide a tu amigo que te lo reenvíe.',
  };
}

/**
 * Comparte el enlace inteligente de un plan privado para amigos (1-clic con código integrado)
 */
export async function sharePrivatePlanInvitation(plan: PlannedEvent): Promise<void> {
  const code = plan.invitationCode;
  if (!code) return;

  let origin = 'https://zaguanpatio.com';
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('192.168.') && !host.startsWith('10.')) {
      origin = window.location.origin;
    }
  }
  const url = `${origin}/?c=${encodeURIComponent(code.trim().toUpperCase())}`;
  const shareText = `Plan privado: "${plan.title}" (Código: ${code})\n${url}`;

  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: `Plan privado: ${plan.title}`,
          text: shareText,
          url,
        });
        return;
      } catch (err) {
        if ((err as any)?.name !== 'AbortError') {
          console.warn('Web Share API failed for private invitation:', err);
        }
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        Alert.alert(
          'Enlace copiado',
          `El enlace directo para tus amigos ya está copiado en tu portapapeles.\n\nAl pincharlo, se les introducirá el código automáticamente y podrán unirse al plan.`
        );
        return;
      } catch (err) {
        console.warn('Clipboard copy failed for private invitation:', err);
      }
    }
    Alert.alert('Plan privado', `${shareText}\n\n${url}`);
    return;
  }

  try {
    await Share.share({
      title: `Plan privado: ${plan.title}`,
      message: shareText,
      url: Platform.OS === 'ios' ? url : undefined,
    });
  } catch (err) {
    console.warn('Native share failed for private invitation:', err);
  }
}


