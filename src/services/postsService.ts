import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  increment,
  addDoc,
  arrayUnion,
  getDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';
import { BurstPost, CampusId, UserRole } from '../types';
import { INITIAL_PLAN_COMMENTS, INITIAL_PATIO_PLANS } from '../constants/initialPosts';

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

          return {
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
            isPrivate: data.isPrivate || false,
            invitationCode: data.invitationCode || undefined,
            normalizedCode: data.normalizedCode || undefined,
            smartEmbedUrl: data.smartEmbedUrl || undefined,
            smartEmbedProvider: data.smartEmbedProvider || undefined,
            contactMethod: data.contactMethod || undefined,
            contactValue: data.contactValue || undefined,
          } as BurstPost;
        })
        .filter(Boolean) as BurstPost[];

      // Para los planes iniciales de muestra, el contenido local siempre tiene prioridad
      // sobre Firestore (que puede estar desactualizado). Solo se mezclan métricas.
      const seedMap = new Map(INITIAL_PATIO_PLANS.map((p) => [p.id, p]));
      const firestoreIds = new Set(posts.map((p) => p.id));

      const mergedPosts = posts.map((fp) => {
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
          contactMethod: fp.contactMethod || seed.contactMethod,
          contactValue: fp.contactValue || seed.contactValue,
        } as BurstPost;
      });

      const seedsNotInFirestore = INITIAL_PATIO_PLANS.filter((s) => !firestoreIds.has(s.id));

      onUpdate([...mergedPosts, ...seedsNotInFirestore]);
    },
    (err) => {
      console.warn('Firestore subscription error:', err.message);
      onUpdate(INITIAL_PATIO_PLANS);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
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
