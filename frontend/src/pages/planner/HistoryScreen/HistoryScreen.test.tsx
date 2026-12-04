import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Curriculum, Evaluation } from "../../../services/api";
import { HistoryScreen } from "./HistoryScreen";

const catalog: Curriculum = {
  id: "computacao", name: "Computação", illustrative: true, offerings: [],
  subjects: [
    { id: "BCC201", name: "Programação", hours: 60, period: 1, prerequisites: [], requirementsKnown: true, archived: false },
    { id: "BCC202", name: "Estruturas", hours: 60, period: 2, prerequisites: ["BCC201"], requirementsKnown: true, archived: false },
    { id: "BCC203", name: "Cálculo", hours: 60, period: 1, prerequisites: [], requirementsKnown: true, archived: false },
  ],
};

function evaluation(inProgress: string[]): Evaluation {
  return {
    courseId: "computacao", illustrative: true, completed: [], unmappedCompleted: [], inProgress,
    completedHours: 0, totalHours: 180, completedCount: 0, availableCount: 1, progress: 0,
    subjects: {
      BCC201: { state: inProgress.includes("BCC201") ? "in_progress" : "available", missing: [] },
      BCC202: { state: "blocked", missing: ["BCC201"] },
      BCC203: { state: "available", missing: [] },
    },
  };
}

it("marca disciplina liberada como em andamento e esconde a opção das bloqueadas", () => {
  const saveInProgress = vi.fn().mockResolvedValue(undefined);
  render(<HistoryScreen catalog={catalog} evaluation={evaluation([])} busy={false}
    save={vi.fn()} saveInProgress={saveInProgress} />);

  fireEvent.click(screen.getByRole("button", { name: "Marcar como em andamento: BCC201" }));

  expect(saveInProgress).toHaveBeenCalledWith("BCC201", true);
  expect(screen.queryByRole("button", { name: "Marcar como em andamento: BCC202" })).toBeNull();
});

it("filtra as disciplinas em andamento e permite remover a marcação", () => {
  const saveInProgress = vi.fn().mockResolvedValue(undefined);
  render(<HistoryScreen catalog={catalog} evaluation={evaluation(["BCC201"])} busy={false}
    save={vi.fn()} saveInProgress={saveInProgress} />);

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "in_progress" } });

  expect(screen.getByText(/1 componentes encontrados/)).toBeInTheDocument();
  const remove = screen.getByRole("button", { name: "Remover de em andamento: BCC201" });
  expect(remove).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(remove);
  expect(saveInProgress).toHaveBeenCalledWith("BCC201", false);
});
