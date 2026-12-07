import { expect, it, vi } from 'vitest';
import type { Curriculum, Evaluation } from '../../services/api';
import { applyTranscript } from './applyTranscript';
import { parseTranscriptLines } from './transcript';

const catalog: Curriculum = { id: 'course', name: 'Curso', illustrative: false, offerings: [], subjects: [
  { id: 'ABC123', name: 'Primeira', hours: 60, period: 1, prerequisites: [], requirementsKnown: true, archived: false },
  { id: 'DEF456', name: 'Segunda', hours: 60, period: 2, prerequisites: ['ABC123'], requirementsKnown: true, archived: false },
] };
function evaluation(completed: string[] = []): Evaluation {
  return { courseId: 'course', illustrative: false, completed, unmappedCompleted: [], inProgress: [],
    completedHours: completed.length * 60, totalHours: 120, completedCount: completed.length, availableCount: 1, progress: 0,
    subjects: { ABC123: { state: completed.includes('ABC123') ? 'completed' : 'available', missing: [] },
      DEF456: { state: completed.includes('ABC123') ? 'available' : 'blocked', missing: completed.includes('ABC123') ? [] : ['ABC123'] } } };
}
it('ordena pré-requisitos, deduplica aprovações e não aplica reprovações', async () => {
  const transcript = parseTranscriptLines(['2023/1 DEF456 - Segunda 60/0 8.0 0/72 AP',
    '2023/1 ABC123 - Primeira 60/0 3.0 0/72 RN', '2023/2 ABC123 - Primeira 60/0 7.0 0/72 AP',
    '2024/1 ABC123 - Primeira 60/0 7.0 0/72 AP']);
  const complete = vi.fn().mockResolvedValueOnce(evaluation(['ABC123'])).mockResolvedValueOnce(evaluation(['ABC123', 'DEF456']));
  const result = await applyTranscript(transcript, catalog, evaluation(), { complete, start: vi.fn() });
  expect(complete.mock.calls.map(([id]) => id)).toEqual(['ABC123', 'DEF456']);
  expect(result.issues).toEqual([]);
});
it('preserva conclusões anteriores e informa códigos fora da matriz e bloqueios', async () => {
  const transcript = parseTranscriptLines(['2023/1 DEF456 - Segunda 60/0 AP', '2023/1 XYZ123 - Fora 60/0 AP']);
  const complete = vi.fn();
  const result = await applyTranscript(transcript, catalog, evaluation(), { complete, start: vi.fn() });
  expect(complete).not.toHaveBeenCalled();
  expect(result.issues).toHaveLength(2);
});
it('não considera cursando de PDF antigo sem confirmação; só usa o último semestre', async () => {
  const transcript = parseTranscriptLines(['2023/1 ABC123 - Primeira 60/0 CS', '2023/2 DEF456 - Segunda 60/0 CS']);
  const start = vi.fn().mockResolvedValue(evaluation(['ABC123']));
  await applyTranscript(transcript, catalog, evaluation(['ABC123']), { complete: vi.fn(), start });
  expect(start).not.toHaveBeenCalled();
  await applyTranscript(transcript, catalog, evaluation(['ABC123']), { complete: vi.fn(), start }, true);
  expect(start).toHaveBeenCalledExactlyOnceWith('DEF456');
});
it('interrompe operações após falha de persistência e mantém o resultado parcial', async () => {
  const transcript = parseTranscriptLines(['2023/1 ABC123 - Primeira 60/0 AP', '2023/1 DEF456 - Segunda 60/0 AP']);
  const complete = vi.fn().mockRejectedValue(new Error('rede'));
  const result = await applyTranscript(transcript, catalog, evaluation(), { complete, start: vi.fn() });
  expect(complete).toHaveBeenCalledOnce();
  expect(result.issues[0]).toContain('não foi confirmada');
  expect(result.applied).toEqual([]);
});
it('reaplicar não repete aprovações já concluídas', async () => {
  const transcript = parseTranscriptLines(['2023/1 ABC123 - Primeira 60/0 AP']);
  const complete = vi.fn();
  await applyTranscript(transcript, catalog, evaluation(['ABC123']), { complete, start: vi.fn() });
  expect(complete).not.toHaveBeenCalled();
});
