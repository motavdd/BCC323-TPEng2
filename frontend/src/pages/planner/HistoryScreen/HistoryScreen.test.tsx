import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Curriculum, Evaluation } from '../../../services/api';
import { HistoryScreen } from './HistoryScreen';

it('exibe o resumo acadêmico sem seleção nem marcação manual', () => {
  const catalog: Curriculum = { id: 'curso', name: 'Curso', illustrative: false, subjects: [], offerings: [] };
  const evaluation: Evaluation = { courseId: 'curso', illustrative: false, completed: ['ABC123'], unmappedCompleted: [],
    inProgress: [], completedHours: 60, totalHours: 120, completedCount: 1, availableCount: 1, progress: 50, subjects: {} };
  render(<HistoryScreen catalog={catalog} evaluation={evaluation} busy={false} />);
  expect(screen.getByRole('heading', { name: 'Resumo no planejamento' })).toBeInTheDocument();
  expect(screen.getByText('60 h')).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
