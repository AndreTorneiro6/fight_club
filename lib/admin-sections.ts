export const adminGroups = [
  {
    label: "Competição",
    items: [
      ["week", "Gerir jornada"],
      ["games", "Jogos"],
      ["challenges", "Desafios"],
      ["results", "Resultados"],
      ["rankings", "Rankings"],
      ["matchmaking", "Jornadas e emparelhamento"],
      ["weekly", "Papéis semanais"],
      ["turnover", "Preparar próxima jornada"],
      ["placement", "Eventos de colocação"],
      ["simulation", "Simulador de desafios"],
      ["posters", "Cartazes da jornada"],
    ],
  },
  {
    label: "Pessoas",
    items: [
      ["players", "Jogadores"],
      ["registration", "Convites"],
      ["partners", "Parceiros"],
      ["payments", "Pagamentos"],
    ],
  },
  {
    label: "Clube",
    items: [
      ["album", "Caderneta"],
      ["voting", "Central de Apostas"],
      ["coins", "Moedas e bar"],
      ["engagement", "Cartões e palpites"],
      ["gamification", "Gamificação"],
      ["photos", "Fotografias para desbloquear"],
      ["sponsors", "Patrocínios"],
      ["notes", "Ideias"],
    ],
  },
  {
    label: "Configuração",
    items: [
      ["rules", "Regras"],
      ["courts", "Campos"],
      ["audit", "Auditoria"],
      ["changelog", "Versões e alterações"],
    ],
  },
] as const;

export const adminTabs: ReadonlySet<string> = new Set([
  "summary",
  "approvals",
  ...adminGroups.flatMap((group) => group.items.map(([id]) => id)),
]);

export function adminTabTitle(tab: string) {
  if (tab === "approvals") return "Campos por confirmar";
  return (
    adminGroups
      .flatMap((group) => [...group.items])
      .find(([id]) => id === tab)?.[1] ?? "Resumo"
  );
}
