import { Library, LibraryOccupancyStatus } from '../types';

export const UGR_LIBRARIES: Library[] = [
  {
    id: 'san-jeronimo',
    name: 'Hospital Real • San Jerónimo',
    shortName: 'San Jerónimo',
    campusId: 'centro',
    location: 'C/ Rector López Argüeta',
    capacity: 450,
    occupancyPercent: 88,
    ducksCount: 38,
    status: 'high',
    hours: '08:30 — 21:30',
    lastUpdated: 'Hace 3 min',
  },
  {
    id: 'ciencias-fuentenueva',
    name: 'Biblioteca de Ciencias',
    shortName: 'Ciencias',
    campusId: 'fuentenueva',
    location: 'Campus Fuentenueva, Severo Ochoa',
    capacity: 620,
    occupancyPercent: 72,
    ducksCount: 45,
    status: 'medium',
    hours: '08:30 — 22:00',
    lastUpdated: 'Hace 5 min',
  },
  {
    id: 'biosanitaria-pts',
    name: 'Biblioteca Biosanitaria',
    shortName: 'Biosanitaria PTS',
    campusId: 'pts',
    location: 'Avda. de la Investigación (PTS)',
    capacity: 500,
    occupancyPercent: 94,
    ducksCount: 41,
    status: 'full',
    hours: '08:00 — 22:00',
    lastUpdated: 'Hace 1 min',
  },
  {
    id: 'filosofia-cartuja',
    name: 'Filosofía y Letras',
    shortName: 'Cartuja Letras',
    campusId: 'cartuja',
    location: 'Campus Universitario de Cartuja',
    capacity: 480,
    occupancyPercent: 46,
    ducksCount: 22,
    status: 'low',
    hours: '08:30 — 20:30',
    lastUpdated: 'Hace 8 min',
  },
  {
    id: 'etsiit-aynadamar',
    name: 'E.T.S. de Ingenierías Informática y Telecomunicación',
    shortName: 'ETSIIT',
    campusId: 'aynadamar',
    location: 'C/ Periodista Daniel Saucedo',
    capacity: 320,
    occupancyPercent: 65,
    ducksCount: 19,
    status: 'medium',
    hours: '08:30 — 21:00',
    lastUpdated: 'Hace 6 min',
  },
  {
    id: 'derecho-centro',
    name: 'Facultad de Derecho',
    shortName: 'Derecho',
    campusId: 'centro',
    location: 'Plaza de la Universidad',
    capacity: 380,
    occupancyPercent: 54,
    ducksCount: 17,
    status: 'medium',
    hours: '08:30 — 21:00',
    lastUpdated: 'Hace 7 min',
  },
];

export function getStatusDetails(status: LibraryOccupancyStatus): {
  label: string;
  color: string;
  dotColor: string;
  bgColor: string;
} {
  switch (status) {
    case 'low':
      return {
        label: 'Plazas libres',
        color: '#047857',
        dotColor: '#10B981',
        bgColor: '#ECFDF5',
      };
    case 'medium':
      return {
        label: 'Ocupación media',
        color: '#B45309',
        dotColor: '#F59E0B',
        bgColor: '#FFFBEB',
      };
    case 'high':
      return {
        label: 'Casi completa',
        color: '#BE123C',
        dotColor: '#F43F5E',
        bgColor: '#FFF1F2',
      };
    case 'full':
      return {
        label: 'Aforo completo',
        color: '#881337',
        dotColor: '#E11D48',
        bgColor: '#FFE4E6',
      };
  }
}

export function getTotalDucksInLibraries(libraries: Library[]): number {
  return libraries.reduce((acc, lib) => acc + lib.ducksCount, 0);
}
