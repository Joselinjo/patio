import { Platform, Share, Alert } from 'react-native';
import { PlannedEvent, BurstPost } from '../types';
import { firestore } from '../config/firebaseSetup';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { joinPlanByInvitationCode, getLocalCreatedPlansSync } from './localPlansService';
import { INITIAL_PATIO_PLANS } from '../constants/initialPosts';
import { INITIAL_PLANNED_EVENTS } from '../constants/plannedEvents';
import { fetchZaguanEventById } from './zaguanEventsService';

const PRODUCTION_DOMAIN = 'https://zaguanpatio.com';

/**
 * Obtiene la base URL actual respetando el entorno de desarrollo web o producción
 */
export function getSmartBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    const hostname = window.location.hostname;
    // Si estamos en entorno de desarrollo local (localhost o IP de red local),
    // usar PRODUCTION_DOMAIN para que rastreadores externos como WhatsApp puedan acceder y mostrar la vista previa con imagen.
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.endsWith('.local')
    ) {
      return PRODUCTION_DOMAIN;
    }
    return window.location.origin;
  }
  return PRODUCTION_DOMAIN;
}

/**
 * Genera el Enlace Inteligente para cualquier plan o publicación de Patio
 */
export interface SmartLinkShareItem {
  id?: string;
  zaguanId?: string;
  title?: string;
  planTitle?: string;
  content?: string;
  category?: string;
  planCategory?: string;
  dateFormatted?: string;
  time?: string;
  planTime?: string;
  venueName?: string;
  location?: string;
  planLocation?: string;
  hostAlias?: string;
  authorAlias?: string;
  authorAvatarId?: string;
  faculty?: string;
  attendingCampusDucks?: number;
  attendeesCount?: number;
  invitationCode?: string;
  isPrivate?: boolean;
  smartEmbedUrl?: string;
  smartEmbedProvider?: any;
  contactMethod?: any;
  contactValue?: string;
  url?: string;
  sourceUrl?: string;
  imageUrl?: string;
}

export interface ResolveSmartLinkParams {
  code?: string | null;
  planId?: string | null;
  title?: string | null;
  when?: string | null;
  where?: string | null;
  category?: string | null;
  host?: string | null;
  avatarId?: string | null;
  faculty?: string | null;
  desc?: string | null;
  url?: string | null;
}

/**
 * Genera el Enlace Inteligente único para cualquier plan o publicación de Patio
 */
export function getSmartEventLink(item: SmartLinkShareItem): string {
  const baseUrl = getSmartBaseUrl();
  const planId = item.id || item.zaguanId || '';

  // 1. Plan privado: enlace ultra corto con código de invitación (?c=XXXX)
  if (item.isPrivate && item.invitationCode) {
    return `${baseUrl}/?c=${encodeURIComponent(item.invitationCode.trim().toUpperCase())}`;
  }

  // 2. Si tenemos ID del plan (de Patio o Zaguán), enlace ultra corto (?p=ID)
  if (planId) {
    return `${baseUrl}/?p=${encodeURIComponent(planId)}`;
  }

  // 3. Fallback solo si no hay ID ni código
  const title = (item.title || item.planTitle || item.content || '').slice(0, 50).trim();
  if (title) {
    return `${baseUrl}/?t=${encodeURIComponent(title)}`;
  }

  return baseUrl;
}

/**
 * Formato del texto para compartir con el enlace inteligente integrado
 */
export function getSmartEventShareText(item: SmartLinkShareItem): { text: string; url: string; title: string } {
  const rawTitle = item.title || item.planTitle || item.content || 'Plan en Patio';
  const displayTitle = rawTitle.replace(/^["']+|["']+$/g, '').trim();
  const url = getSmartEventLink(item);

  return {
    title: displayTitle,
    text: `Únete al plan: "${displayTitle}" en Patio`,
    url,
  };
}

/**
 * Comparte cualquier evento mediante Web Share API, Clipboard o React Native Share
 */
export async function shareSmartEvent(item: SmartLinkShareItem): Promise<void> {
  const { url, title, text } = getSmartEventShareText(item);

  if (Platform.OS === 'web') {
    // Intentar Web Share nativo (navegadores móviles y soportados)
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title,
          text: `${text}:`,
          url,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    // Copiar enlace al portapapeles si no hay Web Share
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        Alert.alert(
          'Enlace copiado',
          'El enlace del plan se ha copiado. Al pegarlo en WhatsApp o chats, se mostrará la tarjeta de vista previa con imagen.'
        );
        return;
      } catch {
        // fallback
      }
    }

    Alert.alert('Compartir plan', url);
    return;
  }

  // Plataformas nativas (iOS / Android)
  try {
    await Share.share({
      title,
      message: `${text}\n\n${url}`,
    });
  } catch (err) {
    console.warn('Error sharing smart event:', err);
  }
}

/**
 * Resuelve y descarga los datos de un plan a partir de los parámetros del enlace inteligente
 */
export async function resolveSmartEventLink(params: ResolveSmartLinkParams): Promise<{ type: 'private' | 'public'; plan: PlannedEvent } | null> {
  const code = params.code?.trim();
  const planId = params.planId?.trim();

  // 1. Si viene con código -> es un plan privado
  if (code) {
    const result = await joinPlanByInvitationCode(code, undefined, { saveLocally: false });
    if (result.success && result.plan) {
      // Si el enlace traía metadatos de título/fecha más ricos, enriquecerlos
      const enrichedPlan: PlannedEvent = {
        ...result.plan,
        title: result.plan.title !== 'Plan Privado' ? result.plan.title : (params.title || result.plan.title),
        dateFormatted: result.plan.dateFormatted !== 'Próximamente' ? result.plan.dateFormatted : (params.when || result.plan.dateFormatted),
        venueName: result.plan.venueName !== 'Granada' ? result.plan.venueName : (params.where || result.plan.venueName),
        hostAlias: result.plan.hostAlias !== 'Amigo' ? result.plan.hostAlias : (params.host || result.plan.hostAlias),
      };
      return {
        type: 'private',
        plan: enrichedPlan,
      };
    }
    // Si no se encontró en Firestore/local por código pero viene en URL:
    if (params.title) {
      const plan: PlannedEvent = {
        id: planId || `priv-${Date.now()}`,
        zaguanId: `priv-${code}`,
        title: params.title,
        content: params.desc || params.title,
        category: params.category || 'Café',
        dateFormatted: params.when || 'Próximamente',
        time: params.when || 'Próximamente',
        venueName: params.where || 'Granada',
        location: params.where || 'Granada',
        attendeesCount: 1,
        attendingCampusDucks: 1,
        myCampus: 'fuentenueva',
        isConfirmedByMe: false,
        isPrivate: true,
        invitationCode: code,
        hostAlias: params.host || 'Amigo',
        faculty: params.faculty || 'Campus Universitario',
        authorAvatarId: params.avatarId || 'pato-clasico',
      };
      return { type: 'private', plan };
    }
    return null;
  }

  // Extraer ID si planId o url es un enlace completo
  let effectivePlanId = planId;
  if (effectivePlanId && (effectivePlanId.startsWith('http://') || effectivePlanId.startsWith('https://'))) {
    const match = effectivePlanId.match(/\/(?:eventos|evento|plan|p|e)\/([^/?#&]+)/i);
    if (match) {
      effectivePlanId = match[1];
    } else {
      try {
        const parsed = new URL(effectivePlanId);
        effectivePlanId = parsed.searchParams.get('p') || parsed.searchParams.get('plan') || effectivePlanId;
      } catch {
        // mantener effectivePlanId
      }
    }
  } else if (!effectivePlanId && params.url) {
    const match = params.url.match(/\/(?:eventos|evento|plan|p|e)\/([^/?#&]+)/i);
    if (match) {
      effectivePlanId = match[1];
    }
  }

  // 2. Si viene con planId o con datos en la URL -> es un plan público
  if (effectivePlanId || params.title) {
    // Buscar bases conocidas para combinar (evitar sobreescrituras vacías)
    const baseInitialPost = INITIAL_PATIO_PLANS.find((p) => p.id === effectivePlanId);
    const baseInitialEvent = INITIAL_PLANNED_EVENTS.find((e) => e.id === effectivePlanId || e.zaguanId === effectivePlanId);
    const baseLocal = getLocalCreatedPlansSync().find((p) => p.id === effectivePlanId || p.zaguanId === effectivePlanId);

    // A. Buscar en Firestore: de forma resiliente tanto en Zaguán como en Patio
    let firestoreData: Record<string, any> | null = null;
    if (effectivePlanId) {
      // 1. Intentar resolver directamente como evento de Zaguán
      try {
        const zaguanPlan = await fetchZaguanEventById(effectivePlanId);
        if (zaguanPlan) {
          return {
            type: 'public',
            plan: {
              ...zaguanPlan,
              url: zaguanPlan.url || params.url || undefined,
              sourceUrl: zaguanPlan.sourceUrl || params.url || undefined,
            },
          };
        }
      } catch (err) {
        console.warn('Error fetching Zaguan event by ID:', err);
      }

      // 2. Si no fue encontrado en events, buscar en patioPosts
      try {
        const postRef = doc(firestore, 'patioPosts', effectivePlanId);
        const postSnap = await getDoc(postRef);
        if (postSnap.exists()) {
          firestoreData = postSnap.data();
        }
      } catch (err) {
        console.warn('Error fetching post from patioPosts:', err);
      }
    }

    // B. Reconstruir combinando con prioridad:
    // Firestore (datos en vivo) -> Base Seed / Local -> Parámetros URL enriquecidos -> Fallback razonable
    const data = firestoreData || {};
    const hasData = Boolean(firestoreData || baseInitialPost || baseInitialEvent || baseLocal || params.title || effectivePlanId);

    if (hasData) {
      const finalTitle =
        data.planTitle ||
        data.title ||
        baseInitialPost?.planTitle ||
        baseInitialEvent?.title ||
        baseLocal?.title ||
        params.title ||
        data.content ||
        baseInitialPost?.content ||
        'Plan en Patio';

      const finalWhen =
        data.planTime ||
        data.dateFormatted ||
        data.time ||
        baseInitialPost?.planTime ||
        baseInitialEvent?.dateFormatted ||
        baseInitialEvent?.time ||
        baseLocal?.dateFormatted ||
        baseLocal?.time ||
        params.when ||
        'Próximamente';

      const finalWhere =
        data.planLocation ||
        data.venueName ||
        data.location ||
        baseInitialPost?.planLocation ||
        baseInitialEvent?.venueName ||
        baseInitialEvent?.location ||
        baseLocal?.venueName ||
        baseLocal?.location ||
        params.where ||
        'Granada';

      const finalCategory =
        data.planCategory ||
        data.category ||
        baseInitialPost?.planCategory ||
        baseInitialEvent?.category ||
        baseLocal?.category ||
        params.category ||
        'General';

      const isFromPatio = Boolean(
        data.isPatioPlan ||
        data.isCreatedByMe ||
        baseInitialPost ||
        (data.id && (data.id.startsWith('pe-user-') || data.id.startsWith('post-') || data.id.startsWith('plan-')))
      );

      const finalHost =
        data.authorAlias ||
        data.hostAlias ||
        baseInitialPost?.authorAlias ||
        baseInitialEvent?.hostAlias ||
        baseLocal?.hostAlias ||
        params.host ||
        (isFromPatio ? 'Estudiante UGR' : '');

      const finalAvatar =
        data.authorAvatarId ||
        baseInitialPost?.authorAvatarId ||
        baseInitialEvent?.authorAvatarId ||
        baseLocal?.authorAvatarId ||
        params.avatarId ||
        'pato-clasico';

      const finalFaculty =
        data.faculty ||
        baseInitialPost?.faculty ||
        baseInitialEvent?.faculty ||
        baseLocal?.faculty ||
        params.faculty ||
        'Campus Universitario';

      const finalContent =
        data.content ||
        baseInitialPost?.content ||
        baseInitialEvent?.content ||
        baseLocal?.content ||
        params.desc ||
        finalTitle;

      const finalAttendees =
        typeof data.attendeesCount === 'number' && data.attendeesCount > 0
          ? data.attendeesCount
          : (typeof baseInitialPost?.attendeesCount === 'number'
            ? baseInitialPost.attendeesCount
            : (baseInitialEvent?.attendingCampusDucks || baseLocal?.attendingCampusDucks || 1));

      const isPrivate = Boolean(data.isPrivate || baseLocal?.isPrivate);

      const plan: PlannedEvent = {
        id: planId || baseLocal?.id || baseInitialPost?.id || baseInitialEvent?.id || `plan-${Date.now()}`,
        zaguanId: data.zaguanId || baseLocal?.zaguanId || baseInitialEvent?.zaguanId || `patio-${planId || Date.now()}`,
        title: finalTitle,
        content: finalContent,
        category: finalCategory,
        dateFormatted: finalWhen,
        time: finalWhen,
        venueName: finalWhere,
        location: finalWhere,
        attendeesCount: finalAttendees,
        attendingCampusDucks: finalAttendees,
        myCampus: data.campusId || baseInitialPost?.campusId || baseInitialEvent?.myCampus || baseLocal?.myCampus || 'fuentenueva',
        isConfirmedByMe: false,
        isPrivate,
        invitationCode: data.invitationCode || baseLocal?.invitationCode || undefined,
        hostAlias: finalHost,
        authorAvatarId: finalAvatar,
        faculty: finalFaculty,
        smartEmbedUrl: data.smartEmbedUrl || baseInitialPost?.smartEmbedUrl || baseLocal?.smartEmbedUrl || undefined,
        smartEmbedProvider: data.smartEmbedProvider || baseInitialPost?.smartEmbedProvider || baseLocal?.smartEmbedProvider || undefined,
        contactMethod: data.contactMethod || baseInitialPost?.contactMethod || baseLocal?.contactMethod || undefined,
        contactValue: data.contactValue || baseInitialPost?.contactValue || baseLocal?.contactValue || undefined,
        url: data.url || data.sourceUrl || baseInitialEvent?.url || baseInitialEvent?.sourceUrl || baseLocal?.url || params.url || undefined,
        sourceUrl: data.sourceUrl || data.url || baseInitialEvent?.sourceUrl || baseInitialEvent?.url || baseLocal?.sourceUrl || params.url || undefined,
        imageUrl: data.imageUrl || data.photoUrl || baseInitialEvent?.imageUrl || baseLocal?.imageUrl || undefined,
        isPatioPlan: isFromPatio,
      };

      return { type: isPrivate ? 'private' : 'public', plan };
    }
  }

  return null;
}
