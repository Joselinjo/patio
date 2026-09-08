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
 * Suscripción en tiempo real a las ráfagas de Patio en Firestore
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
            faculty: data.faculty || 'Universidad de Granada',
            content: data.content || '',
            bgTheme: data.bgTheme || 'white',
            poll: data.poll || undefined,
            reactions: data.reactions || { cuacks: 0, fire: 0, skull: 0, coffee: 0 },
            commentsCount: data.commentsCount || 0,
            timeAgo: formatTimeAgo(data.createdAt),
            reportsCount: data.reportsCount || 0,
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
 * Publicar una nueva ráfaga en Firestore
 */
export async function createPost(postData: Omit<BurstPost, 'id' | 'timeAgo'>): Promise<string> {
  const docRef = await addDoc(collection(firestore, 'patioPosts'), {
    ...postData,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
    reportsCount: 0,
  });
  return docRef.id;
}
