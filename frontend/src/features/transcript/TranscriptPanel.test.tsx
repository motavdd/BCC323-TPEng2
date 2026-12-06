import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Curriculum } from '../../services/api';
import { transcriptStorage } from '../../services/transcriptStorage';
import { parseTranscriptLines, readTranscript } from './transcript';
import TranscriptPanel from './TranscriptPanel';

vi.mock('../../services/transcriptStorage', () => ({ transcriptStorage: { load: vi.fn(), save: vi.fn(), remove: vi.fn() } }));
vi.mock('./transcript', async (original) => ({ ...await original<typeof import('./transcript')>(), readTranscript: vi.fn() }));
const transcript = parseTranscriptLines(['2023/1 ABC123 - Primeira 60/0 4.0 0/72 RN',
  '2023/2 ABC123 - Primeira 60/0 8.0 0/72 AP', '2024/1 DEF456 - Segunda 60/0 CS']);
const catalog: Curriculum = { id: 'course', name: 'Curso', illustrative: false, subjects: [], offerings: [] };
beforeEach(() => {
  vi.mocked(transcriptStorage.load).mockReset().mockResolvedValue(null);
  vi.mocked(transcriptStorage.save).mockReset().mockResolvedValue();
  vi.mocked(readTranscript).mockReset().mockResolvedValue(transcript);
});

it('exige confirmação da prévia antes de salvar e permite cancelar', async () => {
  render(<TranscriptPanel userId="student" catalog={catalog} busy={false} onApply={vi.fn()} />);
  const input = screen.getByLabelText('Importar histórico PDF');
  await waitFor(() => expect(input).not.toBeDisabled());
  fireEvent.change(input, { target: { files: [new File(['pdf'], 'history.pdf')] } });
  expect(await screen.findByRole('heading', { name: 'Prévia da importação' })).toBeInTheDocument();
  expect(transcriptStorage.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar importação' }));
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('salva só dados acadêmicos, preserva tentativas e deixa cursando desmarcado', async () => {
  const onApply = vi.fn().mockResolvedValue({ applied: [], issues: [] });
  render(<TranscriptPanel userId="student" catalog={catalog} busy={false} onApply={onApply} />);
  await waitFor(() => expect(screen.getByLabelText('Importar histórico PDF')).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText('Importar histórico PDF'), { target: { files: [new File(['pdf'], 'history.pdf')] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Salvar histórico importado' }));
  await screen.findByText('Histórico salvo. Você já pode atualizar o planejamento.');
  expect(transcriptStorage.save).toHaveBeenCalledWith('student', 'course', transcript);
  expect(screen.getAllByRole('table')).toHaveLength(3);
  expect(screen.getByRole('checkbox', { name: /Também marcar/ })).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar planejamento' }));
  await waitFor(() => expect(onApply).toHaveBeenCalledWith(transcript, false));
});
it('não aplica um histórico salvo para outro curso e mostra falha de leitura', async () => {
  vi.mocked(transcriptStorage.load).mockResolvedValue({ courseId: 'other', transcript });
  vi.mocked(readTranscript).mockRejectedValue(new Error('PDF inválido'));
  render(<TranscriptPanel userId="student" catalog={catalog} busy={false} onApply={vi.fn()} />);
  expect(await screen.findByRole('button', { name: 'Atualizar planejamento' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Importar outro PDF'), { target: { files: [new File(['pdf'], 'history.pdf')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('PDF inválido');
  expect(screen.getAllByRole('table')).toHaveLength(3);
});
