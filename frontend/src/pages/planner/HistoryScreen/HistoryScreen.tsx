import { lazy, Suspense } from "react";
import type { Curriculum, Evaluation } from "../../../services/api";
import type { Transcript } from "../../../features/transcript/transcript";
import type { ImportResult } from "../../../features/transcript/applyTranscript";
import { Panel } from "../../../components/Panel/Panel";
import "./HistoryScreen.css";

const TranscriptPanel = lazy(() => import("../../../features/transcript/TranscriptPanel"));
type Props = {
  catalog: Curriculum;
  evaluation: Evaluation;
  busy: boolean;
  userId?: string;
  importHistory?: (transcript: Transcript, includeInProgress: boolean) => Promise<ImportResult>;
};

export function HistoryScreen({ catalog, evaluation, busy, userId, importHistory }: Props) {
  return (
    <>
      {userId && importHistory && <Suspense fallback={<p>Carregando histórico…</p>}>
        <TranscriptPanel key={userId + catalog.id} userId={userId} catalog={catalog} busy={busy} onApply={importHistory} />
      </Suspense>}
      <Panel>
        <h2>Resumo no planejamento</h2>
        <div className="history-summary">
          <div><strong>{evaluation.completedCount}</strong><span>Componentes concluídos</span></div>
          <div><strong>{evaluation.completedHours} h</strong><span>Horas concluídas</span></div>
          <div><strong>{evaluation.inProgress?.length ?? 0}</strong><span>Em andamento</span></div>
        </div>
        <p className="muted">O resumo considera as marcações do planejamento. As notas e os coeficientes são exibidos no histórico importado, conforme o PDF.</p>
      </Panel>
    </>
  );
}
