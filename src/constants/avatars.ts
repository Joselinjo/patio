import { DuckAvatar } from '../types';

export const DUCK_AVATARS: DuckAvatar[] = [
  {
    id: 'pato-clasico',
    name: 'Pato Original',
    iconName: 'shield-checkmark',
    tagline: 'El guardián auténtico del Patio',
    bgColor: '#7A1A24',
    accentColor: '#FBBF24',
    image: require('../../assets/ducks/pato-clasico.jpg'),
  },
  {
    id: 'pato-incognito',
    name: 'Pato Incógnito',
    iconName: 'glasses',
    tagline: 'Se entera de todo antes que nadie',
    bgColor: '#1E293B',
    accentColor: '#F59E0B',
    image: require('../../assets/ducks/pato-incognito.jpg'),
  },
  {
    id: 'pato-fiestero',
    name: 'Pato Nocturno',
    iconName: 'moon',
    tagline: 'Los jueves universitarios no se negocian',
    bgColor: '#7C3AED',
    accentColor: '#C084FC',
    image: require('../../assets/ducks/pato-fiestero.jpg'),
  },
  {
    id: 'pato-cafetero',
    name: 'Pato Cafetero',
    iconName: 'cafe',
    tagline: 'Tres cafés con leche antes de las 10:00',
    bgColor: '#78350F',
    accentColor: '#FDE68A',
    image: require('../../assets/ducks/pato-cafetero.jpg'),
  },
  {
    id: 'pato-academico',
    name: 'Pato Académico',
    iconName: 'school',
    tagline: 'Sobreviviendo a base de apuntes limpios',
    bgColor: '#1D4ED8',
    accentColor: '#93C5FD',
    image: require('../../assets/ducks/pato-academico.jpg'),
  },
  {
    id: 'pato-zen',
    name: 'Pato Zen',
    iconName: 'leaf',
    tagline: 'Tranquilidad frente a los exámenes',
    bgColor: '#047857',
    accentColor: '#6EE7B7',
    image: require('../../assets/ducks/pato-zen.jpg'),
  },
  {
    id: 'pato-bohemio',
    name: 'Pato Bohemio',
    iconName: 'color-palette',
    tagline: 'Viviendo entre Bellas Artes y el Realejo',
    bgColor: '#BE185D',
    accentColor: '#F472B6',
    image: require('../../assets/ducks/pato-bohemio.jpg'),
  },
  {
    id: 'pato-deportista',
    name: 'Pato Runner',
    iconName: 'fitness',
    tagline: 'Paseíllos universitarios a toda velocidad',
    bgColor: '#0D9488',
    accentColor: '#5EEAD4',
    image: require('../../assets/ducks/pato-deportista.jpg'),
  },
  {
    id: 'pato-dorado',
    name: 'Pato Dorado VIP',
    iconName: 'trophy',
    tagline: 'Completó todos los sellos del Pasaporte Universitario',
    bgColor: '#B45309',
    accentColor: '#FDE047',
    isExclusive: true,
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
