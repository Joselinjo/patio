import { Linking, Platform } from 'react-native';

/**
 * Enlaces a Zaguán, la app oficial de donde salen los eventos que muestra la demo.
 * Patio no es un producto de Zaguán, pero quien quiera apuntarse de verdad a un evento
 * lo hace allí. Todos los enlaces llevan UTM para que Zaguán sepa que la visita viene de Patio.
 */
export const ZAGUAN_SITE_URL = 'https://www.zaguanapp.com';

const UTM = 'utm_source=patio&utm_medium=referral&utm_campaign=demo';

/** Portada de Zaguán. */
export const ZAGUAN_HOME_URL = `${ZAGUAN_SITE_URL}/?${UTM}`;

/** Agenda de la semana en Zaguán: destino por defecto cuando no hay un evento concreto. */
export const ZAGUAN_AGENDA_URL = `${ZAGUAN_SITE_URL}/granada/esta-semana?${UTM}`;

/** Mismo slug que usa la web de Zaguán (`zaguan-web/src/lib/public/venues.ts`). */
function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/**
 * Ficha del evento en zaguanapp.com: /granada/eventos/<nombre>-<8 primeros caracteres del id>.
 * Zaguán resuelve por ese id corto: si el nombre no cuadra redirige a la URL buena, y si el
 * evento ya no existe lleva a la agenda de la semana. Sin id de Zaguán, se abre la agenda.
 */
export function getZaguanEventUrl(event?: { zaguanId?: string | null; title?: string | null } | null): string {
  const zaguanId = event?.zaguanId?.trim();
  if (!zaguanId || zaguanId.startsWith('plan-')) return ZAGUAN_AGENDA_URL;
  const shortId = zaguanId.replace(/-/g, '').slice(0, 8).toLowerCase();
  const slug = slugify(event?.title || '') || 'evento';
  return `${ZAGUAN_SITE_URL}/granada/eventos/${slug}-${shortId}?${UTM}`;
}

/** Abre un enlace de Zaguán en una pestaña nueva (web) o en el navegador (nativo). */
export function openZaguan(url: string = ZAGUAN_HOME_URL): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener');
    return;
  }
  Linking.openURL(url).catch((err) => console.warn('No se pudo abrir Zaguán:', err));
}
