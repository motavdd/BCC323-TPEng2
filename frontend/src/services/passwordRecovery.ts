import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from './firebase';
import { isInstitutionalEmail } from '../utils/registrationValidation';

export async function requestPasswordReset(email: string): Promise<void> {
  const normalized = email.trim();
  if (normalized.length > 254 || !isInstitutionalEmail(normalized)) {
    throw new Error('Informe um e-mail institucional da UFOP.');
  }
  auth.languageCode = 'pt-BR';
  try {
    await sendPasswordResetEmail(auth, normalized);
  } catch (cause) {
    // Mesma confirmação com ou sem proteção contra enumeração no Firebase.
    if (cause && typeof cause === 'object' && 'code' in cause && cause.code === 'auth/user-not-found') return;
    throw cause;
  }
}
