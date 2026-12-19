# Adiar jogo marcado — novo horário ou deixar por marcar

Data: 19 de dezembro de 2026
Ramo: `feature/postergar-por-marcar` (a partir de `main` `d22f9ff`, v2.5.0)
Estado: implementação concluída e validada localmente; não publicado nem implantado.

## Resumo

- Um jogo no estado **Marcado** passa a ter a ação **Adiar jogo** na intervenção administrativa.
- Ao adiar, o administrador escolhe uma de duas opções:
  - **Adicionar novo horário** — mantém o comportamento existente de adiamento para uma nova data/hora/campo, registando o motivo, a data de disponibilidade e prolongando o prazo.
  - **Deixar por marcar** — remove a marcação atual (data, hora, campo e reserva), devolve o jogo ao estado **A marcar** (`accepted`) e este volta a aparecer na secção **Jogos por marcar** do Resumo administrativo (`/admin`).
- O jogo mantém a jornada original (`weekStart`) e o motivo do adiamento fica registado (`postponementReason`), com evento na auditoria (`admin.match.updated`, `postponed: true`, `unscheduled: true`).
- As duas duplas são notificadas com o aviso **Jogo adiado** quando o jogo fica por marcar.
- O comando `admin.match.update` aceita `unschedule: true` sem exigir data/campo/duração; nos restantes casos continua a exigir a marcação completa. Continua a validar permissões de administrador, controlo de estado concorrente (`expectedScheduleState`), motivo mínimo e que o jogo está realmente marcado, não concluído nem em curso.
- O formulário de **Editar jogo** deixa de ter a checkbox antiga de adiamento; o adiamento passa a ser uma ação própria e explícita.

## Ficheiros alterados

- `lib/engine.ts` — suporte a `unschedule` em `admin.match.update`, remoção da reserva/agenda, estado `accepted`, notificação, auditoria e validações.
- `components/application.tsx` — botão **Adiar jogo**, novo diálogo com escolha **Adicionar novo horário** / **Deixar por marcar**, campos condicionais e motivo obrigatório.
- `tests/fixed-weekly-matchups.test.ts` — testes de domínio para adiamento sem nova data, manutenção da jornada, remoção de reserva, notificações, auditoria e rejeições (estado concorrente, já por marcar, em curso, concluído, dados em falta).
- `e2e/admin-overview.spec.ts` — fluxo de browser: marcar jogo, adiar, escolher **Deixar por marcar**, confirmar estado e verificar que o jogo reaparece em **Jogos por marcar** no Resumo.

## Validação executada

- `npm run typecheck` — passou.
- `TMPDIR=/dev/shm npm test` — passou na revisão integrada com as apostas (740 testes, 0 falhas).
- `npm run build` — passou (Next.js 16.4.6, build de produção).
- Playwright dirigido:
  - `e2e/admin-overview.spec.ts` — passou (inclui o novo fluxo de adiamento).
  - `e2e/admin-direct-scheduling.spec.ts` — passou.
  - `e2e/apostas-options.spec.ts` — passou na revisão integrada.

Nota de ambiente local: o cache do Playwright local tinha revisões de Chromium diferentes da esperada pelo pacote instalado; os testes de browser foram executados com `PLAYWRIGHT_BROWSERS_PATH` a apontar para os browsers disponíveis. Em CI ou ambiente normal basta `npx playwright test <spec>`.

Revisão antes da publicação: o domínio passou também a recusar `unschedule` para uma mera proposta de horário e a recusar as duas modalidades de adiamento enquanto o jogo está em curso.

## Como testar manualmente

1. Arrancar a demonstração local (`npm run dev:demo`) e iniciar sessão como administrador (`admin@fightclub.local` / `FightClub2026!`), entrando no espaço **Administrador**.
2. Criar/aceitar um desafio ou usar um jogo já marcado.
3. Abrir o jogo em **Resumo → Jogos** ou no detalhe `/desafios/<id>`.
4. Se o jogo ainda não estiver marcado, usar **Marcar e confirmar jogo**, definir data/hora, campo e duração e confirmar.
5. Com o jogo no estado **Marcado**, clicar em **Adiar jogo**.
6. Confirmar que o diálogo **Adiar jogo #…** apresenta as opções:
   - **Adicionar novo horário** (mostra data/hora, campo e duração);
   - **Deixar por marcar** (esconde esses campos e explica que o jogo volta para Jogos por marcar).
7. Preencher **Motivo do adiamento** e escolher **Deixar por marcar**, clicando em **Adiar e deixar por marcar**.
8. Confirmar que:
   - o jogo passa a **A marcar** e deixa de ter data, hora ou campo;
   - não existe reserva associada;
   - as duplas recebem o aviso **Jogo adiado**;
   - ao voltar ao **Resumo** (`/admin`), o jogo aparece novamente na secção **Jogos por marcar** com o link **Marcar jogo #…**.
9. Repetir com um jogo marcado, escolher **Adicionar novo horário**, indicar uma nova data/hora/campo e confirmar que o jogo fica marcado no novo horário e deixa de estar por marcar.
10. Verificar que um jogo concluído ou em curso não permite adiar por esta ação e que um estado desatualizado é recusado com pedido de atualização.

## Testes automatizados sugeridos

```bash
npm run typecheck
TMPDIR=/dev/shm npm test
npm run build
npx playwright test e2e/admin-overview.spec.ts e2e/admin-direct-scheduling.spec.ts
```
