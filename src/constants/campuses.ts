import { Campus } from '../types';
import { THEME } from '../theme/theme';

export const CAMPUSES: Campus[] = [
  {
    id: 'fuentenueva',
    name: 'Campus Fuentenueva',
    shortName: 'Fuentenueva',
    campusName: 'Campus Fuentenueva',
    subtitle: 'Ciencias e Ingenierías',
    logo: require('../../assets/ciencias.png'),
    color: THEME.colors.campuses.fuentenueva,
  },
  {
    id: 'cartuja',
    name: 'Campus Cartuja',
    shortName: 'Cartuja',
    campusName: 'Campus Cartuja',
    subtitle: 'Humanidades y CC.Sociales',
    logo: require('../../assets/letras.png'),
    color: THEME.colors.campuses.cartuja,
  },
  {
    id: 'centro',
    name: 'Campus Centro',
    shortName: 'Centro',
    campusName: 'Campus Centro',
    subtitle: 'Jurídico y Urbano',
    logo: require('../../assets/derecho.png'),
    color: THEME.colors.campuses.centro,
  },
  {
    id: 'pts',
    name: 'Campus PTS',
    shortName: 'PTS',
    campusName: 'Campus PTS',
    subtitle: 'Salud y Biomedicina',
    logo: require('../../assets/medicina.jpg'),
    color: THEME.colors.campuses.pts,
  },
  {
    id: 'aynadamar',
    name: 'Campus Aynadamar',
    shortName: 'Aynadamar',
    campusName: 'Campus Aynadamar',
    subtitle: 'Tecnología y Arte',
    logo: require('../../assets/etsiit.png'),
    color: THEME.colors.campuses.aynas,
  },
];
