import "./OverviewScreen.css";
import type { Curriculum, Evaluation } from "../../../services/api";
import { Panel } from "../../../components/Panel/Panel";
import { ProgressBar } from "../../../components/ProgressBar/ProgressBar";
import { SubjectCategories } from "../../../components/SubjectCategories/SubjectCategories";

type Props = {
  catalog: Curriculum;
  evaluation: Evaluation;
  savedPlan: string[];
  go: (route: string) => void;
};

export function OverviewScreen({ catalog, evaluation, savedPlan, go }: Props) {
  return (
    <>
      <Panel tone="highlight">
        <h2>Uma matriz para registrar sua trajetória</h2>
        <p>
          Marque as concluídas, consulte os requisitos e descubra o próximo
          passo.
        </p>
        <button onClick={() => go("matrix")}>Abrir matriz interativa</button>
      </Panel>
      <Panel>
        <ProgressBar
          label={catalog.illustrative ? "Progresso no curso" : "Progresso nos componentes cadastrados"}
          percent={evaluation.progress}
          completedHours={evaluation.completedHours}
          totalHours={evaluation.totalHours}
        />
      </Panel>
      <Panel>
        <h2>Suas disciplinas por situação</h2>
        <SubjectCategories
          subjects={catalog.subjects}
          states={evaluation.subjects}
          onOpen={(id) => go(`subject/${id}`)}
        />
      </Panel>
      <div className="stats">
        <Panel>
          <p>Carga horária concluída</p>
          <strong>{evaluation.completedHours} h</strong>
        </Panel>
        <Panel>
          <p>Disciplinas concluídas</p>
          <strong>{evaluation.completedCount}</strong>
        </Panel>
        {catalog.illustrative && <Panel>
          <p>Fonte da matriz</p>
          <h3>Catálogo ilustrativo</h3>
        </Panel>}
      </div>
      <Panel>
        <h2>Histórico e planejamento</h2>
        <p>
          Você registra as conclusões uma vez e acompanha o resumo no histórico.
        </p>
        <div className="actions">
          <button className="secondary" onClick={() => go("history")}>
            Consultar histórico
          </button>
          <button onClick={() => go("plan")}>Planejar semestre</button>
        </div>
      </Panel>
      {savedPlan.length > 0 && (
        <button className="secondary" onClick={() => go("plan")}>
          Retomar plano salvo
        </button>
      )}
    </>
  );
}
