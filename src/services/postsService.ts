import { collection, query, orderBy, onSnapshot, doc, increment, arrayUnion, getDoc, serverTimestamp } from 'firebase/firestore';
import { updateDoc, addDoc, setDoc, deleteDoc } from '../config/firestoreGuard';
import { DEMO_MODE } from '../config/demo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firestore } from '../config/firebaseSetup';
import { BurstPost, CampusId, UserRole } from '../types';
import { INITIAL_PLAN_COMMENTS, INITIAL_PATIO_PLANS } from '../constants/initialPosts';

const DELETED_POSTS_STORAGE_KEY = '@patio_deleted_post_ids';
const deletedPostIds = new Set<string>();

// Cargar IDs de posts eliminados previamente
AsyncStorage.getItem(DELETED_POSTS_STORAGE_KEY)
  .then((val) => {
    if (val) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) {
          parsed.forEach((id) => deletedPostIds.add(id));
        }
      } catch (e) {
        console.warn('Error parsing deleted post ids from storage:', e);
      }
    }
  })
  .catch((err) => {
    console.warn('Error loading deleted post ids:', err);
  });

export function isHastaEvent(dateStr?: string, timeDetail?: string, isUntil?: boolean): boolean {
  if (isUntil) return true;
  const dStr = (dateStr || '').toLowerCase();
  const tStr = (timeDetail || '').toLowerCase();
  return dStr.startsWith('hasta') || dStr.includes('hasta:') || tStr.startsWith('hasta') || tStr.includes('hasta:');
}

/**
 * Comprueba si la fecha de un plan universitario ya ha pasado.
 */
export function isPostExpired(p: BurstPost): boolean {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  // 1. Si tiene rawDate fijada
  if (p.rawDate) {
    const d = new Date(p.rawDate);
    if (!isNaN(d.getTime())) {
      // Evento continuo o de tipo "Hasta el..."
      if (p.isUntilDate || isHastaEvent(p.planTime, undefined, p.isUntilDate)) {
        const endOfTargetDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
        return now.getTime() > endOfTargetDay;
      }

      // Si la fecha del evento es de un día anterior a hoy, ha caducado
      const startOfEventDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      if (startOfEventDay < startOfToday) {
        return true;
      }

      // Si el evento es de hoy, pero tenía una hora concreta y ya pasaron más de 3 horas desde su inicio
      if (startOfEventDay === startOfToday && (d.getHours() !== 0 || d.getMinutes() !== 0)) {
        const expirationTime = d.getTime() + 3 * 60 * 60 * 1000;
        return now.getTime() > expirationTime;
      }

      return false;
    }
  }

  // 2. Si no tiene rawDate pero el texto indica que ya pasó
  const timeStr = (p.planTime || '').toLowerCase();
  if (timeStr.includes('ayer')) {
    return true;
  }

  // 3. Fallback con fecha de creación
  if (p.createdAt) {
    const created = new Date(p.createdAt).getTime();
    if (!isNaN(created)) {
      const hoursSinceCreation = (now.getTime() - created) / (1000 * 60 * 60);
      // Si fue creado hace más de 24 horas y era para hoy o ráfaga espontánea
      if (hoursSinceCreation > 24 && (timeStr.includes('hoy') || !p.planTime)) {
        return true;
      }
      // Si fue creado hace más de 48 horas y decía mañana
      if (hoursSinceCreation > 48 && timeStr.includes('mañana')) {
        return true;
      }
      // Si fue creado hace más de 7 días sin fecha futura
      if (hoursSinceCreation > 168) {
        return true;
      }
    }
  }

  return false;
}

export function formatTimeAgo(dateStr: string): string {
  if (!dateStr) return 'ahora';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMin = Math.floor(diffMs / (60 * 1000));
  if (diffMin < 1) return 'ahora';
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `hace ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `hace ${diffDays}d`;
}

/**
 * Suscripción en tiempo real a los planes universitarios de Patio en Firestore
 */
export function subscribeToPatioPosts(
  onUpdate: (posts: BurstPost[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(firestore, 'patioPosts'), orderBy('createdAt', 'desc'));

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const posts: BurstPost[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          // Auto-hide posts with 3 or more reports
          if (data.reportsCount && data.reportsCount >= 3) return null;
          // Los planes privados no aparecen en el feed público general
          if (data.isPrivate) return null;
          // Descartar posts eliminados localmente
          if (deletedPostIds.has(d.id)) return null;

          const candidate: BurstPost = {
            id: d.id,
            authorAlias: data.authorAlias || 'anon',
            authorAvatarId: data.authorAvatarId || 'pato-clasico',
            campusId: data.campusId || 'fuentenueva',
            faculty: data.faculty || 'Campus Universitario',
            content: data.content || '',
            bgTheme: data.bgTheme || 'white',
            poll: data.poll || undefined,
            reactions: data.reactions || { cuacks: 0, fire: 0, skull: 0, coffee: 0 },
            commentsCount: Array.isArray(data.comments) ? data.comments.length : (data.commentsCount || 0),
            timeAgo: formatTimeAgo(data.createdAt),
            reportsCount: data.reportsCount || 0,
            planTitle: data.planTitle || undefined,
            planLocation: data.planLocation || undefined,
            planTime: data.planTime || undefined,
            planCategory: data.planCategory || undefined,
            attendeesCount: typeof data.attendeesCount === 'number' ? data.attendeesCount : 0,
            createdAt: data.createdAt || undefined,
            rawDate: data.rawDate || undefined,
            isUntilDate: data.isUntilDate || false,
            isPrivate: data.isPrivate || false,
            invitationCode: data.invitationCode || undefined,
            normalizedCode: data.normalizedCode || undefined,
            smartEmbedUrl: data.smartEmbedUrl || undefined,
            smartEmbedProvider: data.smartEmbedProvider || undefined,
            contactMethod: data.contactMethod || undefined,
            contactValue: data.contactValue || undefined,
          };

          // Los planes caducados no se muestran. Fuera del modo demo, además se borran de Firestore.
          if (isPostExpired(candidate)) {
            if (!DEMO_MODE) {
              deleteDoc(doc(firestore, 'patioPosts', d.id)).catch((delErr) => {
                console.warn('Error purging expired post from Firestore:', delErr);
              });
            }
            return null;
          }

          return candidate;
        })
        .filter(Boolean) as BurstPost[];

      // Para los planes iniciales de muestra, el contenido local siempre tiene prioridad
      // sobre Firestore (que puede estar desactualizado). Solo se mezclan métricas.
      const seedMap = new Map(INITIAL_PATIO_PLANS.map((p) => [p.id, p]));
      const firestoreIds = new Set(posts.map((p) => p.id));

      const mergedPosts = posts
        .filter((fp) => !deletedPostIds.has(fp.id))
        .map((fp) => {
          const seed = seedMap.get(fp.id);
          if (!seed) return fp;
          return {
            ...seed,
            reactions: fp.reactions,
            attendeesCount: fp.attendeesCount,
            commentsCount: seed.commentsCount,
            isAttendingByMe: fp.isAttendingByMe,
            smartEmbedUrl: fp.smartEmbedUrl || seed.smartEmbedUrl,
            smartEmbedProvider: fp.smartEmbedProvider || seed.smartEmbedProvider,
            // La versión local manda en el contacto: las copias antiguas en Firestore
            // podían llevar teléfonos de ejemplo que ya no se muestran.
            contactMethod: seed.contactMethod || fp.contactMethod,
            contactValue: seed.contactMethod ? seed.contactValue : fp.contactValue,
          } as BurstPost;
        });

      const seedsNotInFirestore = INITIAL_PATIO_PLANS.filter(
        (s) => !firestoreIds.has(s.id) && !deletedPostIds.has(s.id)
      );

      onUpdate([...mergedPosts, ...seedsNotInFirestore]);
    },
    (err) => {
      console.warn('Firestore subscription error:', err.message);
      const visibleSeeds = INITIAL_PATIO_PLANS.filter((s) => !deletedPostIds.has(s.id));
      onUpdate(visibleSeeds);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Elimina un plan universitario de Firestore y lo borra de la lista local
 */
export async function deletePost(postId: string): Promise<void> {
  deletedPostIds.add(postId);
  try {
    await AsyncStorage.setItem(
      DELETED_POSTS_STORAGE_KEY,
      JSON.stringify(Array.from(deletedPostIds))
    );
  } catch (storageErr) {
    console.warn('Error saving deleted post id to storage:', storageErr);
  }

  try {
    const postRef = doc(firestore, 'patioPosts', postId);
    await deleteDoc(postRef);
  } catch (err) {
    console.warn('Error deleting post in Firestore:', err);
  }
}

/**
 * Reaccionar a una publicación directamente en Firestore
 */
export async function reactToPost(
  postId: string,
  reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee',
  delta: number
): Promise<void> {
  const postRef = doc(firestore, 'patioPosts', postId);
  try {
    await updateDoc(postRef, {
      [`reactions.${reactionType}`]: increment(delta),
    });
  } catch (err: any) {
    try {
      await setDoc(
        postRef,
        {
          reactions: {
            [reactionType]: Math.max(0, delta),
          },
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error updating reaction in Firestore:', e);
    }
  }
}

/**
 * Votar en una encuesta en Firestore
 */
export async function votePoll(
  postId: string,
  currentPoll: NonNullable<BurstPost['poll']>,
  optionId: string
): Promise<void> {
  try {
    const updatedOptions = currentPoll.options.map((opt) =>
      opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
    );

    const postRef = doc(firestore, 'patioPosts', postId);
    await updateDoc(postRef, {
      'poll.options': updatedOptions,
      'poll.totalVotes': increment(1),
    });
  } catch (err) {
    console.warn('Error voting poll in Firestore:', err);
  }
}

/**
 * Reportar una publicación en Firestore (Auto-hide a las 3 denuncias)
 */
export async function reportPost(postId: string): Promise<void> {
  try {
    const postRef = doc(firestore, 'patioPosts', postId);
    await updateDoc(postRef, {
      reportsCount: increment(1),
    });
  } catch (err) {
    console.warn('Error reporting post in Firestore:', err);
  }
}

/**
 * Apuntarse / Desapuntarse de un plan universitario
 */
export async function toggleAttendPlan(postId: string, delta: number): Promise<void> {
  const postRef = doc(firestore, 'patioPosts', postId);
  try {
    await updateDoc(postRef, {
      attendeesCount: increment(delta),
    });
  } catch (err: any) {
    try {
      // El documento no existe aún (plan seed): inicializarlo con el valor base del seed + delta
      const seedPlan = INITIAL_PATIO_PLANS.find((p) => p.id === postId);
      const baseCount = seedPlan?.attendeesCount ?? 0;
      await setDoc(
        postRef,
        {
          attendeesCount: Math.max(0, baseCount + delta),
          ...(seedPlan?.smartEmbedUrl ? { smartEmbedUrl: seedPlan.smartEmbedUrl } : {}),
          ...(seedPlan?.smartEmbedProvider ? { smartEmbedProvider: seedPlan.smartEmbedProvider } : {}),
          ...(seedPlan?.contactMethod ? { contactMethod: seedPlan.contactMethod } : {}),
          ...(seedPlan?.contactValue ? { contactValue: seedPlan.contactValue } : {}),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error toggling attendance in Firestore:', e);
    }
  }
}

/**
 * Publicar un nuevo plan o evento universitario en Firestore
 */
export async function createPost(postData: Omit<BurstPost, 'id' | 'timeAgo'>): Promise<string> {
  const cleanData: Record<string, any> = {};
  for (const [key, value] of Object.entries(postData)) {
    if (value !== undefined) {
      cleanData[key] = value;
    }
  }

  const docRef = await addDoc(collection(firestore, 'patioPosts'), {
    ...cleanData,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
    reportsCount: 0,
    attendeesCount: cleanData.attendeesCount || 1,
  });
  return docRef.id;
}

/**
 * Suscribirse a los comentarios públicos de un plan en tiempo real
 */
export function subscribeToPostComments(
  postId: string,
  onUpdate: (comments: any[]) => void,
  onError?: (err: Error) => void
): () => void {
  const seedComments = INITIAL_PLAN_COMMENTS[postId] || [];
  const isSeedPlan = postId in INITIAL_PLAN_COMMENTS;

  // Para planes de muestra: ignorar Firestore completamente para evitar duplicados
  if (isSeedPlan) {
    onUpdate(seedComments);
    // Devolver un unsubscribe vacío (no hay listener activo)
    return () => {};
  }

  // Para planes reales del usuario: escuchar Firestore normalmente
  const postRef = doc(firestore, 'patioPosts', postId);
  const unsubscribe = onSnapshot(
    postRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate([]);
        return;
      }
      const data = snapshot.data();
      const rawComments: any[] = Array.isArray(data.comments) ? data.comments : [];
      const comments = rawComments
        .filter((c: any) => c.content && c.authorAlias)
        .map((c: any, index: number) => ({
          id: c.id || `c_${index}_${c.createdAt || Date.now()}`,
          authorAlias: c.authorAlias || 'pato',
          authorAvatarId: c.authorAvatarId || 'pato-clasico',
          faculty: c.faculty || 'Campus Universitario',
          content: c.content || '',
          timeAgo: c.createdAt ? formatTimeAgo(c.createdAt) : 'ahora',
          createdAt: c.createdAt || new Date().toISOString(),
        }))
        .reverse();
      onUpdate(comments);
    },
    (err) => {
      console.warn('Error fetching post comments:', err);
      onUpdate([]);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Añadir un comentario público a un plan universitario
 */
export async function addPostComment(
  postId: string,
  commentData: {
    authorAlias: string;
    authorAvatarId: string;
    faculty?: string;
    campusId?: CampusId;
    userRole?: UserRole;
    content: string;
  }
): Promise<string> {
  const newId = 'c_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const newCommentPayload = {
    id: newId,
    authorAlias: commentData.authorAlias || 'pato_ugr',
    authorAvatarId: commentData.authorAvatarId || 'pato-clasico',
    campusId: commentData.campusId || 'fuentenueva',
    userRole: commentData.userRole || 'student',
    faculty: commentData.faculty || 'Campus Universitario',
    content: commentData.content.trim(),
    createdAt: new Date().toISOString(),
  };

  const postRef = doc(firestore, 'patioPosts', postId);
  try {
    await updateDoc(postRef, {
      comments: arrayUnion(newCommentPayload),
      commentsCount: increment(1),
    });
  } catch (err: any) {
    try {
      await setDoc(
        postRef,
        {
          comments: [newCommentPayload],
          commentsCount: 1,
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error adding comment to Firestore:', e);
    }
  }

  return newId;
}
