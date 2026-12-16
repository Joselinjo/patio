/**
 * seed-patio-posts.js
 * Sincroniza los planes universitarios de Patio directamente en Cloud Firestore
 * (db 'zaguan', colección 'patioPosts') distribuidos a lo largo del próximo mes (Semanas 1 a 4).
 */

const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');
// Credenciales de administrador: ruta al JSON de la cuenta de servicio en la
// variable de entorno GOOGLE_APPLICATION_CREDENTIALS (nunca dentro del repo).
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Falta GOOGLE_APPLICATION_CREDENTIALS con la ruta a la cuenta de servicio.');
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
}

const db = getFirestore('zaguan');

const makePlanDate = (dayOffset, hours, minutes = 0, isUntil = false) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hours, minutes, 0, 0);

  const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  let planTime = '';
  if (isUntil) {
    const day = d.getDate();
    const month = new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(d).replace('.', '');
    planTime = `Hasta el ${day} ${month}`;
  } else if (dayOffset === 1) {
    planTime = `Mañana • ${timeStr}`;
  } else {
    const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(d);
    const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1).replace('.', '');
    const day = d.getDate();
    const month = new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(d).replace('.', '');
    planTime = `${capWeekday}, ${day} ${month} • ${timeStr}`;
  }

  return {
    rawDate: d.toISOString(),
    planTime,
    isUntilDate: isUntil,
  };
};

const h = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
const m = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString();

const SEED_EVENTS = [
  // ==========================================
  // SEMANA 1: ESTA SEMANA (Días +1 a +4)
  // ==========================================
  {
    id: 'plan-centro-pedro-antonio-tapas',
    authorAlias: 'pata_de_tapas',
    authorAvatarId: 'pato-fiestero',
    campusId: 'centro',
    faculty: 'Facultad de Traducción e Interpretación',
    planTitle: 'Ruta de tapas por Pedro Antonio mñn!',
    planCategory: 'Café',
    planLocation: 'Calle Pedro Antonio de Alarcón',
    ...makePlanDate(1, 21, 30),
    content: '¡Hola! Salimos varios de clase sobre las nueve y media a tomar unas cañas por Pedro Antonio (empezaremos por El Poe o Grifos). Si alguien de primero o Erasmus se quiere unir que le dé a me apunto y nos vemos por allí :)',
    bgTheme: 'amber',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Pedro+Antonio+de+Alarcon+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 8, fire: 7, skull: 1, coffee: 3 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 14,
    createdAt: h(1),
  },
  {
    id: 'plan-fiesta-grupoguateque',
    authorAlias: 'pato_fiestero',
    authorAvatarId: 'pato-fiestero',
    campusId: 'all',
    userRole: 'external',
    faculty: 'Ocio Nocturno Granada',
    planTitle: 'Fiestas y ocio universitario con Guateque',
    planCategory: 'Fiesta',
    planLocation: 'Granada Centro',
    ...makePlanDate(2, 23, 45),
    content: 'Para los que queráis salir de fiesta o tardeo este fin de semana, la gente de Guateque organiza sesiones y fiestas universitarias por Granada. Podéis ver sus próximos eventos y carteles en su perfil.',
    bgTheme: 'purple',
    smartEmbedUrl: 'https://www.instagram.com/grupoguateque/',
    smartEmbedProvider: 'instagram',
    contactMethod: 'instagram',
    contactValue: '@grupoguateque',
    reactions: { cuacks: 22, fire: 34, skull: 3, coffee: 1 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 48,
    createdAt: h(3),
  },
  {
    id: 'plan-fuentenueva-futbol-7',
    authorAlias: 'pato_futbolero',
    authorAvatarId: 'pato-deportista',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias',
    planTitle: 'Pachanga de fútbol 7 en Fuentenueva',
    planCategory: 'Deporte',
    planLocation: 'Pistas CAD Campus Fuentenueva',
    ...makePlanDate(4, 19, 30),
    content: 'Buscamos 2 personas para completar equipo en las pistas del CAD de Fuentenueva. Nada de piques, solo para correr un rato. Son 2€ para la pista. ¡Dadle a Me apunto si venís!',
    bgTheme: 'emerald',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Pistas+Fuentenueva+CAD+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 6, fire: 8, skull: 0, coffee: 0 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 10,
    createdAt: h(2),
  },

  // ==========================================
  // SEMANA 2: PRÓXIMA SEMANA (Días +7 a +11)
  // ==========================================
  {
    id: 'plan-cine-madrigal-clasico',
    authorAlias: 'pata_cinefila',
    authorAvatarId: 'pato-lector',
    campusId: 'centro',
    userRole: 'external',
    faculty: 'Carrera de la Virgen',
    planTitle: 'Cine en versión original en el Cine Madrigal',
    planCategory: 'Cultura',
    planLocation: 'Cine Madrigal (Carrera de la Virgen)',
    ...makePlanDate(7, 20, 0),
    content: 'Planazo tranquilo para cualquier tarde: el Cine Madrigal en Carrera de la Virgen tiene tarifa reducida con carnet de estudiante UGR y siempre proyecta en VO. Podéis consultar la programación actual en su cuenta oficial.',
    bgTheme: 'crimson',
    smartEmbedUrl: 'https://www.instagram.com/cinemadrigalgranada/',
    smartEmbedProvider: 'instagram',
    contactMethod: 'instagram',
    contactValue: '@cinemadrigalgranada',
    reactions: { cuacks: 14, fire: 9, skull: 0, coffee: 5 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 21,
    createdAt: h(4),
  },
  {
    id: 'plan-g10-granada-fourvenues',
    authorAlias: 'pato_nocturno',
    authorAvatarId: 'pato-fiestero',
    campusId: 'centro',
    faculty: 'Facultad de Derecho',
    planTitle: 'Noche de fiesta en Granada 10 (G10)',
    planCategory: 'Fiesta',
    planLocation: 'Granada 10 Teatro Musical (Cárcel Baja)',
    ...makePlanDate(9, 23, 30),
    content: '¿Alguien se apunta a Granada 10 este finde? Es un clásico en Cárcel Baja. Para evitar colas y líos en puerta, es mejor sacar la entrada anticipada directamente desde su enlace oficial de Fourvenues.',
    bgTheme: 'purple',
    smartEmbedUrl: 'https://site.fourvenues.com/es/granada-10',
    smartEmbedProvider: 'fourvenues',
    contactMethod: 'none',
    reactions: { cuacks: 18, fire: 27, skull: 2, coffee: 0 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 35,
    createdAt: h(6),
  },
  {
    id: 'plan-playlist-concentracion-pts',
    authorAlias: 'pata_estudiosa',
    authorAvatarId: 'pato-zen',
    campusId: 'pts',
    faculty: 'Facultad de Medicina',
    planTitle: 'Playlist colaborativa para concentrarse y estudiar',
    planCategory: 'Estudio',
    planLocation: 'Spotify • Sesión de concentración',
    ...makePlanDate(11, 16, 0),
    content: 'He armado una playlist en Spotify con temitas instrumentales, lo-fi y ambient que no distraen para meterle horas a los apuntes. Si alguien quiere sumar canciones o escucharla, os dejo el enlace directo.',
    bgTheme: 'emerald',
    smartEmbedUrl: 'https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS',
    smartEmbedProvider: 'spotify',
    contactMethod: 'none',
    reactions: { cuacks: 15, fire: 12, skull: 0, coffee: 24 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 38,
    createdAt: h(16),
  },

  // ==========================================
  // SEMANA 3: MEDIADOS DE MES (Días +14 a +18)
  // ==========================================
  {
    id: 'plan-ron-montero-tardeo',
    authorAlias: 'pato_tardeo',
    authorAvatarId: 'pato-fiestero',
    campusId: 'all',
    userRole: 'external',
    faculty: 'Costa Tropical & Granada',
    planTitle: 'Tardeo y ambiente con Ron Montero',
    planCategory: 'Café',
    planLocation: 'Terraza Centro de Granada',
    ...makePlanDate(14, 18, 30),
    content: 'Si os gusta el tardeo con amigos, el ron de caña de Motril (Ron Montero) es toda una tradición aquí en Granada. Suelen colaborar en terrazas y locales universitarios. Podéis ver novedades y eventos en su Instagram.',
    bgTheme: 'amber',
    smartEmbedUrl: 'https://www.instagram.com/ronmontero_es/',
    smartEmbedProvider: 'instagram',
    contactMethod: 'instagram',
    contactValue: '@ronmontero_es',
    reactions: { cuacks: 16, fire: 19, skull: 1, coffee: 4 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 29,
    createdAt: h(8),
  },
  {
    id: 'plan-cahorros-monachil',
    authorAlias: 'pato_senderista',
    authorAvatarId: 'pato-aventurero',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias',
    planTitle: 'Excursión a los puentes de Los Cahorros',
    planCategory: 'Viaje',
    planLocation: 'Aparcamiento Los Cahorros (Monachil)',
    ...makePlanDate(16, 10, 30),
    content: 'Ruta senderista sencilla por el desfiladero de Monachil entre puentes colgantes y cuevas. Se llega fácil en el bus de línea 183 desde el centro. Llevad zapatillas cómodas y algo de picar. ¡Dadle a Me apunto y nos encontramos en la parada!',
    bgTheme: 'emerald',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Los+Cahorros+Monachil+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 13, fire: 14, skull: 0, coffee: 3 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 18,
    createdAt: h(14),
  },
  {
    id: 'plan-cultugra-centro-lorca',
    authorAlias: 'pata_cultural',
    authorAvatarId: 'pato-lector',
    campusId: 'centro',
    userRole: 'external',
    faculty: 'Cultura Granada',
    planTitle: 'Planes culturales y exposiciones en Granada',
    planCategory: 'Cultura',
    planLocation: 'Centro Federico García Lorca (Plaza Romanilla)',
    ...makePlanDate(18, 18, 0),
    content: 'Para no perderse los conciertos gratuitos, visitas guiadas, teatro y exposiciones del Ayuntamiento por el centro y el Realejo. Toda la agenda cultural oficial actualizada la van subiendo a @cultugra_.',
    bgTheme: 'crimson',
    smartEmbedUrl: 'https://www.instagram.com/cultugra_/',
    smartEmbedProvider: 'instagram',
    contactMethod: 'instagram',
    contactValue: '@cultugra_',
    reactions: { cuacks: 11, fire: 8, skull: 0, coffee: 7 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 16,
    createdAt: h(10),
  },

  // ==========================================
  // SEMANA 4: FIN DE MES (Días +22 a +26)
  // ==========================================
  {
    id: 'plan-voley-fuentenueva',
    authorAlias: 'pato_voley',
    authorAvatarId: 'pato-deportista',
    campusId: 'fuentenueva',
    faculty: 'Campus Fuentenueva',
    planTitle: 'Vóley hierba / pista en Fuentenueva',
    planCategory: 'Deporte',
    planLocation: 'Pistas de Vóley del CAD Fuentenueva',
    ...makePlanDate(22, 17, 30),
    content: 'Llevamos red y balones a las pistas exteriores de Fuentenueva para echar unos partidillos después de comer. Nivel totalmente libre, quien quiera jugar o aprender es bienvenido. ¡Apuntaros!',
    bgTheme: 'emerald',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Pistas+Fuentenueva+CAD+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 10, fire: 11, skull: 0, coffee: 1 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 12,
    createdAt: h(18),
  },
  {
    id: 'plan-ugr-canalugr-info',
    authorAlias: 'pato_ugr',
    authorAvatarId: 'pato-lector',
    campusId: 'all',
    userRole: 'external',
    faculty: 'Universidad de Granada',
    planTitle: 'Información y actividades oficiales UGR',
    planCategory: 'Cultura',
    planLocation: 'Hospital Real y Campus UGR',
    ...makePlanDate(26, 11, 0),
    content: 'Para enterarse de convocatorias de becas, voluntariado, charlas en facultades, deportes UGR y vida en el campus, el canal oficial en Instagram es @canalugr. Muy recomendable tenerlo a mano durante el curso.',
    bgTheme: 'blue',
    smartEmbedUrl: 'https://www.instagram.com/canalugr/',
    smartEmbedProvider: 'instagram',
    contactMethod: 'instagram',
    contactValue: '@canalugr',
    reactions: { cuacks: 17, fire: 12, skull: 0, coffee: 8 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 30,
    createdAt: h(20),
  },
  // ==========================================
  // CARTUJA Y AYNADAMAR: planes de ejemplo para que el filtro de campus no quede vacío
  // ==========================================
  {
    id: 'plan-aynadamar-estudio-etsiit',
    authorAlias: 'pata_teleco',
    authorAvatarId: 'pato-academico',
    campusId: 'aynadamar',
    faculty: 'ETS de Ingenierías Informática y de Telecomunicación',
    planTitle: 'Grupo de estudio para los exámenes de enero en la biblio de la ETSIIT',
    planCategory: 'Estudio',
    planLocation: 'Biblioteca de la ETSIIT',
    ...makePlanDate(2, 10, 0),
    content: '¡Buenas! Nos juntamos unos cuantos de segundo para repasar antes de los exámenes de enero. Cada uno trae sus dudas y las vamos resolviendo entre todos. Si te viene bien, dale a Me apunto.',
    bgTheme: 'blue',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=ETSIIT+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 5, fire: 4, skull: 0, coffee: 3 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 6,
    createdAt: h(3),
  },
  {
    id: 'plan-aynadamar-intercambio-idiomas',
    authorAlias: 'pato_erasmus',
    authorAvatarId: 'pato-clasico',
    campusId: 'aynadamar',
    faculty: 'Facultad de Bellas Artes',
    planTitle: 'Intercambio de idiomas en la cafetería de Aynadamar',
    planCategory: 'Café',
    planLocation: 'Cafetería del Campus Aynadamar',
    ...makePlanDate(6, 17, 0),
    content: 'Somos varios Erasmus de Bellas Artes y de la ETSIIT. Quedamos para hablar español, inglés e italiano con un café. Da igual tu nivel: la idea es charlar un rato y conocer gente.',
    bgTheme: 'amber',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Campus+Aynadamar+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 7, fire: 5, skull: 0, coffee: 6 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 9,
    createdAt: h(5),
  },
  {
    id: 'plan-cartuja-repaso-estadistica',
    authorAlias: 'pata_psico',
    authorAvatarId: 'pato-zen',
    campusId: 'cartuja',
    faculty: 'Facultad de Psicología',
    planTitle: 'Repaso de Estadística en la biblioteca de Psicología',
    planCategory: 'Estudio',
    planLocation: 'Biblioteca de la Facultad de Psicología',
    ...makePlanDate(3, 16, 30),
    content: 'Repasamos en grupo los ejercicios de Estadística que más cuestan. Yo llevo los de exámenes de otros años. Si estás en primero o segundo y te viene bien, apúntate.',
    bgTheme: 'purple',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Facultad+de+Psicologia+Cartuja+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 4, fire: 3, skull: 0, coffee: 2 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 7,
    createdAt: h(6),
  },
  {
    id: 'plan-cartuja-atardecer-san-miguel',
    authorAlias: 'pato_fotero',
    authorAvatarId: 'pato-bohemio',
    campusId: 'cartuja',
    faculty: 'Facultad de Filosofía y Letras',
    planTitle: 'Subida al Mirador de San Miguel Alto al atardecer',
    planCategory: 'Cultura',
    planLocation: 'Mirador de San Miguel Alto',
    ...makePlanDate(5, 17, 15),
    content: 'Salimos desde Cartuja dando un paseo hasta San Miguel Alto para ver el atardecer sobre la Alhambra. Traed cámara o el móvil. Ritmo tranquilo, unos 40 minutos de subida.',
    bgTheme: 'crimson',
    smartEmbedUrl: 'https://www.google.com/maps/search/?api=1&query=Mirador+de+San+Miguel+Alto+Granada',
    smartEmbedProvider: 'maps',
    contactMethod: 'none',
    reactions: { cuacks: 9, fire: 7, skull: 0, coffee: 1 },
    commentsCount: 0,
    reportsCount: 0,
    attendeesCount: 12,
    createdAt: h(8),
  },
];

async function seedPatioPosts() {
  console.log(`🚀 Iniciando sincronización de ${SEED_EVENTS.length} planes en 'zaguan'/'patioPosts'...`);
  const collectionRef = db.collection('patioPosts');

  const newIds = new Set(SEED_EVENTS.map((e) => e.id));

  // 1. Limpiar publicaciones antiguas
  const snapshot = await collectionRef.get();
  let deletedCount = 0;
  for (const doc of snapshot.docs) {
    if (!newIds.has(doc.id)) {
      await doc.ref.delete();
      deletedCount++;
      console.log(`   🗑️ Eliminado post previo: ${doc.id}`);
    }
  }

  // 2. Insertar / Actualizar los planes
  let count = 0;
  for (const plan of SEED_EVENTS) {
    await collectionRef.doc(plan.id).set(
      {
        ...plan,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    count++;
    console.log(`   ✅ Sincronizado: [${plan.campusId}] ${plan.planTitle} (${plan.planTime})`);
  }

  console.log(`\n🎉 Completado con éxito: ${count} planes activos para el próximo mes en zaguanpatio.com`);
  process.exit(0);
}

seedPatioPosts().catch((err) => {
  console.error('❌ Error en el seeder:', err);
  process.exit(1);
});
