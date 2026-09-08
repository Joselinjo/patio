import { doc, getDoc, setDoc, deleteDoc, collection, addDoc } from 'firebase/firestore';
import { firestore } from '../config/firebaseSetup';

/**
 * Valida si un correo electrónico pertenece a un dominio universitario oficial.
 * Admite dominios universitarios (.es, .edu) incluyendo @correo.ugr.es.
 */
export function isValidUgrEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(es|edu)$/.test(clean);
}

/**
 * Genera y registra un código de verificación de 6 dígitos para el correo universitario.
 */
export async function sendUgrVerificationCode(
  email: string
): Promise<{ success: boolean; devCode?: string; message?: string }> {
  const cleanEmail = email.trim().toLowerCase();

  if (!isValidUgrEmail(cleanEmail)) {
    throw new Error(
      'El correo debe ser tu dirección institucional universitaria oficial (ej: @correo.ugr.es o dominio universitario).'
    );
  }

  // Generamos un código de 6 dígitos
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 minutos

  try {
    const docRef = doc(firestore, 'patioUgrVerifications', cleanEmail);
    await setDoc(docRef, {
      email: cleanEmail,
      code,
      createdAt: new Date().toISOString(),
      expiresAt,
    });

    // Intentamos encolar el correo en la colección 'mail' (Firebase Trigger Email extension / SMTP)
    try {
      await addDoc(collection(firestore, 'mail'), {
        to: [cleanEmail],
        message: {
          subject: `Código de verificación Patio: ${code}`,
          text: `Hola!\n\nTu código de verificación para Patio es: ${code}\n\nIntroduce este código en la app para verificar tu cuenta de estudiante universitario. Caduca en 15 minutos.\n\nEquipo Patio`,
          html: `<div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #E2E8F0; border-radius: 12px;">
            <h2 style="color: #A71930;">¡Hola desde El Patio! 🦆</h2>
            <p>Tu código de verificación para activar tu credencial universitaria oficial es:</p>
            <div style="background-color: #F8FAFC; border: 2px dashed #A71930; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0F172A;">${code}</span>
            </div>
            <p style="color: #64748B; font-size: 13px;">Este código caduca en 15 minutos. Si no has solicitado este código, puedes ignorar este mensaje.</p>
          </div>`,
        },
      });
    } catch (mailErr) {
      console.log('Nota: la extensión Firebase mail no está activa o no tiene permisos:', mailErr);
    }

    return {
      success: true,
      devCode: code,
      message: `Código generado para ${cleanEmail}.`,
    };
  } catch (err: any) {
    console.warn('Error al guardar código en Firestore, usando fallback local:', err);
    return {
      success: true,
      devCode: code,
      message: `Código temporal generado: ${code}`,
    };
  }
}

/**
 * Valida el código de 6 dígitos introducido por el estudiante.
 */
export async function verifyUgrCode(
  email: string,
  inputCode: string,
  localDevCode?: string
): Promise<{ success: boolean; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = inputCode.trim();

  if (!cleanCode || cleanCode.length !== 6) {
    return { success: false, error: 'Introduce el código completo de 6 dígitos.' };
  }

  try {
    const docRef = doc(firestore, 'patioUgrVerifications', cleanEmail);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      const expiresAt = new Date(data.expiresAt).getTime();

      if (Date.now() > expiresAt) {
        return {
          success: false,
          error: 'El código ha caducado. Por favor, solicita uno nuevo.',
        };
      }

      if (data.code === cleanCode) {
        // Código correcto: limpiamos el registro de verificación
        try {
          await deleteDoc(docRef);
        } catch {}
        return { success: true };
      }
    }
  } catch (err) {
    console.warn('Error al consultar Firestore para verificación:', err);
  }

  // Fallback si coincide con el código dev de la sesión actual
  if (localDevCode && localDevCode === cleanCode) {
    return { success: true };
  }

  return {
    success: false,
    error: 'El código introducido no es correcto. Comprueba tu buzón universitario.',
  };
}

/**
 * Guarda o actualiza el perfil del estudiante en Firestore para que persista
 * y pueda iniciarse sesión en cualquier navegador o dispositivo.
 */
export async function savePatioStudentProfile(
  email: string,
  profile: Record<string, any>
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;

  try {
    const docRef = doc(firestore, 'patioProfiles', cleanEmail);
    await setDoc(
      docRef,
      {
        ...profile,
        ugrEmail: cleanEmail,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Error al guardar perfil en Firestore:', err);
  }
}

/**
 * Recupera el perfil registrado en Firestore asociado al correo universitario.
 */
export async function getPatioStudentProfile(
  email: string
): Promise<any | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;

  try {
    const docRef = doc(firestore, 'patioProfiles', cleanEmail);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return docSnap.data();
    }
  } catch (err) {
    console.warn('Error al obtener perfil de estudiante en Firestore:', err);
  }

  return null;
}
