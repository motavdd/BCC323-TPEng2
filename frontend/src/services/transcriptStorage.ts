import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { validateTranscript, type Transcript } from '../features/transcript/transcript';

function ref(uid: string) { return doc(db, 'users', uid, 'transcripts', 'current'); }
export const transcriptStorage = {
  async load(uid: string): Promise<{ courseId: string; transcript: Transcript } | null> {
    const snapshot = await getDoc(ref(uid));
    if (!snapshot.exists()) return null;
    const value = snapshot.data();
    if (typeof value.payload !== 'string' || typeof value.courseId !== 'string') throw new Error('Histórico salvo inválido. Remova-o e importe novamente.');
    return { courseId: value.courseId, transcript: validateTranscript(JSON.parse(value.payload)) };
  },
  async save(uid: string, courseId: string, transcript: Transcript): Promise<void> {
    const payload = JSON.stringify(validateTranscript(transcript));
    if (new TextEncoder().encode(payload).length > 200000) throw new Error('O histórico excede o limite de armazenamento.');
    await setDoc(ref(uid), { courseId, payload, updatedAt: serverTimestamp() });
  },
  async remove(uid: string): Promise<void> { await deleteDoc(ref(uid)); },
};
