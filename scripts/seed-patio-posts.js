/**
 * seed-patio-posts.js
 * Inserta planes y quedadas universitarias en Cloud Firestore (db 'zaguan', colección 'patioPosts')
 * adaptado a la nueva versión de El Patio como foro de eventos por facultades.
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

const OLD_POST_IDS = [
  'post-cartuja-u3',
  'post-pts-biblio',
  'post-jueves-mae',
  'post-ciencias-tortilla',
  'post-derecho-penal',
  'post-etsiit-wifi',
  'post-tapas-debate',
];

const SEED_EVENTS = [
  {
    id: 'plan-cartuja-paella',
    authorAlias: 'marquitos.cartuja',
    authorAvatarId: 'pato-fiestero',
    campusId: 'cartuja',
    faculty: 'Facultad de Filosofía y Letras',
    planTitle: 'Picnic & Paellada en la Cuesta del Hospicio',
    planCategory: '🥪 Tapeo & Cañas',
    planLocation: 'Jardines del Triunfo / Subida a Cartuja',
    planTime: 'Este Jueves • 14:30',
    content: '¡Buenas gente! Al salir del último seminario de las dos vamos a bajar a los jardines con comida para compartir y unas cervezas antes de que empiece a apretar el calor. ¡Traed toallas de césped y buen rollo!',
    bgTheme: 'amber',
    poll: {
      question: '¿Qué lleváis para compartir?',
      options: [
        { id: 'opt-tortilla', text: 'Tortilla de patatas casera', votes: 112 },
        { id: 'opt-empanada', text: 'Empanada / picoteo Mercadona', votes: 78 },
        { id: 'opt-bebida', text: 'Bebida fresca y bolsa de hielo', votes: 143 },
      ],
      totalVotes: 333,
    },
    reactions: { cuacks: 58, fire: 34, skull: 3, coffee: 12 },
    commentsCount: 3,
    reportsCount: 0,
    attendeesCount: 38,
    createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'lucia_psico',
        authorAvatarId: 'pato-cafetero',
        faculty: 'Facultad de Psicología',
        content: '¡Contad conmigo y 3 de Psicología que salimos a las dos!',
        createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'pablo_deporte',
        authorAvatarId: 'pato-deportista',
        faculty: 'Ciencias del Deporte',
        content: 'Llevo altavoz bluetooth portátil con buena música 🎶',
        createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'claudia_letras',
        authorAvatarId: 'pato-zen',
        faculty: 'Filosofía y Letras',
        content: '¿Quedamos en la puerta de la biblio de Cartuja a las 14:15 para bajar juntos?',
        createdAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-fuentenueva-gallas',
    authorAlias: 'dani_caminos',
    authorAvatarId: 'pato-deportista',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias',
    planTitle: 'Ruta de Tapas XXL por Gonzalo Gallas',
    planCategory: '🥪 Tapeo & Cañas',
    planLocation: 'C/ Gonzalo Gallas (Punto de encuentro: Los Diamantes)',
    planTime: 'Hoy • 20:30',
    content: 'Quedada oficial post-prácticas de laboratorio de Ciencias y Caminos. Vamos a pillar mesa en terraza en Gallas para tapear fuerte y desconectar. Apuntaos abajo para calcular cuántos somos.',
    bgTheme: 'crimson',
    poll: {
      question: '¿A qué bar vamos primero?',
      options: [
        { id: 'opt-diamantes', text: 'Los Diamantes (pescaíto)', votes: 98 },
        { id: 'opt-peruano', text: 'El Peruano (tapa bestia)', votes: 135 },
        { id: 'opt-antojo', text: 'El Antojo', votes: 44 },
      ],
      totalVotes: 277,
    },
    reactions: { cuacks: 84, fire: 72, skull: 4, coffee: 16 },
    commentsCount: 3,
    reportsCount: 0,
    attendeesCount: 24,
    createdAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'marta_quimica',
        authorAvatarId: 'pato-fiestero',
        faculty: 'Facultad de Ciencias',
        content: '¡Me apunto de cabeza! Salgo del lab de analítica a las 20:15 y bajo corriendo.',
        createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'alvarito_caminos',
        authorAvatarId: 'pato-clasico',
        faculty: 'E.T.S. de Caminos',
        content: 'Guardad sitio que hoy toca celebrar que terminamos la entrega 🍻',
        createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'nacho_geo',
        authorAvatarId: 'pato-incognito',
        faculty: 'Facultad de Ciencias',
        content: 'Voto por El Peruano primero que esas hamburguesas de tapa son gloria bendita.',
        createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-pts-maraton-estudio',
    authorAlias: 'claudia_med',
    authorAvatarId: 'pato-cafetero',
    campusId: 'pts',
    faculty: 'Facultad de Medicina',
    planTitle: 'Sesión Intensiva de Casos Clínicos + Café',
    planCategory: '📚 Estudio en Grupo',
    planLocation: 'Biblioteca Biosanitaria PTS (Planta 2)',
    planTime: 'Mañana • 16:00',
    content: 'Nos juntamos en las salas de trabajo en grupo de la segunda planta para repasar anatomía y casos de simulación antes del parcial. Haremos descansos de café en la cafetería cada hora y media.',
    bgTheme: 'slate',
    poll: {
      question: '¿Cuánto tiempo le echamos?',
      options: [
        { id: 'opt-nevada', text: 'Hasta las 20:00 y caña en el Nevada', votes: 94 },
        { id: 'opt-cierre', text: 'Hasta el cierre de la biblio', votes: 51 },
        { id: 'opt-express', text: 'Solo un par de horas express', votes: 33 },
      ],
      totalVotes: 178,
    },
    reactions: { cuacks: 45, fire: 19, skull: 11, coffee: 92 },
    commentsCount: 2,
    reportsCount: 0,
    attendeesCount: 19,
    createdAt: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'sergio_farma',
        authorAvatarId: 'pato-estudioso',
        faculty: 'Facultad de Farmacia',
        content: 'Llevo flashcards de farmacología impresas para repasar en grupo.',
        createdAt: new Date(Date.now() - 50 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'elena_enfermeria',
        authorAvatarId: 'pato-zen',
        faculty: 'Ciencias de la Salud',
        content: 'Pillo una mesa grande con enchufes a las 15:45 para que quepamos todos ☕',
        createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-etsiit-hackathon-gaming',
    authorAlias: 'alvaro_etsiit',
    authorAvatarId: 'pato-incognito',
    campusId: 'aynadamar',
    faculty: 'ETSIIT',
    planTitle: 'Torneo Smash & Mini-Jam de Videojuegos',
    planCategory: '⚽ Deporte & Aire Libre',
    planLocation: 'Sala de Usos Múltiples ETSIIT (Planta -1)',
    planTime: 'Este Viernes • 17:30',
    content: 'Traemos dos Nintendo Switch con mandos para hacer torneo de Smash Bros y Mario Kart, y luego montamos equipos para una mini-jam de 3 horas con pizza comunitaria. Abierto a todos los patos ingenieros.',
    bgTheme: 'purple',
    reactions: { cuacks: 67, fire: 54, skull: 7, coffee: 38 },
    commentsCount: 3,
    reportsCount: 0,
    attendeesCount: 41,
    createdAt: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'ruben_teleco',
        authorAvatarId: 'pato-fiestero',
        faculty: 'ETSIIT',
        content: 'Llevo 4 mandos pro de GameCube y el adaptador oficial.',
        createdAt: new Date(Date.now() - 100 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'laura_info',
        authorAvatarId: 'pato-zen',
        faculty: 'ETSIIT',
        content: 'Ya reservé el proyector de la sala, se va a ver en pantalla gigante 🔥',
        createdAt: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'carlos_soft',
        authorAvatarId: 'pato-cafetero',
        faculty: 'ETSIIT',
        content: 'Yo me encargo de hacer el pedido de las pizzas familiares para las ocho y media 🍕',
        createdAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-centro-tardeo-plaza-toros',
    authorAlias: 'pau_derecho',
    authorAvatarId: 'pato-clasico',
    campusId: 'centro',
    faculty: 'Facultad de Derecho',
    planTitle: 'Tardeo & Fiesta Universitaria en Plaza de Toros',
    planCategory: '🍻 Fiesta & Noche',
    planLocation: 'Plaza de Toros (Pub D’Cuadros / Babilonia)',
    planTime: 'Este Viernes • 23:00',
    content: 'Punto de encuentro para todo el campus centro después de la semana de entregas. Entrada gratis antes de la 01:00 diciendo que venís de la UGR con código de Patio.',
    bgTheme: 'crimson',
    poll: {
      question: '¿Dónde arrancamos el previo?',
      options: [
        { id: 'opt-einstein', text: 'Plaza Einstein / Pedro Antonio', votes: 182 },
        { id: 'opt-toros', text: 'Bares de Plaza de Toros', votes: 147 },
        { id: 'opt-piso', text: 'Piso de algún voluntario', votes: 89 },
      ],
      totalVotes: 418,
    },
    reactions: { cuacks: 118, fire: 96, skull: 14, coffee: 19 },
    commentsCount: 3,
    reportsCount: 0,
    attendeesCount: 67,
    createdAt: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'guille_ade',
        authorAvatarId: 'pato-fiestero',
        faculty: 'Facultad de Derecho / ADE',
        content: '¡Vamos medio curso de Derecho! Nos vemos en el previo de Pedro Antonio.',
        createdAt: new Date(Date.now() - 150 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'andrea_tradu',
        authorAvatarId: 'pato-cafetero',
        faculty: 'Traducción e Interpretación',
        content: 'Avisad por aquí cuando estéis entrando para no hacer cola solos.',
        createdAt: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'marcos_cqp',
        authorAvatarId: 'pato-deportista',
        faculty: 'Ciencias Políticas',
        content: 'Planazo de viernes para soltar tensiones.',
        createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-general-padel-torneo',
    authorAlias: 'sergio_deporte',
    authorAvatarId: 'pato-deportista',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias del Deporte',
    planTitle: 'Rey de la Pista de Pádel & Tercer Tiempo',
    planCategory: '⚽ Deporte & Aire Libre',
    planLocation: 'Pistas de Pádel Campus Fuentenueva',
    planTime: 'Sábado • 11:30',
    content: 'Partidillos rotatorios de pádel por parejas nivel medio/amateur en las pistas universitarias. Después del torneo nos vamos directos de cañas a los bares de Severo Ochoa.',
    bgTheme: 'emerald',
    reactions: { cuacks: 42, fire: 31, skull: 2, coffee: 15 },
    commentsCount: 2,
    reportsCount: 0,
    attendeesCount: 16,
    createdAt: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'david_ciencias',
        authorAvatarId: 'pato-clasico',
        faculty: 'Facultad de Ciencias',
        content: 'Me falta pareja, ¿algún voluntario nivel intermedio para jugar?',
        createdAt: new Date(Date.now() - 200 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'jaime_farma',
        authorAvatarId: 'pato-fiestero',
        faculty: 'Facultad de Farmacia',
        content: 'Llevo 2 botes de bolas nuevas. El tercer tiempo es sagrado jaja 🎾🍻',
        createdAt: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'plan-centro-jam-boogaclub',
    authorAlias: 'sofia_traduccion',
    authorAvatarId: 'pato-zen',
    campusId: 'centro',
    faculty: 'Facultad de Traducción e Interpretación',
    planTitle: 'Jam Session de Jazz & Acústico en Boogaclub',
    planCategory: '🎷 Cultura & Música',
    planLocation: 'Boogaclub (C/ Santa Bárbara)',
    planTime: 'Domingo • 21:00',
    content: 'Plan tranqui de fin de semana para escuchar buena música en directo con compas de la facultad. Entrada reducida de 3€ para universitarios enseñando carnet o app de Zaguán/Patio.',
    bgTheme: 'blue',
    reactions: { cuacks: 73, fire: 45, skull: 3, coffee: 31 },
    commentsCount: 2,
    reportsCount: 0,
    attendeesCount: 29,
    createdAt: new Date(Date.now() - 300 * 60 * 1000).toISOString(),
    comments: [
      {
        authorAlias: 'alicia_bbaa',
        authorAvatarId: 'pato-bohemio',
        faculty: 'Bellas Artes',
        content: 'El ambiente del Booga los domingos es insuperable, nos vemos allí.',
        createdAt: new Date(Date.now() - 250 * 60 * 1000).toISOString(),
      },
      {
        authorAlias: 'mateo_filo',
        authorAvatarId: 'pato-cafetero',
        faculty: 'Filosofía y Letras',
        content: 'Yo me llevo la guitarra por si dejan subir al micro abierto 🎸',
        createdAt: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
      },
    ],
  },
];

async function seed() {
  console.log('🦆 Iniciando actualización de planes y eventos en Firestore (db: zaguan, col: patioPosts)...');

  // 1. Eliminar ráfagas/mensajes del foro antiguo si existen
  for (const oldId of OLD_POST_IDS) {
    try {
      await db.collection('patioPosts').doc(oldId).delete();
      console.log(`  🗑️ Eliminado post antiguo de foro: ${oldId}`);
    } catch (e) {
      // Ignorar si no existía
    }
  }

  // 2. Insertar los nuevos planes universitarios y sus comentarios públicos
  for (const event of SEED_EVENTS) {
    const { comments, ...eventData } = event;
    const docRef = db.collection('patioPosts').doc(event.id);
    await docRef.set(eventData);
    console.log(`  📌 Insertado plan universitario: ${event.planTitle} (${event.campusId})`);

    // Insertar comentarios en la subcolección
    if (comments && comments.length > 0) {
      const commentsColl = docRef.collection('comments');
      for (const comment of comments) {
        await commentsColl.add(comment);
      }
      console.log(`     💬 +${comments.length} comentarios públicos añadidos a ${event.id}`);
    }
  }

  console.log(`\n✅ ¡Se han actualizado con éxito los ${SEED_EVENTS.length} planes universitarios en Firestore!`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Error al insertar planes:', err);
  process.exit(1);
});
