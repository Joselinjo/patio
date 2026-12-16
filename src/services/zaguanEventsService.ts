import {
  collection,
  limit,
  query,
  where,
  onSnapshot,
  getDocs,
  doc,
  getDoc,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';
import { PlannedEvent, CampusId } from '../types';
import { INITIAL_PLANNED_EVENTS } from '../constants/plannedEvents';

// Caché en memoria para resolver instantáneamente eventos ya cargados en la sesión
const zaguanEventsCache = new Map<string, PlannedEvent>();

/**
 * Parsea con seguridad la fecha de un evento desde Firestore, soportando:
 * - Instancias de Timestamp (con .toDate())
 * - Objetos serializados con _seconds o seconds
 * - Cadenas ISO o numéricas
 */
export function parseEventDate(data: any): Date | null {
  if (!data) return null;
  const candidate = data.dateTime ?? data.startDate ?? data.date ?? data.endDate;
  if (!candidate) return null;

  try {
    if (typeof candidate.toDate === 'function') {
      const d = candidate.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    if (typeof candidate === 'object' && ('_seconds' in candidate || 'seconds' in candidate)) {
      const secs = candidate._seconds ?? candidate.seconds;
      const d = new Date(secs * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(candidate);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/**
 * Detecta si un evento ha sido marcado como cancelado, borrado o no activo en Zaguán
 */
export function isEventCancelledOrDeleted(data: any): boolean {
  if (!data) return true;
  if (data.deleted === true || data.isDeleted === true) return true;
  if (data.cancelled === true || data.isCancelled === true) return true;
  if (data.status && typeof data.status === 'string') {
    const s = data.status.toLowerCase().trim();
    if (s === 'cancelled' || s === 'cancelado' || s === 'deleted' || s === 'borrado' || s === 'inactive' || s === 'inactivo') {
      return true;
    }
  }

  const title = (data.name || data.title || '').toLowerCase();
  if (
    title.includes('[cancelado]') ||
    title.includes('[borrado]') ||
    title.includes('[cancel') ||
    title.includes('[eliminado]')
  ) {
    return true;
  }

  return false;
}

/**
 * Detecta si el evento es una exposición o programa temporal que se extiende "Hasta el..."
 */
export function detectIsUntilEvent(data: any): { isUntil: boolean; untilDate?: Date } {
  if (!data) return { isUntil: false };

  const desc = data.description || '';
  const match = desc.match(/\[EXPO_FIN:\s*([^\]]+)\]/i);
  if (match && match[1]) {
    const parsed = new Date(match[1].trim());
    if (!isNaN(parsed.getTime())) {
      return { isUntil: true, untilDate: parsed };
    }
    return { isUntil: true };
  }

  if (data.isExhibition || data.isUntil) {
    return { isUntil: true };
  }

  return { isUntil: false };
}

/**
 * Comprueba si la fecha del evento ya ha pasado
 */
export function isEventPast(eventDate: Date, endDateCandidate?: any): boolean {
  let comp = eventDate;
  if (endDateCandidate) {
    const parsedEnd = parseEventDate({ dateTime: endDateCandidate });
    if (parsedEnd) comp = parsedEnd;
  }

  const now = new Date();
  // Inicio del día de hoy a las 00:00:00 (hora local)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return comp.getTime() < startOfToday.getTime();
}

/**
 * Formatea la fecha y hora de forma amigable en español.
 * Evita horas falsas de medianoche UTC (como 02:00 en España) y formatea "Hasta el..."
 */
export function formatEventDateTime(
  candidate?: any,
  isUntil: boolean = false
): { dateFormatted: string; time: string; rawDate?: Date } {
  const d = candidate instanceof Date ? candidate : parseEventDate({ dateTime: candidate });
  if (!d) return { dateFormatted: 'Próximamente', time: '' };

  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    d.getDate() === tomorrow.getDate() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getFullYear() === tomorrow.getFullYear();

  let dateFormatted: string;
  if (isToday) {
    dateFormatted = isUntil ? 'Hasta hoy' : 'Hoy';
  } else if (isTomorrow) {
    dateFormatted = isUntil ? 'Hasta mañana' : 'Mañana';
  } else {
    const day = d.getDate();
    const month = new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(d).replace('.', '');

    if (isUntil) {
      dateFormatted = `Hasta el ${day} de ${month}`;
    } else {
      const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(d);
      const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
      dateFormatted = `${capWeekday}, ${day} ${month}`;
    }
  }

  // IMPORTANTE: Detectar si es fecha pura sin hora (como 00:00:00Z en Firestore)
  // En España (UTC+2), UTC 00:00:00 produce getHours() === 2 en el navegador.
  // Si las horas y minutos UTC son 00:00, o si es un evento "Hasta el...", NO se muestra hora.
  const isDateOnly = (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) || isUntil;

  let timeStr = '';
  if (!isDateOnly) {
    timeStr = new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  }

  return {
    dateFormatted,
    time: timeStr,
    rawDate: d,
  };
}

/**
 * Obtiene TODOS los eventos disponibles en Zaguán:
 * - Filtra borrados y cancelados
 * - Filtra eventos que ya hayan pasado (anteriores a hoy)
 * - Identifica eventos temporales de tipo "Hasta el X"
 * - Corrige horas falsas de medianoche UTC
 * - Ordena cronológicamente desde el más cercano en adelante
 */
export async function fetchAllZaguanEvents(
  userCampus: CampusId = 'all',
  currentUserId?: string
): Promise<PlannedEvent[]> {
  try {
    const q = collection(firestore, 'events');
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return INITIAL_PLANNED_EVENTS;
    }

    const validEvents: (PlannedEvent & { rawDate: Date })[] = [];

    snapshot.docs.forEach((doc) => {
      const data = doc.data();

      // 1. Descartar si está cancelado o borrado
      if (isEventCancelledOrDeleted(data)) {
        return;
      }

      // 2. Extraer y validar fecha
      const parsedDate = parseEventDate(data);
      if (!parsedDate) {
        return;
      }

      // 3. Detectar si es un evento "Hasta el..." (ej: EXPO_FIN en descripción)
      const { isUntil, untilDate } = detectIsUntilEvent(data);
      const targetDate = (isUntil && untilDate) ? untilDate : parsedDate;

      // 4. Descartar si ya pasó (anterior a hoy)
      if (isEventPast(targetDate, data.endDate)) {
        return;
      }

      const { dateFormatted, time } = formatEventDateTime(targetDate, isUntil);
      const isConfirmed = Boolean(
        currentUserId &&
        Array.isArray(data.attendeeIds) &&
        data.attendeeIds.includes(currentUserId)
      );

      const attendeeCount = Math.max(1, data.attendeeCount || (data.attendeeIds?.length ?? 1));

      let fomoBadge: string | undefined = undefined;

      // Extraer imagen con prioridad en photoUrl de Zaguán
      const imageUrl = data.photoUrl || data.imageUrl || data.image || data.bannerUrl || undefined;

      // Extraer enlace web oficial del evento (incluso si está embebido en la descripción)
      let eventUrl = data.url || data.link || data.sourceUrl || data.ticketUrl;
      if (!eventUrl && data.description) {
        const urlMatch = data.description.match(/https?:\/\/[^\s\n\r\)]+/);
        if (urlMatch) {
          eventUrl = urlMatch[0];
        }
      }

      validEvents.push({
        id: doc.id,
        zaguanId: doc.id,
        title: data.name || data.title || 'Evento Zaguán',
        category: data.category || 'Cultura',
        dateFormatted,
        time,
        location: data.locationName || data.location || 'Granada',
        venueName: data.locationName || 'Granada',
        price: data.isFree ? 'Gratis' : (data.price ? `${data.price}` : 'Consultar'),
        attendeesCount: attendeeCount,
        attendingCampusDucks: attendeeCount,
        myCampus: 'all',
        isConfirmedByMe: isConfirmed,
        fomoBadge,
        url: eventUrl || undefined,
        sourceUrl: eventUrl || undefined,
        imageUrl,
        rawDate: targetDate,
        isUntilDate: isUntil,
      });
    });

    // 5. Ordenar cronológicamente (el evento más cercano primero)
    validEvents.sort((a, b) => a.rawDate.getTime() - b.rawDate.getTime());

    validEvents.forEach((ev) => {
      zaguanEventsCache.set(ev.id, ev);
      if (ev.zaguanId) zaguanEventsCache.set(ev.zaguanId, ev);
    });

    return validEvents.length > 0 ? validEvents : INITIAL_PLANNED_EVENTS;
  } catch (err) {
    console.warn('Error fetching all Zaguan events:', err);
    return INITIAL_PLANNED_EVENTS;
  }
}

/**
 * Alias retrocompatible para obtener todos los eventos de Zaguán
 */
export const fetchPopularZaguanEvents = fetchAllZaguanEvents;

/**
 * Escucha en tiempo real los eventos a los que asiste el usuario autenticado en Zaguán
 * (filtrando también los que hayan sido cancelados o hayan pasado)
 */
export function subscribeToMyPlannedEvents(
  userId: string,
  userCampus: CampusId = 'all',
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
      const validEvents: (PlannedEvent & { rawDate: Date })[] = [];

      snapshot.docs.forEach((doc) => {
        const data = doc.data();

        if (isEventCancelledOrDeleted(data)) return;

        const parsedDate = parseEventDate(data);
        if (!parsedDate) return;

        const { isUntil, untilDate } = detectIsUntilEvent(data);
        const targetDate = (isUntil && untilDate) ? untilDate : parsedDate;

        if (isEventPast(targetDate, data.endDate)) return;

        const { dateFormatted, time } = formatEventDateTime(targetDate, isUntil);
        const imageUrl = data.photoUrl || data.imageUrl || data.image || data.bannerUrl || undefined;

        let eventUrl = data.url || data.link || data.sourceUrl || data.ticketUrl;
        if (!eventUrl && data.description) {
          const urlMatch = data.description.match(/https?:\/\/[^\s\n\r\)]+/);
          if (urlMatch) {
            eventUrl = urlMatch[0];
          }
        }

        validEvents.push({
          id: doc.id,
          zaguanId: doc.id,
          title: data.name || data.title || 'Evento Zaguán',
          category: data.category || 'Cultura',
          dateFormatted,
          time,
          location: data.locationName || 'Ciudad',
          venueName: data.locationName || 'Lugar por confirmar',
          price: data.isFree ? 'Gratis' : (data.price ? `${data.price}` : 'Consultar'),
          attendeesCount: Math.max(1, data.attendeeCount || (data.attendeeIds?.length ?? 1)),
          attendingCampusDucks: Math.max(1, data.attendeeCount || (data.attendeeIds?.length ?? 1)),
          myCampus: 'all',
          isConfirmedByMe: true,
          url: eventUrl || undefined,
          sourceUrl: eventUrl || undefined,
          imageUrl,
          rawDate: targetDate,
          isUntilDate: isUntil,
        });
      });

      validEvents.sort((a, b) => a.rawDate.getTime() - b.rawDate.getTime());
      onUpdate(validEvents);
    },
    (err) => {
      console.warn('Error fetching my planned events from Zaguán:', err);
      if (onError) onError(err);
    }
  );

  return unsubscribe;
}

/**
 * Obtiene la URL web externa asociada a un evento (entradas oficiales, info universitaria, etc.).
 * Si no existe una URL real válida o si contiene zaguan.es, retorna null.
 * (zaguan.es NO EXISTE, por lo que nunca se usa como fallback).
 */
export function getEventWebUrl(event?: { url?: string; sourceUrl?: string; zaguanId?: string } | null): string | null {
  if (!event) return null;

  // Solo se aceptan enlaces http(s) bien formados. Una lista blanca de protocolos
  // evita trucos como 'java\tscript:', 'data:' o 'vbscript:'.
  const isInvalidUrl = (url?: string | null) => {
    if (!url || typeof url !== 'string') return true;
    const trimmed = url.trim();
    if (trimmed === '' || trimmed === '#') return true;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return true;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return true;
    return parsed.hostname.toLowerCase().includes('zaguan.es'); // zaguan.es NO EXISTE
  };

  if (event.url && !isInvalidUrl(event.url)) {
    return event.url.trim();
  }

  if (event.sourceUrl && !isInvalidUrl(event.sourceUrl)) {
    return event.sourceUrl.trim();
  }

  return null;
}

/**
 * Recupera un evento específico de Zaguán por su ID directamente de Firestore
 */
export async function fetchZaguanEventById(eventId: string): Promise<PlannedEvent | null> {
  if (!eventId) return null;
  const rawId = eventId.trim();
  const cleanId = decodeURIComponent(rawId);
  const normalizedId = cleanId.replace(/^(?:zag-|patio-|event-|p-)/i, '');

  // 1. Respuesta instantánea si ya está en caché en memoria
  if (zaguanEventsCache.has(cleanId)) {
    return zaguanEventsCache.get(cleanId)!;
  }
  if (zaguanEventsCache.has(normalizedId)) {
    return zaguanEventsCache.get(normalizedId)!;
  }

  try {
    const fetchDoc = async () => {
      let snap = await getDoc(doc(firestore, 'events', cleanId));
      if (!snap.exists() && normalizedId !== cleanId) {
        snap = await getDoc(doc(firestore, 'events', normalizedId));
      }
      if (!snap.exists()) {
        const q = query(
          collection(firestore, 'events'),
          where('id', 'in', [cleanId, normalizedId]),
          limit(1)
        );
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          snap = qSnap.docs[0];
        } else {
          return null;
        }
      }
      return snap;
    };

    // Timeout de 4s para evitar bloqueos por conexión lenta de Firestore
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000));
    const snap = await Promise.race([fetchDoc(), timeout]);

    if (!snap || !snap.exists()) return null;
    const data = snap.data();
    if (isEventCancelledOrDeleted(data)) return null;

    const parsedDate = parseEventDate(data) || new Date();
    const { isUntil, untilDate } = detectIsUntilEvent(data);
    const targetDate = (isUntil && untilDate) ? untilDate : parsedDate;
    const { dateFormatted, time } = formatEventDateTime(targetDate, isUntil);

    let eventUrl = data.url || data.link || data.sourceUrl || data.ticketUrl;
    if (!eventUrl && data.description) {
      const urlMatch = data.description.match(/https?:\/\/[^\s\n\r)]+/);
      if (urlMatch) {
        eventUrl = urlMatch[0];
      }
    }

    const imageUrl = data.photoUrl || data.imageUrl || data.image || data.bannerUrl || undefined;

    const resolvedPlan: PlannedEvent = {
      id: snap.id,
      zaguanId: snap.id,
      title: data.name || data.title || 'Evento Zaguán',
      content: data.description || data.subtitle || data.name || data.title || '',
      category: data.category || 'Cultura',
      dateFormatted,
      time,
      location: data.locationName || data.location || 'Granada',
      venueName: data.locationName || 'Granada',
      attendeesCount: Math.max(1, data.attendeeCount || (data.attendeeIds?.length ?? 1)),
      attendingCampusDucks: Math.max(1, data.attendeeCount || (data.attendeeIds?.length ?? 1)),
      myCampus: 'all',
      isConfirmedByMe: false,
      url: eventUrl || undefined,
      sourceUrl: eventUrl || undefined,
      imageUrl,
      isPatioPlan: false,
    };

    zaguanEventsCache.set(snap.id, resolvedPlan);
    zaguanEventsCache.set(cleanId, resolvedPlan);
    if (normalizedId !== cleanId) {
      zaguanEventsCache.set(normalizedId, resolvedPlan);
    }

    return resolvedPlan;
  } catch (err) {
    console.warn('Error fetching Zaguan event by ID:', err);
    return null;
  }
}
