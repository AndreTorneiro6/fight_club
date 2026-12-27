type View = readonly [id: string, label: string];
type Feature = { label: string; views: readonly View[] };

/** One menu entry per feature; its screens are tabs. Every `?tab=` id still works. */
export const adminMenu: readonly {
  label: string;
  features: readonly Feature[];
}[] = [
  {
    label: "Competição",
    features: [
      {
        label: "Jornada",
        views: [
          ["week", "Gerir jornada"],
          ["turnover", "Preparar próxima jornada"],
          ["matchmaking", "Jornadas e emparelhamento"],
          ["weekly", "Papéis semanais"],
          ["posters", "Cartazes da jornada"],
        ],
      },
      {
        label: "Jogos",
        views: [
          ["games", "Jogos"],
          ["challenges", "Desafios"],
          ["results", "Resultados"],
        ],
      },
      {
        label: "Rankings",
        views: [
          ["rankings", "Rankings"],
          ["placement", "Eventos de colocação"],
          ["simulation", "Simulador de desafios"],
        ],
      },
    ],
  },
  {
    label: "Pessoas",
    features: [
      {
        label: "Jogadores",
        views: [
          ["players", "Jogadores"],
          ["registration", "Convites"],
          ["partners", "Parceiros"],
        ],
      },
      { label: "Pagamentos", views: [["payments", "Pagamentos"]] },
    ],
  },
  {
    label: "Clube",
    features: [
      {
        label: "Cromos",
        views: [
          ["album", "Caderneta"],
          ["album-settings", "Definições da caderneta"],
          ["gamification", "Gamificação"],
          ["photos", "Fotografias para desbloquear"],
          ["engagement", "Cartões e palpites"],
        ],
      },
      {
        label: "Neiva Coins",
        views: [
          ["coins", "Moedas e bar"],
          ["coins-wallets", "Carteiras"],
          ["coins-history", "Histórico de moedas"],
        ],
      },
      {
        label: "Apostas",
        views: [
          ["voting", "Central de Apostas"],
          ["voting-rules", "Regras das apostas"],
        ],
      },
      { label: "Patrocínios", views: [["sponsors", "Patrocínios"]] },
      { label: "Ideias", views: [["notes", "Ideias"]] },
    ],
  },
  {
    label: "Configuração",
    features: [
      { label: "Regras", views: [["rules", "Regras"]] },
      { label: "Campos", views: [["courts", "Campos"]] },
      { label: "Notificações", views: [["notifications", "Notificações"]] },
      { label: "Auditoria", views: [["audit", "Auditoria"]] },
      { label: "Versões", views: [["changelog", "Versões e alterações"]] },
    ],
  },
];

/** Every admin tool by name, for search and page titles. */
export const adminGroups = adminMenu.map((group) => ({
  label: group.label,
  items: group.features.flatMap((feature) => [...feature.views]),
}));

export const adminTabs: ReadonlySet<string> = new Set([
  "summary",
  "approvals",
  ...adminGroups.flatMap((group) => group.items.map(([id]) => id)),
]);

/** The menu entry a tab belongs to. "Campos por confirmar" is part of Jogos. */
export function adminFeature(tab: string) {
  const id = tab === "approvals" ? "games" : tab;
  return adminMenu
    .flatMap((group) => [...group.features])
    .find((feature) => feature.views.some(([view]) => view === id));
}

export function adminTabTitle(tab: string) {
  if (tab === "approvals") return "Campos por confirmar";
  return (
    adminGroups
      .flatMap((group) => group.items)
      .find(([id]) => id === tab)?.[1] ?? "Resumo"
  );
}
