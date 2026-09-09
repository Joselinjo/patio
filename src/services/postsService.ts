import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  increment,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';
import { BurstPost } from '../types';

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
            commentsCount: data.commentsCount || 0,
            timeAgo: formatTimeAgo(data.createdAt),
            reportsCount: data.reportsCount || 0,
            planTitle: data.planTitle || undefined,
            planLocation: data.planLocation || undefined,
            planTime: data.planTime || undefined,
            planCategory: data.planCategory || undefined,
            attendeesCount: typeof data.attendeesCount === 'number' ? data.attendeesCount : 0,
          } as BurstPost;
        })
        .filter(Boolean) as BurstPost[];

      onUpdate(posts);
    },
    (err) => {
      console.warn('Firestore subscription error:', err.message);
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
  try {
    const postRef = doc(firestore, 'patioPosts', postId);
    await updateDoc(postRef, {
      [`reactions.${reactionType}`]: increment(delta),
    });
  } catch (err) {
    console.warn('Error updating reaction in Firestore:', err);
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
  try {
    const postRef = doc(firestore, 'patioPosts', postId);
    await updateDoc(postRef, {
      attendeesCount: increment(delta),
    });
  } catch (err) {
    console.warn('Error toggling attendance in Firestore:', err);
  }
}

/**
 * Publicar un nuevo plan o evento universitario en Firestore
 */
export async function createPost(postData: Omit<BurstPost, 'id' | 'timeAgo'>): Promise<string> {
  const docRef = await addDoc(collection(firestore, 'patioPosts'), {
    ...postData,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
    reportsCount: 0,
    attendeesCount: postData.attendeesCount || 1,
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
  const q = query(
    collection(firestore, 'patioPosts', postId, 'comments'),
    orderBy('createdAt', 'asc')
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const comments = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorAlias: data.authorAlias || 'pato',
          authorAvatarId: data.authorAvatarId || 'pato-clasico',
          faculty: data.faculty || 'Campus Universitario',
          content: data.content || '',
          timeAgo: formatTimeAgo(data.createdAt),
          createdAt: data.createdAt,
        };
      });
      onUpdate(comments);
    },
    (err) => {
      console.warn('Error fetching post comments:', err);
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
    faculty: string;
    content: string;
  }
): Promise<string> {
  const commentRef = await addDoc(collection(firestore, 'patioPosts', postId, 'comments'), {
    ...commentData,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
  });

  const postRef = doc(firestore, 'patioPosts', postId);
  await updateDoc(postRef, {
    commentsCount: increment(1),
  }).catch((err) => console.warn('Could not increment comments count:', err));

  return commentRef.id;
}
