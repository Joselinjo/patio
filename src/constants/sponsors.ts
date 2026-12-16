import { PatioSponsor } from '../types/sponsors';
import { DEMO_INFO_URL } from '../config/demo';

/**
 * Tarjeta de ejemplo para enseñar cómo se verían los espacios publicitarios.
 * Patio es un proyecto académico: no hay anunciantes reales.
 */
export const PATIO_SELF_PROMO_SPONSOR: PatioSponsor = {
  id: 'example-ad-slot',
  name: 'Espacio publicitario',
  category: 'Anuncio de ejemplo',
  badgeColor: '#D97706',
  title: 'Así se vería un anuncio de un negocio de Granada',
  description:
    'Diseño de ejemplo del formato de anuncios de Patio. Es un proyecto académico: no hay anunciantes reales.',
  iconName: 'megaphone-outline',
  ctaText: 'Sobre el proyecto',
  ctaUrl: DEMO_INFO_URL,
  targetCampuses: ['all'],
  active: true,
};

/**
 * Anunciantes reales. Vacío a propósito: en la demo académica solo se muestra
 * la tarjeta de ejemplo de arriba.
 */
export const PATIO_SPONSORS: PatioSponsor[] = [];
