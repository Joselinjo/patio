import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';
import { Library, LibraryOccupancyStatus } from '../types';
import { UGR_LIBRARIES } from '../constants/libraries';
import { formatTimeAgo } from './postsService';

/**
 * Suscripción en tiempo real a las bibliotecas de la UGR en Firestore
 */
export function subscribeToLibraries(
  onUpdate: (libraries: Library[]) => void,
  onError?: (err: Error) => void
): () => void {
  const colRef = collection(firestore, 'patioLibraries');

  const unsubscribe = onSnapshot(
    colRef,
    (snapshot) => {
      if (snapshot.empty) {
        // Fallback si la colección estuviera vacía momentáneamente
        onUpdate(UGR_LIBRARIES);
        return;
      }

      const libraries: Library[] = snapshot.docs.map((d) => {
        const data = d.data();
        const formattedLastUpdated = data.updatedAt
          ? formatTimeAgo(data.updatedAt)
          : data.lastUpdated || 'Hace poco';

        return {
          id: d.id,
          name: data.name || '',
          shortName: data.shortName || '',
          campusId: data.campusId || 'centro',
          location: data.location || '',
          capacity: data.capacity || 400,
          occupancyPercent: typeof data.occupancyPercent === 'number' ? data.occupancyPercent : 50,
          ducksCount: Math.max(0, typeof data.ducksCount === 'number' ? data.ducksCount : 0),
          status: (data.status as LibraryOccupancyStatus) || 'medium',
          hours: data.hours || '08:30 — 21:30',
          lastUpdated: formattedLastUpdated.startsWith('hace') ? formattedLastUpdated : `Hace ${formattedLastUpdated}`,
        };
      });

      // Ordenar respetando el orden por defecto de campus/popularidad
      const orderMap: Record<string, number> = {
        'san-jeronimo': 1,
        'ciencias-fuentenueva': 2,
        'biosanitaria-pts': 3,
        'filosofia-cartuja': 4,
        'etsiit-aynadamar': 5,
        'derecho-centro': 6,
      };

      libraries.sort((a, b) => (orderMap[a.id] || 99) - (orderMap[b.id] || 99));

      onUpdate(libraries);
    },
    (err) => {
      console.warn('Firestore libraries subscription error:', err.message);
      if (onError) onError(err);
      // Fallback a locales en caso de error
      onUpdate(UGR_LIBRARIES);
    }
  );

  return unsubscribe;
}

/**
 * Reportar ocupación observada en una biblioteca (colaborativo)
 */
export async function reportLibraryOccupancy(
  libraryId: string,
  occupancyPercent: number,
  status: LibraryOccupancyStatus
): Promise<void> {
  try {
    const libRef = doc(firestore, 'patioLibraries', libraryId);
    await updateDoc(libRef, {
      occupancyPercent,
      status,
      updatedAt: new Date().toISOString(),
      lastServerReport: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Error updating library occupancy in Firestore:', err);
    throw err;
  }
}

/**
 * Check-in / Check-out colaborativo de estudiantes en sala ("Estoy aquí")
 */
export async function toggleLibraryCheckIn(
  targetLibId: string,
  previousLibId?: string,
  isCheckingIn: boolean = true
): Promise<void> {
  try {
    if (isCheckingIn) {
      if (previousLibId && previousLibId !== targetLibId) {
        const prevRef = doc(firestore, 'patioLibraries', previousLibId);
        await updateDoc(prevRef, { ducksCount: increment(-1) }).catch(() => {});
      }
      const targetRef = doc(firestore, 'patioLibraries', targetLibId);
      await updateDoc(targetRef, { ducksCount: increment(1) });
    } else {
      const targetRef = doc(firestore, 'patioLibraries', targetLibId);
      await updateDoc(targetRef, { ducksCount: increment(-1) });
    }
  } catch (err) {
    console.warn('Error toggling library check-in in Firestore:', err);
    throw err;
  }
}
