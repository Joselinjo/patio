/**
 * seed-patio-posts.js
 * Inserta publicaciones reales e informales en Cloud Firestore (db 'zaguan', colección 'patioPosts')
 * simulando actividad viva de estudiantes de la UGR en Granada con lenguaje natural, jerga y encuestas.
 */

const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('/Users/joselinjo/Documents/zaguan/serviceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = getFirestore('zaguan');

const SEED_POSTS = [
  {
    id: 'post-cartuja-u3',
    authorAlias: 'marquitos.gr',
    authorAvatarId: 'pato-fiestero',
    campusId: 'cartuja',
    faculty: 'Facultad de Filosofía y Letras',
    content: 'illo el U3 venía petaisimo en triunfo y no ha parao... me he tenio q subir la cuesta a pata a 28 grados viva graná viva la ugr 💀😭',
    bgTheme: 'purple',
    poll: {
      question: 'como subis a cartuja habitualmente?',
      options: [
        { id: 'opt-bus', text: 'U3 / U1 rezando pa entrar', votes: 184 },
        { id: 'opt-pata', text: 'A pata sufriendo la cuesta', votes: 92 },
        { id: 'opt-moto', text: 'Moto / coche con compas', votes: 34 },
      ],
      totalVotes: 310,
    },
    reactions: { cuacks: 52, fire: 14, skull: 78, coffee: 18 },
    commentsCount: 29,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(), // hace 8 min
  },
  {
    id: 'post-pts-biblio',
    authorAlias: 'clauudia_pts',
    authorAvatarId: 'pato-cafetero',
    campusId: 'pts',
    faculty: 'Facultad de Medicina',
    content: 'la peña q reserva mesa en biosanitaria con una sudadera y se pira 3 horas a tomar café que clase de seres sois d verdad que no hay ni un sitio libre 🚨',
    bgTheme: 'amber',
    reactions: { cuacks: 64, fire: 41, skull: 23, coffee: 89 },
    commentsCount: 36,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 22 * 60 * 1000).toISOString(), // hace 22 min
  },
  {
    id: 'post-jueves-mae',
    authorAlias: 'danii7',
    authorAvatarId: 'pato-clasico',
    campusId: 'fuentenueva',
    faculty: 'E.T.S. de Caminos',
    content: 'pregunta seria: se sale este jueves universitario o fingimos que nos importan las entregas de la semana que viene?? 🪩🍻',
    bgTheme: 'crimson',
    poll: {
      question: 'plan de jueves noche:',
      options: [
        { id: 'j-mae', text: 'Mae / Aliatar de cabeza', votes: 215 },
        { id: 'j-pedro', text: 'Cervezas por Pedro Antonio', votes: 142 },
        { id: 'j-cueva', text: 'Encerrado estudiando (fake)', votes: 39 },
      ],
      totalVotes: 396,
    },
    reactions: { cuacks: 112, fire: 94, skull: 16, coffee: 11 },
    commentsCount: 53,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // hace 45 min
  },
  {
    id: 'post-ciencias-tortilla',
    authorAlias: 'nacho_caminos',
    authorAvatarId: 'pato-deportista',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias',
    content: 'en la cafeteria de ciencias el bocata de tortilla con tomate y jamon sigue siendo patrimonio cultural inmaterial de la humanidad lavin q bueno está',
    bgTheme: 'emerald',
    reactions: { cuacks: 83, fire: 37, skull: 5, coffee: 64 },
    commentsCount: 21,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 75 * 60 * 1000).toISOString(), // hace 1h 15m
  },
  {
    id: 'post-derecho-penal',
    authorAlias: 'pauulaa.ugr',
    authorAvatarId: 'pato-zen',
    campusId: 'centro',
    faculty: 'Facultad de Derecho',
    content: 'gente de derecho alguien tiene los apuntes limpios de penal 1 de la profe de mañana?? entro en panico xfavor un alma caritativa que no entiendo mi propia letra xd',
    bgTheme: 'blue',
    reactions: { cuacks: 39, fire: 9, skull: 47, coffee: 55 },
    commentsCount: 18,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 110 * 60 * 1000).toISOString(), // hace 1h 50m
  },
  {
    id: 'post-etsiit-wifi',
    authorAlias: 'alvaritoo_04',
    authorAvatarId: 'pato-incognito',
    campusId: 'aynadamar',
    faculty: 'ETSIIT',
    content: 'ha petao eduroam en toda la etsiit o es mi portatil?? media clase reiniciando el wifi con cara de cuadro jajajaja',
    bgTheme: 'purple',
    reactions: { cuacks: 48, fire: 19, skull: 62, coffee: 34 },
    commentsCount: 25,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 180 * 60 * 1000).toISOString(), // hace 3h
  },
  {
    id: 'post-tapas-debate',
    authorAlias: 'sofiaa_cartuja',
    authorAvatarId: 'pato-bohemio',
    campusId: 'centro',
    faculty: 'Facultad de Traducción e Interpretación',
    content: 'debate de estado: mejor calle para tapear saliendo de clase sin que te claven un ojo de la cara??',
    bgTheme: 'amber',
    poll: {
      question: 'donde se tapea mejor:',
      options: [
        { id: 't-gallas', text: 'Gonzalo Gallas (Fuentenueva)', votes: 198 },
        { id: 't-pedro', text: 'Pedro Antonio', votes: 167 },
        { id: 't-toros', text: 'Plaza de Toros', votes: 85 },
        { id: 't-realejo', text: 'Realejo / Campo del Príncipe', votes: 114 },
      ],
      totalVotes: 564,
    },
    reactions: { cuacks: 95, fire: 81, skull: 12, coffee: 28 },
    commentsCount: 47,
    reportsCount: 0,
    createdAt: new Date(Date.now() - 240 * 60 * 1000).toISOString(), // hace 4h
  },
];

async function seed() {
  console.log('🦆 Iniciando carga de ráfagas en Firestore (base de datos: zaguan, colección: patioPosts)...');
  
  const batch = db.batch();
  for (const post of SEED_POSTS) {
    const docRef = db.collection('patioPosts').doc(post.id);
    batch.set(docRef, post);
  }

  await batch.commit();
  console.log(`✅ ¡Se han insertado ${SEED_POSTS.length} publicaciones con éxito en Firestore!`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Error al insertar posts:', err);
  process.exit(1);
});
