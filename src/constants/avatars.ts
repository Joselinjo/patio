import { DuckAvatar } from '../types';

export const DUCK_AVATARS: DuckAvatar[] = [
  {
    id: 'pato-incognito',
    name: 'Pato Incógnito',
    emoji: '🕵️‍♂️',
    tagline: 'Sabe todo lo que pasa antes que nadie',
    bgColor: '#1E293B',
    accentColor: '#F59E0B',
  },
  {
    id: 'pato-academico',
    name: 'Pato Académico',
    emoji: '🎓',
    tagline: 'Sobreviviendo a base de apuntes de Wuolah',
    bgColor: '#1E3A8A',
    accentColor: '#60A5FA',
  },
  {
    id: 'pato-cafetero',
    name: 'Pato Cafetero',
    emoji: '☕',
    tagline: 'Tres cafés con leche antes de las 10:00',
    bgColor: '#78350F',
    accentColor: '#FBBF24',
  },
  {
    id: 'pato-fiestero',
    name: 'Pato Nocturno',
    emoji: '🪩',
    tagline: 'Los jueves universitarios son sagrados',
    bgColor: '#4C1D95',
    accentColor: '#C084FC',
  },
  {
    id: 'pato-zen',
    name: 'Pato Zen',
    emoji: '🧘',
    tagline: 'Paz mental frente a la convocatoria de julio',
    bgColor: '#064E3B',
    accentColor: '#34D399',
  },
  {
    id: 'pato-artista',
    name: 'Pato Bohemio',
    emoji: '🎨',
    tagline: 'Viviendo entre el Realejo y Bellas Artes',
    bgColor: '#831843',
    accentColor: '#F472B6',
  },
  {
    id: 'pato-deportista',
    name: 'Pato Fuentenueva',
    emoji: '🏃',
    tagline: 'Corriendo por los paseíllos universitarios',
    bgColor: '#0F766E',
    accentColor: '#2DD4BF',
  },
  {
    id: 'pato-clasico',
    name: 'Pato Original',
    emoji: '🦆',
    tagline: 'El guardián auténtico del Patio',
    bgColor: '#A71930',
    accentColor: '#F59E0B',
  },
];

const ADJECTIVES = [
  'Granadino', 'Silencioso', 'Nocturno', 'Madrugador', 'Curioso',
  'Filosófico', 'Tapeador', 'Universitario', 'Astuto', 'Misterioso',
  'Perezoso', 'Despierto', 'Bohemio', 'Gamberro', 'Albaicinero'
];

const NOUNS = [
  'Pato', 'Patito', 'Cuack', 'Pateador', 'Guardián',
  'Paseante', 'Espía', 'Estudiante', 'Fogonero', 'Vecino'
];

export function generateRandomAlias(): string {
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${noun}${adj}${num}`;
}
