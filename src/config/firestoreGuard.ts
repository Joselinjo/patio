import {
  setDoc as firestoreSetDoc,
  addDoc as firestoreAddDoc,
  updateDoc as firestoreUpdateDoc,
  deleteDoc as firestoreDeleteDoc,
} from 'firebase/firestore';
import { DEMO_MODE } from './demo';

/**
 * Único punto de escritura en Firestore para toda la app.
 *
 * En modo demo (proyecto académico congelado) cualquier escritura se rechaza
 * aquí, antes de salir del navegador. Las reglas de Firestore siguen siendo la
 * protección real: esto solo garantiza que la demo nunca intenta escribir.
 */
export class DemoReadOnlyError extends Error {
  constructor() {
    super('Patio está en modo demo de solo lectura: no se escribe en la base de datos.');
    this.name = 'DemoReadOnlyError';
  }
}

function guard<F extends (...args: any[]) => Promise<any>>(fn: F): F {
  return ((...args: any[]) =>
    DEMO_MODE ? Promise.reject(new DemoReadOnlyError()) : fn(...args)) as F;
}

export const setDoc = guard(firestoreSetDoc as (...args: any[]) => Promise<void>) as typeof firestoreSetDoc;
export const addDoc = guard(firestoreAddDoc) as typeof firestoreAddDoc;
export const updateDoc = guard(firestoreUpdateDoc as (...args: any[]) => Promise<void>) as typeof firestoreUpdateDoc;
export const deleteDoc = guard(firestoreDeleteDoc) as typeof firestoreDeleteDoc;
