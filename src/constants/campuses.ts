import { Campus } from '../types';
import { THEME } from '../theme/theme';

export const CAMPUSES: Campus[] = [
  {
    id: 'fuentenueva',
    name: 'Fuentenueva',
    subtitle: 'Ciencias e Ingenierías',
    color: THEME.colors.campuses.fuentenueva,
    faculties: [
      'Facultad de Ciencias',
      'E.T.S. de Ingeniería de Caminos, Canales y Puertos',
      'E.T.S. de Ingeniería de Edificación',
    ],
  },
  {
    id: 'cartuja',
    name: 'Cartuja',
    subtitle: 'Humanidades y CC. Sociales',
    color: THEME.colors.campuses.cartuja,
    faculties: [
      'Facultad de Psicología',
      'Facultad de Filosofía y Letras',
      'Facultad de CC. Económicas y Empresariales',
      'Facultad de CC. de la Educación',
      'Facultad de CC. de la Actividad Física y del Deporte',
      'Facultad de Farmacia (Cartuja)',
    ],
  },
  {
    id: 'centro',
    name: 'Centro',
    subtitle: 'Jurídico y Urbano',
    color: THEME.colors.campuses.centro,
    faculties: [
      'Facultad de Derecho',
      'Facultad de Traducción e Interpretación',
      'Facultad de Trabajo Social',
      'Facultad of Ciencias Políticas y Sociología',
    ],
  },
  {
    id: 'pts',
    name: 'PTS',
    subtitle: 'Salud y Biomedicina',
    color: THEME.colors.campuses.pts,
    faculties: [
      'Facultad de Medicina',
      'Facultad de CC. de la Salud (Enfermería, Fisioterapia)',
    ],
  },
  {
    id: 'aynadamar',
    name: 'Aynadamar',
    subtitle: 'Tecnología y Arte',
    color: THEME.colors.campuses.aynas,
    faculties: [
      'E.T.S. de Ingenierías Informática y de Telecomunicación (ETSIIT)',
      'Facultad de Bellas Artes',
    ],
  },
];
