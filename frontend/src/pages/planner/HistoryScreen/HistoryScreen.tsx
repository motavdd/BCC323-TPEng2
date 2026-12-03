import { useState } from "react";
import type { Curriculum, Evaluation } from "../../../services/api";
import { Panel } from "../../../components/Panel/Panel";
import { periodLabel, subjectKind } from "../constants";
import { completionBlock } from "../../../utils/history";
import "./HistoryScreen.css";

type Props = {
  catalog: Curriculum;
  evaluation: Evaluation;
  busy: boolean;
  save: (id: string, done: boolean) => Promise<void>;
};

export function HistoryScreen({ catalog, evaluation, busy, save }: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const completed = new Set(evaluation.completed);
  const historicalName = (id: string) => evaluation.completedNames?.[id];
  const subjects = catalog.subjects.filter(({ id, name, archived }) =>
    (!archived || completed.has(id))
    && (status === "all" || completed.has(id) === (status === "completed"))
    && [id, name, historicalName(id)].join(" ").toLocaleLowerCase("pt-BR").includes(query));
  const periods = [...new Set(subjects.map(({ period }) => period))].sort((a, b) => (a || 21) - (b || 21));

  return (
    <>
      <Panel>
        <div className="history-summary">
          <div><strong>{evaluation.completedCount}</strong><span>Componentes concluídos</span></div>
          <h2>{evaluation.completedHours} horas concluídas</h2>
        </div>
        <p>Marque os componentes que você concluiu. Cada alteração é salva automaticamente.</p>
        <p className="muted">Só é possível concluir uma disciplina depois de concluir seus pré-requisitos.</p>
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