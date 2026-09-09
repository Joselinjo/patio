import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  limit,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';
import { PlannedEvent, CampusId } from '../types';

export function formatEventDateTime(dateTimeStr?: string): { dateFormatted: string; time: string } {
  if (!dateTimeStr) return { dateFormatted: 'Próximamente', time: '' };
  try {
    const d = new Date(dateTimeStr);
    if (isNaN(d.getTime())) return { dateFormatted: 'Fecha por confirmar', time: '' };

    const formattedDay = new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(d);

    const formattedTime = new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);

    const capitalizedDay = formattedDay.charAt(0).toUpperCase() + formattedDay.slice(1);
    return {
      dateFormatted: capitalizedDay,
      time: formattedTime === '00:00' ? '' : formattedTime,
    };
  } catch {
    return { dateFormatted: 'Próximamente', time: '' };
  }
}

/**
 * Escucha en tiempo real los eventos a los que asiste el usuario autenticado en Zaguán
 */
export function subscribeToMyPlannedEvents(
  userId: string,
  userCampus: CampusId = 'fuentenueva',
  onUpdate: (events: PlannedEvent[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(firestore, 'events'),
    where('attendeeIds', 'array-contains', userId)
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const planned: PlannedEvent[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        const { dateFormatted, time } = formatEventDateTime(data.dateTime);

        return {
          id: doc.id,
          zaguanId: doc.id,
          title: data.name || data.title || 'Evento Zaguán',
          category: data.category || 'Cultura',
          dateFormatted,
          time,
          location: data.locationName || 'Ciudad',
          venueName: data.locationName || 'Lugar por confirmar',
          price: data.isFree ? 'Gratis' : (data.price || undefined),
          attendingCampusDucks: data.attendeeCount || 1,
          myCampus: userCampus,
          isConfirmedByMe: true,
          url: data.url || data.link || data.sourceUrl || data.ticketUrl || undefined,
          sourceUrl: data.sourceUrl || data.url || undefined,
        };
      });

      onUpdate(planned);
    },
    (err) => {
      console.warn('Error fetching my planned events from Zaguán:', err);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Carga eventos populares activos de Zaguán para mostrar como sugerencia si aún no tiene planeados
 */
export async function fetchPopularZaguanEvents(userCampus: CampusId = 'fuentenueva'): Promise<PlannedEvent[]> {
  try {
    const q = query(
      collection(firestore, 'events'),
      where('status', '==', 'active'),
      limit(6)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => {
      const data = doc.data();
      const { dateFormatted, time } = formatEventDateTime(data.dateTime);

      return {
        id: doc.id,
        zaguanId: doc.id,
        title: data.name || data.title || 'Evento Zaguán',
        category: data.category || 'Destacado',
        dateFormatted,
        time,
        location: data.locationName || 'Ciudad',
        venueName: data.locationName || 'Lugar por confirmar',
        price: data.isFree ? 'Gratis' : (data.price || undefined),
        attendingCampusDucks: Math.max(1, data.attendeeCount || 0),
        myCampus: userCampus,
        isConfirmedByMe: false,
        url: data.url || data.link || data.sourceUrl || data.ticketUrl || undefined,
        sourceUrl: data.sourceUrl || data.url || undefined,
      };
    });
  } catch (err) {
    console.warn('Error fetching popular events:', err);
    return [];
  }
}
