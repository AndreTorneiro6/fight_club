# Landing redesign and league-type aware arena

Data: 20 de dezembro de 2026
Ramo: `feature/landing-redesign` (rebaseado para `origin/main` `9cdac91`, versão 2.8.1)
Estado: trabalho concluído e validado localmente. **Não implantado** — só o ramo `deploy` publica, através do fluxo de GitHub Actions.

## Objetivo

- Reconstruir a página inicial (`/`) para corresponder a `templates/landing.png`.
- Fazer a apresentação (landing e ecrã de entrada) depender do tipo da época em curso: época masculina mostra a arte dos homens, época feminina mostra a arte das mulheres, sem época ou "ambos" mostra a arte combinada.
- Preparar primeiro a criação de épocas para que o administrador possa escolher se a época é masculina, feminina ou both.

## Decisões

- `Season.leagueType` (`"men" | "women" | null`) passa a ser a autoridade. Ausente/nulo = liga combinada legada (masculina e feminina).
- O campo é **opcional** em `Season` e `.optional()` no schema `admin.season.update`, para que as ~30 fixtures e specs existentes que editam épocas sem o campo preservem o valor guardado. `admin.season.create` continua com `.default("both")`.
- `"both"` é persistido como `null`.
- O `leagueType` da época ativa escolhe a arte. Sem época ativa ou `"both"` → visual combinado. A landing não tem alternância própria de género.
- A landing e a entrada (login) obtêm o tipo de liga a partir de um novo endpoint público sem autenticação `GET /api/auth/landing` (mesmo padrão de `/api/auth/divisions`), porque `Landing()` renderiza em `/` onde `s` é nulo.
- Memória por dispositivo: `localStorage["fightclub-leaguetype"]` = `"men" | "women"` (removido no caso combinado). Assim, depois do primeiro login, a app abre na mesma arena.

## Alterações

### Domínio e dados

- `lib/types.ts`: `Season.leagueType?: "men" | "women" | null`.
- `lib/engine.ts`: `leagueType` nos dois schemas de época; `admin.season.create` grava `leagueType: cmd.leagueType === "both" ? null : cmd.leagueType`; `admin.season.update` só espalha `leagueType` quando `cmd.leagueType !== undefined`.
- `lib/db.ts`: verificado — o mapeamento de épocas para não-admins usa `...x`, pelo que `leagueType` sobrevive.
- `scripts/seed.ts`: a Época 1 passa a incluir `leagueType: null`.

### API pública

- `app/api/auth/[action]/route.ts`: novo `GET /api/auth/landing` que devolve `{ leagueType }` da época ativa, com `Cache-Control: no-store`.

### Interface

- `components/application.tsx`:
  - `Landing()` reescrita como componente cliente autónomo: obtém `/api/auth/landing`, escolhe `heroSrc` e o texto por variante (`MEN'S LEAGUE` / `WOMEN'S LEAGUE` / `MEN'S & WOMEN'S LEAGUE`), coroas OURO/PRATA/BRONZE e CTA dourado `ENTRAR NA ARENA`.
  - A lista de épocas mostra uma etiqueta `Masculina`/`Feminina`.
  - O modal de criação de época tem um campo `Liga desta época` (`both`/`men`/`women`) submetido via FormData.
  - `Auth()` obtém `/api/auth/landing`, grava `fightclub-leaguetype`, inicia o estado a partir dele e aplica as classes `auth-men`/`auth-women` no `main` (arte de fundo), com o texto de boas-vindas por variante.
  - `Logo()` aceita `league` e mostra `MEN'S LEAGUE`/`WOMEN'S LEAGUE` no submark; o sidebar passa o `leagueType` da época ativa.
- `components/season-overview.tsx`: o rascunho do `SeasonEditor` inclui `leagueType` (inicialização, recarregar atual e controlo de seleção).
- `app/globals.css`: bloco `.landing-*` completo (variantes `landing-men`, `landing-women`, `landing-combined`, arte como fundo de página inteira com preenchimento desfocado e placa escura, grelha de altura `100dvh` sem scroll, wordmark metálico/rosa sem itálico sintético, CTA dourado), overrides para telemóvel, arte de fundo em `.auth-main.auth-men`/`.auth-main.auth-women` (sem nó DOM extra, sem deslocamento de layout), remoção do `:before` circular antigo e da regra de tema obsoleta, e fusão de uma regra `.next-card` duplicada. A regra `.belt` foi confirmada intacta.

### Assets derivados

Gerados em `public/landing/` a partir dos protectórios `templates/landing.png` e `templates/woman/` (que permanecem não-versionados, nunca editados nem submetidos):

- `hero-combined.jpg` — recorte do cartaz `(0,300,852,812)`.
- `hero-women.jpg` — recorte de `templates/woman/pallete_1.png` a 21.5%–54.5% da altura.
- `hero-men.webp` — jogador recortado do cartaz `(2,292,376,808)` com alpha e laterais esbatidas (98 KB); é a imagem principal da variante masculina na landing.
- `hero-men-auth.jpg` — o mesmo jogador em composição paisagem (1440×900, corpo nítido, arena espelhada e desfocada a preencher os lados); fundo do ecrã de entrada masculino.
- `hero-men-plate.jpg` — versão desfocada e escurecida da mesma arte para o painel de fundo da landing masculina.
- `neiva-mark-white.png`.

A variante masculina usa uma moldura paisagem (`.landing-art`), mas a arte de origem é retrato; em vez de cortar a cara do jogador, o `img` usa `object-fit: contain` com a figura nítida e um `::before` com a chapa desfocada a preencher o enquadramento. A arte de fundo do login (`auth-men`) usa a composição paisagem própria.

## Testes

- Novo teste unitário em `tests/season-details.test.ts`: "seasons choose a league type on create/update and keep it on plain edits".

## Validação executada

- `npm run typecheck` — passou.
- `TMPDIR=/dev/shm npm test` — 744/744 passaram.
- `TMPDIR=/dev/shm npm run build` — passou.
- Playwright contra o build de produção (`npx playwright test`):
  - `e2e/league.spec.ts -g "desktop and mobile league flows"` — passou (17.2s) após o ajuste final de layout.
  - `e2e/admin-overview.spec.ts` — passou (2 testes).
  - `e2e/champions-clear.spec.ts` — passou (3.0s).
- Verificação visual ao vivo nas três variantes (masculina, feminina, mista) em `1440×1050` e `390×844`, na landing e no ecrã `/auth`, com o tipo de liga a ser trocado pela base de dados real (`admin.season.update`) e confirmação do valor devolvido por `GET /api/auth/landing`. A época de demonstração foi reposta em `null` (mista).

### Notas de ambiente

- `e2e/league.spec.ts` tem falhas pré-existentes no HEAD noutros testes: `admin is not defined` (~linha 385), intercetação pela visita guiada e timeouts longos por interferência da ligação MongoDB no arranque do servidor de demonstração. O teste 45 (fluxos de desktop e telemóvel) é sensível à temporização.
- Para as capturas de ecrã, o `browse` da gstack precisa de `GSTACK_CHROMIUM_NO_SANDBOX=1`, e o Playwright precisa de `PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers`.
- Os scripts temporários de verificação foram criados dentro da worktree para resolver `@playwright/test` e removidos no fim.

## Fora do âmbito / não feito

- Sem deploy. Só o ramo `deploy` publica, através do `deploy` job das Actions depois dos checks obrigatórios.
- Não foram tocados `templates/landing.png` nem `templates/woman/`.

## Atualização — 22 de dezembro de 2026

### Interior da app na época feminina

- A app passa a receber a classe `league-women` / `league-men` (ou nenhuma para a liga combinada) a partir do `leagueType` da época ativa; o submark do logótipo e a paleta interior acompanham essa variante.
- Paleta neon recolhida de `templates/woman/main_view.png` e `templates/woman/pallete_2.png`: fundo quase preto `#080409` com névoa magenta localizada, cartões pretos, borda rosa fina com bloom curto, ícones de linha rosa neon, botões primários rosa, avatar com aro rosa. OURO mantém ouro `#f3c34d`, PRATA usa prata e BRONZE usa bronze.
- O brilho dos cartões foi apertado depois de feedback visual para manter a borda fina e nítida do template, sem halo pesado entre cartões.
- A etiqueta metálica `DIVISÃO` no resumo do jogador deriva do código da divisão (`ouro`/`prata`/`bronze`), tal como os badges de perfil/ranking.

### Seletor de divisão

- O administrador pode alterar a divisão de um jogador no modal de edição e diretamente na linha da lista de `Administração → Jogadores`; a gravação passa pelo motor de domínio (`admin.player.save`), com validação de capacidade, desafios ativos, histórico e auditoria.
- Em modo demonstração, o seletor `DIVISÃO` na barra superior do jogador aplica uma pré-visualização não destrutiva à divisão escolhida em **toda a app**:
  - `lib/demo-preview.ts` lê um cookie por jogador (`fc_demo_division_<playerId>`) e aplica a divisão ao snapshot do jogador antes de qualquer projeção.
  - API abrangida: `/api/league` (todas as vistas principais, jornadas, estatísticas, perfil), `/api/engagement` (cartões, atributos, palpites), `/api/album` (caderneta) e `/api/calendar` (calendário). Os restantes endpoints não expõem a divisão do jogador.
  - O ranking, o resumo inicial, o perfil, a agenda (`Minha liga`), os cartões e a caderneta atualizam de imediato; os dados reais na base de dados não são alterados.
  - O cookie é isolado por jogador; o valor antigo em `localStorage` é migrado automaticamente.

### Testes adicionados

- `tests/demo-preview.test.ts`: valida o cookie por jogador e o modo demonstração, e confirma que a pré-visualização move apenas o snapshot do jogador, preservando os restantes jogadores e os dados originais.

### Validação executada (22 de dezembro de 2026)

- `npm run typecheck` — passou.
- `TMPDIR=/dev/shm npm test` — todos os testes passaram (incluindo os 2 novos).
- `TMPDIR=/dev/shm npm run build` — passou.
- Playwright: `e2e/league.spec.ts -g "desktop and mobile league flows"` (após retry de um teste sensível a temporização), `e2e/admin-overview.spec.ts` (2) e `e2e/champions-clear.spec.ts` (1) passaram.
- Verificação manual em browser (1440×1050) com `jogador@fightclub.local`: seleção PRATA → BRONZE → OURO confirmou que `/inicio`, `/ranking`, `/desafios`, `/jogos` (`Minha liga`), `/perfil` e `/cartoes` acompanham a divisão, incluindo `PRATA`/`BRONZE`/`OURO` nos badges e o tema do cartão pessoal; `/api/league`, `/api/engagement` e `/api/calendar` responderam coerentemente e a base de dados manteve a Marta em OURO na posição 7.

## Atualização — 22 de dezembro de 2026: registo sem divisão, liga monitorizada e convites por liga

### Registo e aprovação

- O jogador já não escolhe divisão nem categoria no registo público, no registo por convite ou na reposição de conta. O campo `Categoria / Ranking` e o pedido a `/api/auth/divisions` foram removidos do ecrã de entrada; o payload de registo deixou de aceitar `divisionId` (campos extra são ignorados).
- Toda a nova inscrição fica `inactive`, com `awaitingApproval: true`, `divisionId: ""` e `position: 0`. A administração atribui a divisão e aprova; a aprovação (`admin.player.save` com `status: "active"`) só é permitida com uma divisão válida.
- `Player.leagueType` é preenchido no registo a partir do convite válido ou, sem convite, da época ativa; `"both"` é guardado como `null`. O administrador pode ajustar `leagueType` no `PlayerEditor` e o valor é preservado nas gravações que não o enviam.
- Atribuir a primeira divisão a uma inscrição pendente não gera histórico de transferência, não faz compactação da divisão antiga e ignora a reordenação de dupla (`teamPosition`). A recusa e a eliminação de jogadores sem divisão deixaram de compactar uma divisão vazia.
- A fila global de inscrições por analisar continua limitada a 100 contas; inscrições pendentes não ocupam capacidade de divisões aprovadas e a aprovação volta a validar o limite da divisão.

### Convites por liga

- `admin.registration.create` aceita `leagueType: "men" | "women" | "both"` (por omissão `"both"`), guardado no link; a lista de convites mostra a liga de cada link.
- `GET /api/auth/landing?invite=...` resolve a liga da época ativa, mas um convite válido com liga masculina/feminina sobrepõe-se para abrir a arte correta da arena. O registo por esse convite herda a liga do link.
- O endpoint público foi extraído para `lib/landing-league.ts` (`resolveLandingLeague`) e deixou de duplicar a consulta à coleção de épocas.

### Administração por liga

- O topo de `Administração` inclui o seletor `LIGA MONITORIZADA` (`Masculina`/`Feminina`, persistido em `localStorage["fightclub:admin:monitored-league"]`).
- O painel inicial e `Administração → Jogadores` filtram pendentes/ativos, contagens e lista pela liga monitorizada. Jogadores legados com `leagueType` nulo continuam visíveis em ambas as ligas (`lib/league.ts`: `matchesLeague` e `leagueLabel`).
- `Administração → Convites` usa a liga monitorizada como valor inicial do campo `Liga do convite`, permitindo criá-lo explicitamente para Masculina ou Feminina.
- Na lista de jogadores, a divisão pendente mostra `Sem divisão` e `Aprovar inscrição` fica desativado até existir uma divisão atribuída; a alteração inline continua a passar por `admin.player.save`.

### Testes e validação (22 de dezembro de 2026)

- `tests/database.test.ts`: confirma registo público e por convite sem divisão, liga herdada da época, liga do convite, persistência do `leagueType` no link, resolução pública da liga por convite válido/inválido, aprovação só após divisão e primeira colocação sem transferência.
- `tests/league.test.ts`: acrescenta o teste de atribuição de liga/divisão a inscrição pendente (incluindo `"both"` → `null`) e o teste de `matchesLeague`/`leagueLabel`.
- `tests/registration-capacity.test.ts`: mantém a validação de capacidade na aprovação e cobre o limite global de 100 inscrições pendentes.
- `tests/demo-preview.test.ts`: mantém a validação da pré-visualização por jogador (sem alterações de dados reais).
- Novos/atualizados testes de browser: `e2e/league-admin-invites.spec.ts` (seletor monitorizado, convite feminino, arte feminina, inscrição sem divisão, filtro por liga, atribuição de Prata e aprovação), `e2e/registration-ranking.spec.ts`, `e2e/email-uniqueness.spec.ts`, `e2e/registration-security.spec.ts` e `e2e/league.spec.ts`.
- `npm run typecheck` — passou.
- `TMPDIR=/dev/shm npm test` — 748/748 testes passaram.
- `TMPDIR=/dev/shm npm run build` — passou.
- Playwright contra o build de produção:
  - `e2e/league-admin-invites.spec.ts`, `e2e/registration-ranking.spec.ts`, `e2e/email-uniqueness.spec.ts` — 3 passaram.
  - `e2e/league.spec.ts -g "desktop and mobile league flows"` — passou em execução isolada (o spec mantém a sensibilidade conhecida a temporização/repetição no mesmo servidor).
  - `e2e/registration-security.spec.ts` — ignorado neste ambiente de demonstração (teste de paridade de produção).
- Sem deploy: só o ramo `deploy` publica, através do job `deploy` das GitHub Actions depois dos checks obrigatórios. Os ficheiros protegidos `templates/landing.png` e `templates/woman/` não foram tocados.
