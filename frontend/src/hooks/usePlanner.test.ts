import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import type { Curriculum, Evaluation } from '../services/api';
import { usePlanner } from './usePlanner';

const mocks = vi.hoisted(() => ({
  profile: vi.fn(), curriculum: vi.fn(), summary: vi.fn(), planning: vi.fn(),
  load: vi.fn(), snapshot: vi.fn(),
}));
vi.mock('../services/academic', () => ({ academicApi: mocks }));
vi.mock('../services/planStorage', () => ({ planStorage: { load: mocks.load } }));
vi.mock('../services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({ doc: vi.fn(), onSnapshot: mocks.snapshot }));

const curriculum: Curriculum = {
  id: 'course', name: 'Curso', illustrative: false,
  subjects: [{ id: 'A', name: 'Disciplina', hours: 60, period: 1,
    prerequisites: [], requirementsKnown: true, archived: false }],
  offerings: [{ id: 'A-1', subjectId: 'A', group: '1', capacity: 30, times: [] }],
};
function summary(state: 'available' | 'blocked'): Evaluation {
  return { courseId: 'course', illustrative: false, completed: [], unmappedCompleted: [],
    completedHours: 0, totalHours: 60, completedCount: 0, availableCount: 0, progress: 0,
    subjects: { A: { state, missing: [] } } };
}
const user = { uid: 'student' } as User;

beforeEach(() => {
  mocks.profile.mockResolvedValue({ profile: { course: 'Curso', courseId: 'course', period: 1 } });
  mocks.curriculum.mockResolvedValue(curriculum);
  mocks.load.mockResolvedValue([]);
  mocks.snapshot.mockReturnValue(vi.fn());
});

describe('planejamento do próximo semestre', () => {
  it('adiciona disciplina liberada somente no próximo semestre', async () => {
    mocks.summary.mockResolvedValue(summary('blocked'));
    mocks.planning.mockResolvedValue({ curriculum, summary: summary('available') });
    const { result } = renderHook(() => usePlanner(user));
    await waitFor(() => expect(result.current.planEvaluation).toBeDefined());
    act(() => result.current.addOffering('A-1'));
    expect(result.current.plan).toEqual(['A-1']);
  });

  it('impede adicionar disciplina bloqueada no próximo semestre', async () => {
    mocks.summary.mockResolvedValue(summary('available'));
    mocks.planning.mockResolvedValue({ curriculum, summary: summary('blocked') });
    const { result } = renderHook(() => usePlanner(user));
    await waitFor(() => expect(result.current.planEvaluation).toBeDefined());
    act(() => result.current.addOffering('A-1'));
    expect(result.current.plan).toEqual([]);
  });

  it('recarrega a disponibilidade quando o documento do curso muda', async () => {
    mocks.summary.mockResolvedValue(summary('available'));
    mocks.planning.mockResolvedValue({ curriculum, summary: summary('available') });
    const { result } = renderHook(() => usePlanner(user));
    await waitFor(() => expect(result.current.planEvaluation?.subjects.A.state).toBe('available'));
    mocks.planning.mockResolvedValue({ curriculum, summary: summary('blocked') });
    act(() => mocks.snapshot.mock.calls.at(-1)![2]({ metadata: { fromCache: false } }));
    await waitFor(() => expect(result.current.planEvaluation?.subjects.A.state).toBe('blocked'));
  });
});
