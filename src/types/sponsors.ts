import { CampusId } from './index';

export interface PatioSponsor {
  id: string;
  name: string;
  category?: string; // Ej: "Autoescuela", "Copistería", "Ocio Universitario", "Residencia"
  badgeColor?: string; // Color personalizado para la insignia
  title: string; // Titular de la oferta o reclamo
  description: string; // Descripción del servicio o promoción
  imageUrl?: string; // Cartel o imagen horizontal del negocio
  logoUrl?: string; // Logo del anunciante
  iconName?: string; // Icono Ionicons fallback si no hay logo
  ctaText: string; // Texto del botón de acción
  ctaUrl: string; // Enlace web, Instagram o WhatsApp
  targetCampuses?: CampusId[]; // Para segmentar por campus o 'all'
  active: boolean; // Si está activo actualmente
  priority?: number; // Peso para mostrar con más o menos frecuencia
}
