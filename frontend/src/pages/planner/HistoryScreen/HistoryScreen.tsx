import { lazy, Suspense, useState } from "react";
import type { Curriculum, Evaluation } from "../../../services/api";
import { Panel } from "../../../components/Panel/Panel";
import { periodLabel, subjectKind } from "../constants";
import { completionBlock } from "../../../utils/history";
import "./HistoryScreen.css";

import type { Transcript } from "../../../features/transcript/transcript";
import type { ImportResult } from "../../../features/transcript/applyTranscript";
const TranscriptPanel = lazy(() => import("../../../features/transcript/TranscriptPanel"));

type Props = {
  userId?: string;
  importHistory?: (transcript: Transcript, includeInProgress: boolean) => Promise<ImportResult>;
  catalog: Curriculum;
  evaluation: Evaluation;
  busy: boolean;
  save: (id: string, done: boolean) => Promise<void>;
  saveInProgress: (id: string, active: boolean) => Promise<void>;
};

export function HistoryScreen({ catalog, evaluation, busy, save, saveInProgress, userId, importHistory }: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const completed = new Set(evaluation.completed);
  const inProgress = new Set(evaluation.inProgress ?? []);
  const matches = (id: string) =>
    status === "all"
    || (status === "completed" && completed.has(id))
    || (status === "in_progress" && inProgress.has(id))
    || (status === "pending" && !completed.has(id) && !inProgress.has(id));
  const historicalName = (id: string) => evaluation.completedNames?.[id];
  const subjects = catalog.subjects.filter(({ id, name, archived }) =>
    (!archived || completed.has(id))
    && matches(id)
    && [id, name, historicalName(id)].join(" ").toLocaleLowerCase("pt-BR").includes(query));
  const periods = [...new Set(subjects.map(({ period }) => period))].sort((a, b) => (a || 21) - (b || 21));

  return (
    <>
      {userId && importHistory && <Suspense fallback={<p>Carregando importação…</p>}>
        <TranscriptPanel key={userId + catalog.id} userId={userId} catalog={catalog} busy={busy} onApply={importHistory} />
      </Suspense>}
      <Panel>
        <div className="history-summary">
          <div><strong>{evaluation.completedCount}</strong><span>Componentes concluídos</span></div>
          <h2>{evaluation.completedHours} horas concluídas</h2>
          <div><strong>{inProgress.size}</strong><span>Em andamento</span></div>
        </div>
        <h2>Acompanhamento na matriz</h2>
        <p>Marque os componentes que você concluiu. Cada alteração é salva automaticamente.</p>
        <p className="muted">Só é possível concluir ou cursar uma disciplina depois de concluir seus pré-requisitos.
          Use "Em andamento" para as disciplinas que você está cursando neste período.</p>
      </Panel>
      <div className="history-toolbar">
        <label>Buscar disciplina
          <input type="search" placeholder="Nome ou código da disciplina" value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>Situação
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Todas</option>
            <option value="completed">Concluídas</option>
            <option value="in_progress">Em andamento</option>
            <option value="pending">Pendentes</option>
          </select>
        </label>
      </div>
      <p role="status" className="muted">{busy ? "Salvando alteração…" : subjects.length + " componentes encontrados"}</p>
      {periods.map((period) => {
        const items = subjects.filter((item) => item.period === period)
          .sort((a, b) => a.id.localeCompare(b.id, "pt-BR"));
        return (
          <Panel key={period}>
            <h2>{periodLabel(period)} <small>{items.filter(({ id }) => completed.has(id)).length}/{items.length}</small></h2>
            <ul className="history-subjects">
              {items.map((item) => {
                const blocked = completionBlock(item, evaluation.subjects, catalog, evaluation.completed);
                return (
                  <li key={item.id}>
                    <label>
                      <input type="checkbox" checked={completed.has(item.id)} disabled={busy || !!blocked}
                        onChange={(event) => void save(item.id, event.target.checked)} />
                      <span className="history-name"><strong>{item.id}</strong> · {historicalName(item.id) || item.name}</span>
                      <small>{item.hours} h · {item.archived ? "Arquivada" : subjectKind[item.kind ?? "required"]}</small>
                    </label>
                    {!completed.has(item.id) && (inProgress.has(item.id) || (!blocked && !item.archived)) && (
                      <button type="button" className="text-button history-progress" aria-pressed={inProgress.has(item.id)}
                        aria-label={(inProgress.has(item.id) ? "Remover de em andamento: " : "Marcar como em andamento: ") + item.id}
                        disabled={busy} onClick={() => void saveInProgress(item.id, !inProgress.has(item.id))}>
                        {inProgress.has(item.id) ? "◐ Em andamento · remover" : "Estou cursando"}
                      </button>
                    )}
                    {blocked && <p className="history-hint muted">{blocked}</p>}
                  </li>
                );
              })}
            </ul>
          </Panel>
        );
      })}
      {!periods.length && <p>Nenhuma disciplina encontrada.</p>}
      {evaluation.unmappedCompleted.length > 0 && (
        <Panel tone="warning">
          <h2>Conclusões fora da matriz atual</h2>
          <ul>{evaluation.unmappedCompleted.map((id) => <li key={id}>{id} · {historicalName(id) || "Nome indisponível"}</li>)}</ul>
        </Panel>
      )}
    </>
  );
}