import "./MatrixScreen.css";
import { useState } from "react";
import type { Curriculum, Evaluation } from "../../../services/api";
import { labels, periodLabel, subjectKind } from "../constants";

type Props = {
  catalog: Curriculum;
  evaluation: Evaluation;
  search: string;
  setSearch: (value: string) => void;
  go: (route: string) => void;
};

export function MatrixScreen({ catalog, evaluation, search, setSearch, go }: Props) {
  const [group, setGroup] = useState("all");
  const active = catalog.subjects.filter((item) => !item.archived);
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const groupOf = (item: Curriculum["subjects"][number]) =>
    item.kind === "elective" || item.kind === "activity" ? item.kind : String(item.period);
  const groupLabel = (value: string) => value === "elective" ? "Eletivas"
    : value === "activity" ? "Atividades" : periodLabel(Number(value));
  const periods = [...new Set(active.map(groupOf))].sort((a, b) =>
    (Number(a) || (a === "elective" ? 22 : a === "activity" ? 23 : 21))
    - (Number(b) || (b === "elective" ? 22 : b === "activity" ? 23 : 21)));
  const matches = active.filter((item) => (group === "all" || groupOf(item) === group)
    && (item.name + " " + item.id).toLocaleLowerCase("pt-BR").includes(query));

  return (
    <>
      <div className="matrix-toolbar">
        <label>Buscar disciplina
          <input type="search" placeholder="Nome ou código da disciplina" value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label>Período ou categoria
          <select value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="all">Todos os componentes</option>
            {periods.map((value) => <option key={value} value={value}>{groupLabel(value)}</option>)}
          </select>
        </label>
      </div>
      <ul className="matrix-legend" aria-label="Legenda dos estados">
        {(["completed", "in_progress", "available", "blocked", "unknown"] as const).map((state) =>
          <li key={state} className={state}>{labels[state]}</li>)}
      </ul>
      <p className="muted" role="status">{matches.length} de {active.length} componentes
        {catalog.illustrative ? " · Matriz ilustrativa" : ""}</p>
      {periods.map((value) => {
        const items = matches.filter((item) => groupOf(item) === value)
          .sort((a, b) => a.id.localeCompare(b.id, "pt-BR"));
        if (!items.length) return null;
        return (
          <section key={value} className="matrix-section" aria-label={groupLabel(value)}>
            <h2>{groupLabel(value)} <small>{items.length}</small></h2>
            <div className="matrix">
              {items.map((item) => {
                const state = evaluation.subjects[item.id]?.state ?? "unknown";
                return (
                  <button className={"subject-card " + state} key={item.id} onClick={() => go("subject/" + item.id)}>
                    <span className="subject-code">{item.id}</span>
                    <b>{item.name}</b>
                    <small>{item.hours} h · {subjectKind[item.kind ?? "required"]}</small>
                    <span className="subject-state">{labels[state]}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {!matches.length && <p>{active.length ? "Nenhum componente encontrado." : "A matriz do curso ainda não foi publicada."}</p>}
    </>
  );
}
