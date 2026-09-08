/**
 * seed-patio-libraries.js
 * Inserta los aforos y metadatos de las bibliotecas de la UGR en Cloud Firestore (db 'zaguan', colección 'patioLibraries').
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

const SEED_LIBRARIES = [
  {
    id: 'san-jeronimo',
    name: 'Hospital Real • San Jerónimo',
    shortName: 'San Jerónimo',
    campusId: 'centro',
    location: 'C/ Rector López Argüeta',
    capacity: 450,
    occupancyPercent: 84,
    ducksCount: 38,
    status: 'high',
    hours: '08:30 — 21:30',
    lastUpdated: 'Hace 4 min',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ciencias-fuentenueva',
    name: 'Biblioteca de Ciencias',
    shortName: 'Ciencias',
    campusId: 'fuentenueva',
    location: 'Campus Fuentenueva, Severo Ochoa',
    capacity: 620,
    occupancyPercent: 71,
    ducksCount: 45,
    status: 'medium',
    hours: '08:30 — 22:00',
    lastUpdated: 'Hace 6 min',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'biosanitaria-pts',
    name: 'Biblioteca Biosanitaria',
    shortName: 'Biosanitaria PTS',
    campusId: 'pts',
    location: 'Avda. de la Investigación (PTS)',
    capacity: 500,
    occupancyPercent: 93,
    ducksCount: 41,
    status: 'full',
    hours: '08:00 — 22:00',
    lastUpdated: 'Hace 2 min',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'filosofia-cartuja',
    name: 'Filosofía y Letras',
    shortName: 'Cartuja Letras',
    campusId: 'cartuja',
    location: 'Campus Universitario de Cartuja',
    capacity: 480,
    occupancyPercent: 44,
    ducksCount: 22,
    status: 'low',
    hours: '08:30 — 20:30',
    lastUpdated: 'Hace 11 min',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'etsiit-aynadamar',
    name: 'E.T.S. de Ingenierías Informática y Telecomunicación',
    shortName: 'ETSIIT',
    campusId: 'aynadamar',
    location: 'C/ Periodista Daniel Saucedo',
    capacity: 320,
    occupancyPercent: 62,
    ducksCount: 19,
    status: 'medium',
    hours: '08:30 — 21:00',
    lastUpdated: 'Hace 8 min',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'derecho-centro',
    name: 'Facultad de Derecho',
    shortName: 'Derecho',
    campusId: 'centro',
    location: 'Plaza de la Universidad',
    capacity: 380,
    occupancyPercent: 52,
    ducksCount: 17,
    status: 'medium',
    hours: '08:30 — 21:00',
    lastUpdated: 'Hace 9 min',
    updatedAt: new Date().toISOString(),
  },
];

async function seed() {
  console.log('🦆 Iniciando carga de bibliotecas UGR en Firestore (base de datos: zaguan, colección: patioLibraries)...');
  
  const batch = db.batch();
  for (const lib of SEED_LIBRARIES) {
    const docRef = db.collection('patioLibraries').doc(lib.id);
    batch.set(docRef, lib, { merge: true });
  }

  await batch.commit();
  console.log(`✅ ¡Se han insertado ${SEED_LIBRARIES.length} bibliotecas con éxito en Firestore!`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Error al insertar bibliotecas:', err);
  process.exit(1);
});
