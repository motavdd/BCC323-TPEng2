import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Panel } from '../../components/Panel/Panel';
import type { Curriculum } from '../../services/api';
import { transcriptStorage } from '../../services/transcriptStorage';
import { message } from '../../utils/errors';
import { approvedStatus, readTranscript, transcriptStatus, type Transcript } from './transcript';
import type { ImportResult } from './applyTranscript';
import './TranscriptPanel.css';

type Props = {
  userId: string; catalog: Curriculum; busy: boolean;
  onApply: (transcript: Transcript, includeInProgress: boolean) => Promise<ImportResult>;
};
const format = (number: number | null) => number === null ? '—' : number.toLocaleString('pt-BR');
const score = (number: number | null) => number === null ? '—' : number.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export default function TranscriptPanel({ userId, catalog, busy, onApply }: Props) {
  const [saved, setSaved] = useState<{ courseId: string; transcript: Transcript } | null>(null);
  const [preview, setPreview] = useState<Transcript>();
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<ImportResult>();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const pending = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const transcript = preview ?? saved?.transcript;
  const disabled = busy || working || loading;
  useEffect(() => {
    let active = true;
    transcriptStorage.load(userId).then((value) => { if (active) setSaved(value); })
      .catch((cause) => { if (active) setError(message(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  async function perform(action: () => Promise<void>) {
    if (pending.current || busy || loading) return;
    pending.current = true;
    setWorking(true); setError(''); setNotice(''); setResult(undefined);
    try { await action(); } catch (cause) { setError(message(cause)); }
    finally { pending.current = false; setWorking(false); }
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await perform(async () => {
      const value = await readTranscript(file);
      setPreview(value); setSearch(''); setFilter('all');
    });
  }

  const terms = transcript ? [...new Set(transcript.entries.map((row) => row.term))].sort().reverse() : [];
  const query = search.trim().toLocaleLowerCase('pt-BR');
  const entries = transcript?.entries.filter((row) =>
    `${row.code} ${row.name}`.toLocaleLowerCase('pt-BR').includes(query)
    && (filter === 'all' || (filter === 'approved' && approvedStatus.has(row.status))
      || (filter === 'failed' && ['RN', 'RF', 'NF'].includes(row.status)) || filter === row.status)) ?? [];
  const approved = new Set(transcript?.entries.filter((row) => approvedStatus.has(row.status)).map((row) => row.code));
  const outside = transcript ? [...new Set(transcript.entries.map((row) => row.code))]
    .filter((code) => !catalog.subjects.some((row) => row.id === code)) : [];
  const wrongCourse = !preview && saved && saved.courseId !== catalog.id;
  return (
    <Panel>
      <div className="transcript-heading">
        <div><h2>Histórico escolar por semestre</h2><p>Importe o PDF textual da UFOP para consultar todas as tentativas.</p></div>
        <div className="transcript-upload">
          <button type="button" disabled={disabled} onClick={() => fileInput.current?.click()}>
            {transcript ? 'Importar outro PDF' : 'Importar histórico PDF'}
          </button>
          <input ref={fileInput} hidden style={{ display: "none" }} type="file" accept="application/pdf,.pdf"
            aria-label={transcript ? 'Importar outro PDF' : 'Importar histórico PDF'}
            disabled={disabled} onChange={(event) => void selectFile(event)} />
        </div>
      </div>
      <p className="muted">O PDF é lido no navegador. Só os registros acadêmicos são salvos na sua conta; o arquivo e os dados pessoais do cabeçalho não são enviados.</p>
      {loading && <p role="status">Carregando histórico importado…</p>}
      {working && <p role="status">Processando histórico…</p>}
      {error && <p role="alert" className="notice danger">{error}</p>}
      {notice && <p role="status" className="notice success">{notice}</p>}
      {wrongCourse && <p className="notice warning">Este histórico foi salvo para outro curso. Você pode consultá-lo ou importar o documento do curso atual.</p>}
      {transcript && <>
        {preview && <div className="notice warning">
          <h3>Prévia da importação</h3>
          <p>Confira os registros antes de salvar. O documento importado anteriormente será substituído; as conclusões do planejamento serão mantidas.</p>
          <div className="actions">
            <button disabled={disabled} onClick={() => void perform(async () => {
              await transcriptStorage.save(userId, catalog.id, preview);
              setSaved({ courseId: catalog.id, transcript: preview }); setPreview(undefined);
              setNotice('Histórico salvo. Você já pode atualizar o planejamento.');
            })}>Salvar histórico importado</button>
            <button className="secondary" disabled={disabled} onClick={() => { setPreview(undefined); setError(''); }}>Cancelar importação</button>
          </div>
        </div>}
        <div className="transcript-stats">
          <div><strong>{transcript.overallCoefficient == null ? '—' : score(transcript.overallCoefficient)}</strong><span>Coeficiente geral no documento</span></div>
          <div><strong>{transcript.entries.length}</strong><span>Registros / tentativas</span></div>
          <div><strong>{approved.size}</strong><span>Componentes com aprovação / dispensa</span></div>
          <div><strong>{terms.length}</strong><span>Semestres no documento</span></div>
        </div>
        <p className="muted">Situações e notas refletem a data de emissão do PDF, não uma consulta atual à UFOP. Reprovações e trancamentos permanecem visíveis mesmo após uma aprovação.</p>
        {!!transcript.warnings.length && <div className="notice warning"><h3>Registros que precisam de conferência</h3><ul>{transcript.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>}
        {!!outside.length && <p className="notice warning">Sem correspondência na matriz: {outside.join(', ')}. Eles continuam no histórico importado.</p>}
        <div className="history-toolbar">
          <label>Buscar no histórico importado<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Código ou nome" /></label>
          <label>Situação no documento<select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">Todas as situações</option><option value="approved">Aprovações / dispensas</option>
            <option value="failed">Reprovações</option><option value="CS">Cursando</option>
            <option value="TR">Trancamentos</option><option value="X">Cancelamentos</option>
          </select></label>
        </div>
        <p className="muted">{entries.length} registros encontrados</p>
        {terms.filter((term) => entries.some((row) => row.term === term)).map((term) => <section key={term} className="transcript-semester">
          <h3>{term} {transcript.coefficients[term] !== undefined && <small>Coeficiente semestral: {score(transcript.coefficients[term])}</small>}</h3>
          <div className="transcript-table-scroll" tabIndex={0} role="region" aria-label={'Disciplinas de ' + term}>
            <table className="transcript-table"><caption>Disciplinas cursadas em {term}</caption>
              <thead><tr><th scope="col">Código</th><th scope="col">Disciplina</th><th scope="col">CH / extensão</th><th scope="col">Nota</th><th scope="col">Faltas / aulas</th><th scope="col">Situação</th></tr></thead>
              <tbody>{entries.filter((row) => row.term === term).map((row) => <tr key={row.code}>
                <th scope="row">{row.code}</th><td>{row.name}</td><td>{row.hours} / {row.extensionHours} h</td>
                <td>{score(row.grade)}</td><td>{format(row.absences)} / {format(row.classHours)}</td>
                <td><span className={'transcript-status ' + (approvedStatus.has(row.status) ? 'approved' : row.status === 'CS' ? 'current' : 'other')}>{row.status} · {transcriptStatus[row.status]}</span></td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>)}
        {!entries.length && <p>Nenhum registro corresponde aos filtros.</p>}
        {!preview && saved && <div className="transcript-apply">
          <h3>Atualizar o planejamento a partir deste histórico</h3>
          <p>Adiciona aprovações compatíveis com a matriz, sem apagar marcações anteriores. Os pré-requisitos continuam sendo validados pela API; bloqueios serão informados.</p>
          <div className="actions">
            <button disabled={disabled || !!wrongCourse} onClick={() => void perform(async () => {
              const value = await onApply(transcript, false);
              setResult(value); setNotice(`${value.applied.length} marcações adicionadas ao planejamento.`);
            })}>Atualizar planejamento</button>
            <button className="secondary" disabled={disabled} onClick={() => {
              if (window.confirm('Remover a cópia do histórico importado? As conclusões do planejamento serão mantidas.')) void perform(async () => {
                await transcriptStorage.remove(userId); setSaved(null); setNotice('Histórico importado removido.');
              });
            }}>Remover histórico importado</button>
          </div>
        </div>}
        {result && result.issues.length > 0 && <div className="notice warning"><h3>Pendências na atualização do planejamento</h3><ul>{result.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul></div>}
      </>}
    </Panel>
  );
}
