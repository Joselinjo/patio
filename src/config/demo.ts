/**
 * Patio está congelado como proyecto académico (versión demo).
 *
 * Con DEMO_MODE activo:
 * - No se puede iniciar sesión ni crear cuentas: cualquier acción que pediría
 *   login muestra un aviso de "demo académica" en su lugar.
 * - En web se muestra un aviso fijo arriba indicando que no es un servicio activo.
 */
export const DEMO_MODE = true;

export const DEMO_NOTICE_TEXT = 'Prototipo de Patio · Versión de demostración.';

/** Página propia con la información legal y de privacidad de la demo. */
export const DEMO_INFO_URL = '/legal.html';

/** La misma página con dominio completo, para abrirla desde la app nativa. */
export const DEMO_INFO_ABSOLUTE_URL = 'https://zaguanpatio.com/legal.html';

/** Texto para los sitios donde antes se invitaba a crear cuenta o iniciar sesión. */
export const DEMO_ACCESS_CLOSED_TEXT =
  'Prototipo: apuntarse y guardar planes todavía no está activo en esta versión de demostración.';
