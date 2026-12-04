export const subjectKind = {
  required: "Obrigatória",
  elective: "Eletiva",
  activity: "Atividade",
};

export const periodLabel = (period: number) => period ? period + "º período" : "Sem período sugerido";

export const labels = {
  completed: "✓ Concluída",
  available: "○ Requisitos atendidos",
  blocked: "! Requisitos pendentes",
  unknown: "? Requisitos em revisão",
  in_progress: "◐ Em andamento",
  archived: "Disciplina arquivada",
};
export const links = [
  ["overview", "Visão geral"],
  ["matrix", "Matriz curricular"],
  ["history", "Histórico"],
  ["plan", "Planejar semestre"],
  ["profile", "Perfil"],
];
