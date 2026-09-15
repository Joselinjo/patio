import { SmartEmbedProvider } from '../types';

export interface SmartEmbedInfo {
  provider: SmartEmbedProvider;
  name: string;
  brandColor: string;
  accentBg: string;
  icon: string;
  actionText: string;
  tag: string;
  url: string;
}

/**
 * Detecta la plataforma externa a partir de una URL
 */
export function detectSmartEmbed(rawUrl?: string): SmartEmbedInfo | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const url = rawUrl.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) return null;

  try {
    // BlaBlaCar
    if (/blablacar/i.test(url)) {
      return {
        provider: 'blablacar',
        name: 'BlaBlaCar',
        brandColor: '#00AFF5',
        accentBg: '#E0F7FF',
        icon: 'car-sport',
        actionText: 'Ver viaje en BlaBlaCar ↗',
        tag: 'Viaje / Coche',
        url,
      };
    }

    // Playtomic
    if (/playtomic/i.test(url)) {
      return {
        provider: 'playtomic',
        name: 'Playtomic',
        brandColor: '#E11D48',
        accentBg: '#FFE4E6',
        icon: 'tennisball',
        actionText: 'Unirse al partido en Playtomic ↗',
        tag: 'Pádel / Tenis',
        url,
      };
    }

    // Google Maps
    if (/maps\.google|goo\.gl|maps\.app/i.test(url)) {
      return {
        provider: 'maps',
        name: 'Google Maps',
        brandColor: '#EA4335',
        accentBg: '#FEE2E2',
        icon: 'location',
        actionText: 'Ver ubicación en Maps ↗',
        tag: 'Punto de Encuentro',
        url,
      };
    }

    // Fourvenues
    if (/fourvenues/i.test(url)) {
      return {
        provider: 'fourvenues',
        name: 'Fourvenues',
        brandColor: '#7C3AED',
        accentBg: '#F5F3FF',
        icon: 'ticket',
        actionText: 'Ver entradas en Fourvenues ↗',
        tag: 'Fiesta / Entrada',
        url,
      };
    }

    // Zaguán
    if (/zaguan/i.test(url)) {
      return {
        provider: 'zaguan',
        name: 'Zaguán',
        brandColor: '#D97706',
        accentBg: '#FEF3C7',
        icon: 'sparkles',
        actionText: 'Ver evento en Zaguán ↗',
        tag: 'Evento Universitario',
        url,
      };
    }

    // Wuolah
    if (/wuolah/i.test(url)) {
      return {
        provider: 'wuolah',
        name: 'Wuolah',
        brandColor: '#2563EB',
        accentBg: '#DBEAFE',
        icon: 'document-text',
        actionText: 'Descargar apuntes en Wuolah ↗',
        tag: 'Apuntes / Estudio',
        url,
      };
    }

    // Strava
    if (/strava/i.test(url)) {
      return {
        provider: 'strava',
        name: 'Strava',
        brandColor: '#FC4C02',
        accentBg: '#FFEDD5',
        icon: 'bicycle',
        actionText: 'Ver ruta en Strava ↗',
        tag: 'Ruta / Deporte',
        url,
      };
    }

    // Instagram (Cartel oficial / Post del evento)
    if (/instagram\.com|instagr\.am/i.test(url)) {
      return {
        provider: 'instagram',
        name: 'Instagram',
        brandColor: '#E1306C',
        accentBg: '#FDF2F8',
        icon: 'logo-instagram',
        actionText: 'Ver cartel en Instagram ↗',
        tag: 'Cartel Oficial',
        url,
      };
    }

    // Enlace Web Genérico
    return {
      provider: 'generic',
      name: 'Enlace Externo',
      brandColor: '#475569',
      accentBg: '#F1F5F9',
      icon: 'open-outline',
      actionText: 'Abrir enlace oficial ↗',
      tag: 'Enlace Web',
      url,
    };
  } catch {
    return null;
  }
}

/**
 * Genera un enlace directo a WhatsApp con mensaje contextual
 */
export function getWhatsAppLink(phone: string, planTitle?: string): string {
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  // Si tiene 9 dígitos (móvil español estándar), añadir prefijo 34
  const fullPhone = cleanPhone.length === 9 ? `34${cleanPhone}` : cleanPhone;
  const message = planTitle
    ? `¡Hola! Te escribo desde Patio por tu plan: "${planTitle}" 🦆`
    : `¡Hola! Te escribo desde Patio por tu plan en el campus 🦆`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Genera el enlace al perfil de Instagram
 */
export function getInstagramLink(handle: string): string {
  const cleanHandle = handle.replace(/[^a-zA-Z0-9._]/g, '');
  return `https://instagram.com/${cleanHandle}`;
}
