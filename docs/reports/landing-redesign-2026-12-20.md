# Landing redesign and league-type aware arena

Data: 20 de dezembro de 2026
Ramo: `feature/landing-redesign` (a partir de `main` `f68d481`, versão 2.6.0)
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
- `app/globals.css`: bloco `.landing-*` completo (variantes `landing-men`, `landing-women`, `landing-combined`, banda de arte com máscara e `object-fit: cover`, wordmark metálico/rosa, CTA dourado), overrides para telemóvel, arte de fundo em `.auth-main.auth-men`/`.auth-main.auth-women` (sem nó DOM extra, sem deslocamento de layout), remoção do `:before` circular antigo e da regra de tema obsoleta, e fusão de uma regra `.next-card` duplicada. A regra `.belt` foi confirmada intacta.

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
- `TMPDIR=/dev/shm npm test` — 739/739 passaram.
- `TMPDIR=/dev/shm npm run build` — passou.
- Playwright contra o build de produção (`npx playwright test`):
  - `e2e/league.spec.ts -g "desktop and mobile league flows"` — passou uma vez (14.3s) e falhou depois por tempo limite no fluxo de desafio/calendário. Confirmado com as alterações em stash: falha também no HEAD, pelo que é instabilidade pré-existente e não uma regressão da landing.
  - `e2e/admin-overview.spec.ts` — passou (7.1s).
  - `e2e/champions-clear.spec.ts` — passou (3.0s).
- Verificação visual ao vivo nas três variantes (masculina, feminina, mista) em `1440×1050` e `390×844`, na landing e no ecrã `/auth`, com o tipo de liga a ser trocado pela base de dados real (`admin.season.update`) e confirmação do valor devolvido por `GET /api/auth/landing`. A época de demonstração foi reposta em `null` (mista).

### Notas de ambiente

- `e2e/league.spec.ts` tem falhas pré-existentes no HEAD noutros testes: `admin is not defined` (~linha 385), intercetação pela visita guiada e timeouts longos por interferência da ligação MongoDB no arranque do servidor de demonstração. O teste 45 (fluxos de desktop e telemóvel) é sensível à temporização.
- Para as capturas de ecrã, o `browse` da gstack precisa de `GSTACK_CHROMIUM_NO_SANDBOX=1`, e o Playwright precisa de `PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers`.
- Os scripts temporários de verificação foram criados dentro da worktree para resolver `@playwright/test` e removidos no fim.

## Fora do âmbito / não feito

- Sem deploy. Só o ramo `deploy` publica, através do `deploy` job das Actions depois dos checks obrigatórios.
- Não foram tocados `templates/landing.png` nem `templates/woman/`.
