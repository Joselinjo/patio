export const THEME = {
  colors: {
    // Brand Colors (Hermana de Zaguán)
    primary: '#A71930',        // Rojo Granada / Patio
    primaryHover: '#8E1528',
    primaryLight: '#FDF2F4',   // Fondo sutil para badges/pills activas
    primarySoft: '#F8D7DC',

    // Pato Accent & Gamification
    duckAmber: '#F59E0B',      // Pico / detalles / destacados
    duckYellow: '#FBBF24',

    // Neutrals & Surfaces (iOS Human Interface clean aesthetic)
    background: '#F8FAFC',    // Slate claro
    card: '#FFFFFF',
    cardElevated: '#FFFFFF',
    text: '#0F172A',          // Titulares y texto principal
    textSecondary: '#475569', // Metadatos, fechas, facultades
    textMuted: '#94A3B8',     // Placeholders y datos deshabilitados
    border: '#E2E8F0',
    borderSubtle: '#F1F5F9',

    // Actions & Feedback
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    white: '#FFFFFF',
    transparent: 'transparent',

    // Facultades / Campus Badges (Identidad de Patio)
    campuses: {
      fuentenueva: '#2563EB', // Ciencias, Caminos (Azul)
      cartuja: '#7C3AED',     // Psicología, Deporte, Filosofía (Morado)
      centro: '#D97706',      // Derecho, Traducción (Ámbar / Terracota)
      pts: '#059669',         // Medicina, Farmacia (Esmeralda)
      aynas: '#DB2777',       // Bellas Artes, Arquitectura (Rosa)
      jovenes_prof: '#0284C7', // Jóvenes Profesionales (Azul Ejecutivo/Tech)
      fp: '#0D9488',           // Formación Profesional (Teal / Técnico)
      ciudad: '#EA580C',       // Granada Ciudad / Ocio (Naranja Granada)
      general: '#A71930',     // Toda Granada / Patio General
    }
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 40,
  },

  radius: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 20,
    xl: 28,
    full: 9999,
  },

  shadows: {
    subtle: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 1,
    },
    soft: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 3,
    },
    medium: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 20,
      elevation: 6,
    },
  },
};

export type ThemeType = typeof THEME;
