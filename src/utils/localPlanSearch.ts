import { PlannedEvent, BurstPost } from '../types';

export type FeedSearchItem =
  | { type: 'event'; id: string; data: PlannedEvent; group: number; timestamp: number }
  | { type: 'post'; id: string; data: BurstPost; group: number; timestamp: number };

/**
 * Normaliza texto eliminando mayúsculas, tildes y caracteres especiales
 */
export function normalizeSearchText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Cálculo ligero de distancia Levenshtein para tolerancia a erratas (typo tolerance)
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const row = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    let prev = i;
    for (let j = 1; j <= b.length; j++) {
      let val: number;
      if (a[i - 1] === b[j - 1]) {
        val = row[j - 1];
      } else {
        val = Math.min(row[j - 1] + 1, prev + 1, row[j] + 1);
      }
      row[j - 1] = prev;
      prev = val;
    }
    row[b.length] = prev;
  }

  return row[b.length];
}

/**
 * Verifica si dos palabras coinciden o tienen una errata mínima aceptable
 */
function isFuzzyWordMatch(queryToken: string, targetToken: string): boolean {
  if (targetToken.startsWith(queryToken) || targetToken.includes(queryToken)) {
    return true;
  }
  // Para palabras muy cortas (ej: "sol", "bar") exigimos coincidencia exacta
  if (queryToken.length < 4) return false;

  // Tolerancia: 1 cambio para palabras de 4-6 letras, 2 para palabras más largas
  const maxDistance = queryToken.length > 6 ? 2 : 1;
  return levenshteinDistance(queryToken, targetToken) <= maxDistance;
}

/**
 * Diccionario de sinónimos, jerga universitaria y zonas de Granada (100% en memoria)
 */
export const UGR_SYNONYMS: Record<string, string[]> = {
  // Salir / Fiesta / Birras
  birras: ['cerveza', 'cañas', 'tapas', 'bar', 'tardeo', 'pedro antonio', 'gonzalo gallas', 'copas'],
  birra: ['cerveza', 'cañas', 'tapas', 'bar', 'tardeo', 'pedro antonio'],
  cerveza: ['birras', 'cañas', 'tapas', 'bar', 'tardeo'],
  cañas: ['cerveza', 'birras', 'tapas', 'bar'],
  tardeo: ['terraza', 'cerveza', 'cafe', 'bar', 'tapas', 'copas'],
  tapas: ['tapeo', 'bar', 'cerveza', 'canas', 'comida'],
  tapeo: ['tapas', 'bar', 'cerveza', 'gastronomia'],
  fiesta: ['discoteca', 'noche', 'copas', 'pub', 'mae', 'granada 10', 'aliatar', 'planta baja'],
  disco: ['discoteca', 'fiesta', 'copas', 'noche'],
  discoteca: ['disco', 'fiesta', 'copas', 'noche', 'pub'],
  copas: ['pub', 'fiesta', 'discoteca', 'pedro antonio'],

  // Estudio / Universidad
  biblio: ['biblioteca', 'estudiar', 'apuntes', 'ugr', 'fuentenueva', 'cartuja'],
  biblioteca: ['biblio', 'estudiar', 'apuntes', 'ugr'],
  estudiar: ['biblio', 'biblioteca', 'ugr', 'apuntes', 'examen'],
  estudio: ['biblio', 'biblioteca', 'ugr', 'apuntes'],
  apuntes: ['estudiar', 'biblio', 'ugr', 'examen'],
  examen: ['estudiar', 'biblio', 'apuntes'],
  ugr: ['universidad', 'facultad', 'campus', 'fuentenueva', 'cartuja', 'pts'],

  // Cultura & Zaguán
  concierto: ['musica', 'live', 'directo', 'banda', 'rock', 'indie', 'acustico', 'sala'],
  conciertos: ['musica', 'live', 'directo', 'banda', 'rock', 'indie', 'sala'],
  musica: ['concierto', 'live', 'banda', 'festival', 'acustico', 'flamenco'],
  teatro: ['obra', 'cultura', 'actor', 'escenario', 'lorca'],
  expo: ['exposicion', 'museo', 'arte', 'galeria', 'cuadros'],
  exposicion: ['expo', 'museo', 'arte', 'galeria', 'muestra'],
  museo: ['exposicion', 'expo', 'arte', 'cultura'],
  arte: ['exposicion', 'expo', 'museo', 'galeria', 'cultura'],
  flamenco: ['tablao', 'musica', 'danza', 'guitarra', 'canto'],
  cine: ['pelicula', 'film', 'proyeccion', 'cortometraje'],

  // Deporte & Actividad
  padel: ['partido', 'pala', 'playtomic', 'deporte'],
  futbol: ['partido', 'futsal', 'pachanga', 'deporte'],
  gym: ['gimnasio', 'entrenar', 'fitness', 'pesas'],
  running: ['correr', 'carrera', 'trail', 'deporte'],
  senderismo: ['ruta', 'sierra', 'montaña', 'caminata'],

  // Zonas de Granada
  'pedro antonio': ['pedro', 'antonio', 'pubs', 'tapas', 'copas', 'centro'],
  'gonzalo gallas': ['gallas', 'ciencias', 'fuentenueva', 'tapas'],
  cartuja: ['campus', 'filosofia', 'psicologia', 'farmacia', 'ugr'],
  fuentenueva: ['campus', 'ciencias', 'caminos', 'comedores', 'ugr'],
  pts: ['campus', 'medicina', 'enfermeria', 'salud', 'ugr'],
  alhambra: ['palacio', 'generalife', 'monumento', 'cultura'],
  realejo: ['campo del principe', 'tapas', 'centro'],
  albaicin: ['mirador', 'san nicolas', 'paseo de los tristes'],
  centro: ['gran via', 'reyes catolicos', 'bib rambla', 'pasiegas'],
};

/**
 * Palabras clave que indican intención de planes gratis
 */
const FREE_KEYWORDS = new Set([
  'gratis',
  'gratuito',
  'gratuita',
  'free',
  '0€',
  'libre',
  'acceso libre',
  'entrada libre',
  'sin pagar',
]);

/**
 * Intenciones temporales
 */
export interface SearchIntents {
  isFreeOnly: boolean;
  dayFilter: 'today' | 'tomorrow' | 'weekend' | null;
  expandedTokens: string[];
}

/**
 * Extrae intenciones de la query del usuario y genera tokens expandidos con sinónimos
 */
export function parseSearchIntents(rawQuery: string): SearchIntents {
  const normalized = normalizeSearchText(rawQuery);
  const words = normalized.split(/\s+/).filter(Boolean);

  let isFreeOnly = false;
  let dayFilter: 'today' | 'tomorrow' | 'weekend' | null = null;
  const expandedTokens = new Set<string>();

  for (let i = 0; i < words.length; i++) {
    const w = words[i];

    // Chequear frases de 2 palabras (ej: "pedro antonio", "gonzalo gallas", "acceso libre")
    const nextWord = words[i + 1];
    const twoWords = nextWord ? `${w} ${nextWord}` : '';

    if (twoWords && FREE_KEYWORDS.has(twoWords)) {
      isFreeOnly = true;
      i++; // saltar nextWord
      continue;
    }

    if (twoWords && UGR_SYNONYMS[twoWords]) {
      expandedTokens.add(w);
      expandedTokens.add(nextWord);
      UGR_SYNONYMS[twoWords].forEach((s) => expandedTokens.add(s));
      i++;
      continue;
    }

    // Detectar gratis
    if (FREE_KEYWORDS.has(w)) {
      isFreeOnly = true;
      continue;
    }

    // Detectar temporalidad
    if (w === 'hoy' || w === 'esta tarde' || w === 'esta noche') {
      dayFilter = 'today';
      continue;
    }
    if (w === 'mañana' || w === 'manana') {
      dayFilter = 'tomorrow';
      continue;
    }
    if (w === 'finde' || w === 'sabado' || w === 'domingo' || w === 'viernes') {
      dayFilter = 'weekend';
      expandedTokens.add(w);
      continue;
    }

    // Agregar la palabra original
    expandedTokens.add(w);

    // Expandir con sinónimos UGR si existen
    if (UGR_SYNONYMS[w]) {
      UGR_SYNONYMS[w].forEach((syn) => expandedTokens.add(syn));
    }
  }

  return {
    isFreeOnly,
    dayFilter,
    expandedTokens: Array.from(expandedTokens),
  };
}

/**
 * Calcula la puntuación de relevancia de un plan o evento
 */
function scoreItem(
  item: FeedSearchItem,
  intents: SearchIntents,
  rawTokens: string[]
): number {
  let score = 0;

  // Extraer datos comunes normalizados
  let title = '';
  let location = '';
  let category = '';
  let description = '';
  let isFree = false;
  let dateFormatted = '';
  let attendeesCount = 0;

  if (item.type === 'event') {
    const evt = item.data;
    title = normalizeSearchText(evt.title || '');
    location = normalizeSearchText(`${evt.location || ''} ${evt.venueName || ''}`);
    category = normalizeSearchText(evt.category || '');
    description = normalizeSearchText(evt.content || '');
    dateFormatted = normalizeSearchText(evt.dateFormatted || '');
    attendeesCount = evt.attendeesCount || 0;

    const priceText = normalizeSearchText(evt.price || '');
    isFree =
      priceText.includes('gratis') ||
      priceText.includes('gratuito') ||
      priceText.includes('libre') ||
      priceText === '0' ||
      priceText === '0€' ||
      description.includes('entrada libre') ||
      description.includes('acceso libre');
  } else {
    const p = item.data;
    title = normalizeSearchText(p.planTitle || p.content || '');
    location = normalizeSearchText(p.planLocation || '');
    category = normalizeSearchText(p.planCategory || '');
    description = normalizeSearchText(p.content || '');
    dateFormatted = normalizeSearchText(p.planTime || '');
    attendeesCount = p.attendeesCount || 0;

    isFree =
      description.includes('gratis') ||
      description.includes('libre') ||
      title.includes('gratis');
  }

  // 1. Si el usuario buscaba específicamente "gratis" y el plan NO es gratis, penalizar fuertemente
  if (intents.isFreeOnly && !isFree) {
    return 0;
  }
  if (intents.isFreeOnly && isFree) {
    score += 80;
  }

  // 2. Si el usuario especificó "hoy" o "mañana", validar coincidencia temporal
  if (intents.dayFilter === 'today' && item.group !== 0) {
    score -= 40;
  }
  if (intents.dayFilter === 'tomorrow' && item.group !== 2) {
    score -= 40;
  }

  const targetTokens = title.split(/\s+/);
  const locationTokens = location.split(/\s+/);
  const categoryTokens = category.split(/\s+/);
  const descriptionTokens = description.split(/\s+/);

  let rawMatchesCount = 0;

  // 3. Evaluar palabras exactas que escribió el usuario (máxima prioridad)
  for (const rawToken of rawTokens) {
    let matchedRaw = false;

    // Coincidencia en título
    if (title.includes(rawToken)) {
      score += 90;
      matchedRaw = true;
    } else if (targetTokens.some((t) => isFuzzyWordMatch(rawToken, t))) {
      score += 65;
      matchedRaw = true;
    }

    // Coincidencia en lugar / recinto
    if (location.includes(rawToken)) {
      score += 55;
      matchedRaw = true;
    } else if (locationTokens.some((t) => isFuzzyWordMatch(rawToken, t))) {
      score += 40;
      matchedRaw = true;
    }

    // Coincidencia en categoría
    if (category.includes(rawToken)) {
      score += 45;
      matchedRaw = true;
    } else if (categoryTokens.some((t) => isFuzzyWordMatch(rawToken, t))) {
      score += 35;
      matchedRaw = true;
    }

    // Coincidencia en descripción
    if (description.includes(rawToken)) {
      score += 25;
      matchedRaw = true;
    } else if (descriptionTokens.some((t) => isFuzzyWordMatch(rawToken, t))) {
      score += 15;
      matchedRaw = true;
    }

    if (matchedRaw) {
      rawMatchesCount++;
    }
  }

  // 4. Evaluar tokens expandidos por sinónimos de Granada
  for (const synToken of intents.expandedTokens) {
    if (rawTokens.includes(synToken)) continue; // ya evaluado arriba

    if (title.includes(synToken)) {
      score += 35;
    } else if (category.includes(synToken) || location.includes(synToken)) {
      score += 25;
    } else if (description.includes(synToken)) {
      score += 10;
    }
  }

  // Si no coincide ninguna palabra original ni sinónimo, y no había filtro libre
  if (rawMatchesCount === 0 && score <= 0) {
    return 0;
  }

  // Pequeño bono de desempate por popularidad social (planes con confirmados suben ligeramente)
  if (attendeesCount > 0) {
    score += Math.min(attendeesCount * 1.5, 15);
  }

  return Math.max(score, 0);
}

/**
 * Función principal: Filtra y ordena los items del Feed en base a la consulta de búsqueda
 */
export function rankAndFilterFeedItems(
  items: FeedSearchItem[],
  query: string
): FeedSearchItem[] {
  const cleanQuery = query.trim();
  if (!cleanQuery) return items;

  const intents = parseSearchIntents(cleanQuery);
  const rawNormalized = normalizeSearchText(cleanQuery);
  const rawTokens = rawNormalized.split(/\s+/).filter(Boolean);

  if (rawTokens.length === 0 && !intents.isFreeOnly) {
    return items;
  }

  const scoredItems: { item: FeedSearchItem; score: number }[] = [];

  for (const item of items) {
    const score = scoreItem(item, intents, rawTokens);
    if (score > 0) {
      scoredItems.push({ item, score });
    }
  }

  // Ordenar de mayor relevancia a menor
  scoredItems.sort((a, b) => b.score - a.score);

  return scoredItems.map((s) => s.item);
}
