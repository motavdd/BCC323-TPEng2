import "./MatrixScreen.css";
import type { Curriculum, Evaluation } from "../../../services/api";
import { Panel } from "../../../components/Panel/Panel";
import { labels } from "../constants";

type Props = {
  catalog: Curriculum;
  evaluation: Evaluation;
  search: string;
  setSearch: (value: string) => void;
  go: (route: string) => void;
};

export function MatrixScreen({
  catalog,
  evaluation,
  search,
  setSearch,
  go,
}: Props) {
  const periods = Math.max(8, ...catalog.subjects.map((item) => item.period));
  const query = search.toLocaleLowerCase();
  const matches = catalog.subjects.filter((item) =>
    `${item.name} ${item.id}`.toLocaleLowerCase().includes(query),
  );
  return (
    <>
      <Panel>
        <div className="summary">
          <div>
            <b>Curso: {catalog.name}</b>
            <p>
              Versão da matriz: a validar · Recorte de {catalog.subjects.length}{" "}
              disciplinas
            </p>
          </div>
          <div>
            <b>{evaluation.completedHours} h concluídas · Sua trajetória</b>
            <p>Marque apenas as disciplinas já concluídas.</p>
          </div>
        </div>
      </Panel>
      <label className="search">
        Buscar disciplina
        <input
          type="search"
          placeholder="Nome ou código da disciplina"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <p className="legend">
        ✓ Concluída · ○ Disponível · ! Pré-requisito pendente · ? Requisitos a
        validar · Disciplina arquivada
      </p>
      <div
        className="matrix-scroll"
        tabIndex={0}
        aria-label="Matriz por período"
      >
        <div className="matrix" style={{ gridTemplateColumns: `repeat(${periods}, minmax(128px, 1fr))` }}>
          {Array.from({ length: periods }, (_, index) => (
            <section key={index}>
              <h3>{index + 1}º período</h3>
              {matches.filter((item) => item.period === index + 1).map((item) => {
                const state = evaluation.subjects[item.id]?.state ?? "unknown";
                return (
                  <button className={`subject-card ${state}`} key={item.id} onClick={() => go(`subject/${item.id}`)}>
                    <span>{item.id}</span>
                    <b>{item.name}</b>
                    <small>{item.hours} h</small>
                    <span>{labels[state]}</span>
                  </button>
                );
              })}
            </section>
          ))}
        </div>
      </div>
      {search && !matches.length && <p>Nenhuma disciplina encontrada.</p>}
      <Panel tone="highlight">
        <h2>Atualize seu progresso em um só lugar</h2>
        <p>
          Consulte o detalhe de uma disciplina ou atualize várias conclusões
          pela tela de histórico.
        </p>
        <div className="actions">
          {catalog.subjects.some((item) => item.id === "BCC201" && !item.archived) && <button onClick={() => go("subject/BCC201")}>
            Ver Introdução à Programação
          </button>}
          <button className="secondary" onClick={() => go("history")}>
            Ver histórico
          </button>
        </div>
      </Panel>
    </>
  );
}
