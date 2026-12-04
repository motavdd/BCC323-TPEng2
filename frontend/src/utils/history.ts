import type { Curriculum, Evaluation, Subject } from '../services/api';

/** Soma das horas das disciplinas da matriz que constam como concluídas */
export function completedHoursOf(catalog: Curriculum, completed: readonly string[]): number {
  const done = new Set(completed);
  return catalog.subjects.reduce((total, item) => (done.has(item.id) ? total + item.hours : total), 0);
}

/**
 * Motivo pelo qual a disciplina ainda não pode ser marcada como concluída, ou texto vazio quando pode.
 * regras: pré-requisitos concluídos e carga horária mínima atingida.
 * Quem já concluiu a disciplina sempre pode desmarcar
 */
export function completionBlock(
  subject: Subject,
  states: Evaluation['subjects'],
  catalog: Curriculum,
  completed: readonly string[],
): string {
  if (completed.includes(subject.id)) return '';
  const reasons: string[] = [];

  const pending = states[subject.id]?.missing ?? [];
  if (pending.length) {
    const names = pending.map((id) => {
      const found = catalog.subjects.find((item) => item.id === id);
      return found ? `${found.name} (${id})` : id;
    });
    reasons.push(`Conclua antes: ${names.join(', ')}.`);
  }

  const required = subject.minimumHours ?? 0;
  const have = completedHoursOf(catalog, completed);
  if (have < required) reasons.push(`Exige pelo menos ${required} h concluídas (você tem ${have} h).`);

  return reasons.join(' ');
}