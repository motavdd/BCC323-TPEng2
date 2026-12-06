import type { Curriculum, Evaluation } from '../../services/api';
import { completionBlock } from '../../utils/history';
import { approvedStatus, type Transcript } from './transcript';

type Changes = {
  complete: (id: string) => Promise<Evaluation>;
  start: (id: string) => Promise<Evaluation>;
};
export type ImportResult = { applied: string[]; issues: string[]; evaluation: Evaluation };

// Reaplicável: não remove conclusões nem transforma reprovações em aprovações.
export async function applyTranscript(transcript: Transcript, catalog: Curriculum, initial: Evaluation,
  changes: Changes, includeInProgress = false): Promise<ImportResult> {
  let evaluation = initial;
  const applied: string[] = [], issues: string[] = [];
  let pending = [...new Set(transcript.entries.filter((row) => approvedStatus.has(row.status)).map((row) => row.code))];
  pending = pending.filter((id) => {
    if (evaluation.completed.includes(id)) return false;
    if (!catalog.subjects.some((row) => row.id === id && !row.archived)) {
      issues.push(`${id}: fora da matriz ativa; registro preservado na importação.`);
      return false;
    }
    return true;
  });
  // Reavalia após cada aprovação, pois ela pode liberar outra da mesma importação.
  while (pending.length) {
    const index = pending.findIndex((id) => !completionBlock(catalog.subjects.find((row) => row.id === id)!,
      evaluation.subjects, catalog, evaluation.completed));
    if (index < 0) {
      issues.push(...pending.map((id) => `${id}: ${completionBlock(catalog.subjects.find((row) => row.id === id)!, evaluation.subjects, catalog, evaluation.completed)}`));
      break;
    }
    const [id] = pending.splice(index, 1);
    try { evaluation = await changes.complete(id); applied.push(id); }
    catch {
      issues.push(`${id}: a gravação não foi confirmada. Recarregue os dados antes de tentar novamente.`);
      // Não continue uma sequência de mutações com resultado incerto.
      return { applied, issues, evaluation };
    }
  }
  if (includeInProgress) {
    const latest = [...new Set(transcript.entries.map((row) => row.term))].sort().at(-1);
    const ids = [...new Set(transcript.entries.filter((row) => row.term === latest && row.status === 'CS').map((row) => row.code))];
    for (const id of ids) {
      if (evaluation.completed.includes(id) || evaluation.inProgress?.includes(id)) continue;
      const subject = catalog.subjects.find((row) => row.id === id && !row.archived);
      const blocked = subject && completionBlock(subject, evaluation.subjects, catalog, evaluation.completed);
      if (!subject || blocked) { issues.push(`${id}: ${blocked || 'fora da matriz ativa.'}`); continue; }
      try { evaluation = await changes.start(id); applied.push(id); }
      catch { issues.push(`${id}: a gravação não foi confirmada. Recarregue os dados antes de tentar novamente.`); break; }
    }
  }
  return { applied, issues, evaluation };
}
