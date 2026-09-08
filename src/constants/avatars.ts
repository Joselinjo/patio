import { DuckAvatar } from '../types';

export const DUCK_AVATARS: DuckAvatar[] = [
  {
    id: 'pato-clasico',
    name: 'Pato Original',
    emoji: '🦆',
    tagline: 'El guardián auténtico del Patio',
    bgColor: '#A71930',
    accentColor: '#FBBF24',
  },
  {
    id: 'pato-incognito',
    name: 'Pato Incógnito',
    emoji: '🕵️‍♂️',
    tagline: 'Se entera de todo antes que nadie',
    bgColor: '#1E293B',
    accentColor: '#F59E0B',
  },
  {
    id: 'pato-fiestero',
    name: 'Pato Nocturno',
    emoji: '🪩',
    tagline: 'Los jueves universitarios no se negocian',
    bgColor: '#6D28D9',
    accentColor: '#C084FC',
  },
  {
    id: 'pato-cafetero',
    name: 'Pato Cafetero',
    emoji: '☕',
    tagline: 'Tres cafés con leche antes de las 10:00',
    bgColor: '#92400E',
    accentColor: '#FDE68A',
  },
  {
    id: 'pato-academico',
    name: 'Pato Académico',
    emoji: '🎓',
    tagline: 'Sobreviviendo a base de apuntes limpios',
    bgColor: '#1D4ED8',
    accentColor: '#93C5FD',
  },
  {
    id: 'pato-zen',
    name: 'Pato Zen',
    emoji: '🧘',
    tagline: 'Tranquilidad frente a los exámenes',
    bgColor: '#065F46',
    accentColor: '#6EE7B7',
  },
  {
    id: 'pato-bohemio',
    name: 'Pato Bohemio',
    emoji: '🎨',
    tagline: 'Viviendo entre Bellas Artes y el Realejo',
    bgColor: '#9D174D',
    accentColor: '#F472B6',
  },
  {
    id: 'pato-deportista',
    name: 'Pato Runner',
    emoji: '🏃',
    tagline: 'Paseíllos universitarios a toda velocidad',
    bgColor: '#0F766E',
    accentColor: '#5EEAD4',
  },
];

const NOUNS = ['Pato', 'Patito', 'Cuack', 'Pateador', 'Guardián', 'Paseante'];
const ADJECTIVES = ['Cartuja', 'Fuentenueva', 'PTS', 'Centro', 'ETSIIT', 'Nocturno', 'Cafetero', 'Granadino'];

export function generateRandomAlias(): string {
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${n}_${a}${num}`;
}
