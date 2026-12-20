# Apostas — vencedor por sets, palpites públicos e políticas configuráveis

> Atualização de 20-12-2026: o marcador de jogos de cada set voltou a estar disponível para novos palpites e a configuração de bónus foi retirada. Ver `apostas-set-scores-neivini-clube-2026-12-20.md`.

Data: 19 de dezembro de 2026
Ramo: `feature/apostas-sets-public` (a partir de `main` `d22f9ff`, versão preparada 2.6.0)
Estado: versão 2.6.0 implantada e verificada em produção pelo fluxo obrigatório do ramo `deploy` (Actions 50488083756, revisão `6d3f3db`).

## Resumo das alterações

- **Formatos de palpite sem pontuação de jogos por set**
  - Formato por defeito: **vencedor + resultado em sets (`2-0` ou `2-1`)**.
  - O administrador pode ativar também **vencedor de cada set** (`set_winners`), ficando o jogador a escolher entre os dois formatos, ou fixar apenas um deles.
  - A submissão de pontuações de jogos por set (`setScores`) deixou de ser aceite em novos palpites; palpites antigos com esse formato continuam legíveis, apresentados e liquidáveis por compatibilidade.
  - O vencedor do jogo no formato por sets é derivado dos sets escolhidos no servidor; o cliente não pode impor um vencedor contraditório.

- **Palpites públicos opcionais**
  - Cada jogador pode marcar/desmarcar **Tornar este palpite público**.
  - Palpites públicos mostram nome do autor e previsão no cartão do jogo para todas as contas autenticadas, sem expor email, telefone ou identificadores de conta.
  - Nos palpites não públicos, o nome do autor não é apresentado; o palpite continua contabilizado nos totais agregados.
  - O administrador pode desativar globalmente a opção de palpites públicos.

- **Política de edição configurável**
  - `editable`: editar o palpite guardado no próprio registo até ao encerramento, com controlo de versão para evitar sobreposição silenciosa.
  - `single`: após guardar, é necessário remover o palpite e voltar a submetê-lo antes do encerramento.
  - O encerramento por horário, o adiamento sem reabertura e o histórico de auditoria mantêm-se.

- **Central de Apostas (administração)**
  - Novas regras editáveis: formato disponível, permitir palpites públicos, política de edição, pontos pelo vencedor e bónus pelo resultado exato.
  - Cada alteração valida os valores, incrementa a versão das definições e fica registada na auditoria.
  - A projeção para jogadores inclui as regras necessárias à interface, mas continua a excluir o anúncio administrativo e dados sensíveis.

- **Pontuação e liquidação**
  - Pontos guardados em cada novo palpite no momento da criação; editar conserva os pontos originais e remover/voltar a submeter usa as regras atuais.
  - Liquidação idempotente para `set_tally`, `set_winners`, `winner_only` e palpites legados `set_scores`, usando os valores configurados.
  - Notificações de resultado continuam a indicar o resultado oficial e a pontuação obtida; correções e cancelamentos mantêm o comportamento transacional existente.

- **Interface**
  - Diálogo de palpite reformulado: seletor de formato quando ambos estão ativos, escolha de vencedor + `2-0`/`2-1`, escolha do vencedor de cada set (2 ou 3 sets, exigindo o 3.º apenas em 1–1), toggle de público, botão **Editar palpite** quando a política permite, e fluxo de remoção/submissão.
  - Cartão do jogo mostra secção **Palpites públicos** com nome do autor e previsão.
  - Tabela de resultados anónimos e detalhe de liquidação atualizados para os novos formatos.

## Ficheiros principais

- `lib/match-vote-format.ts` (novo): tipos, validações e formatação dos formatos de palpite.
- `lib/match-voting.ts`: comandos, validação, política de edição, público, auditoria e liquidação.
- `lib/match-voting-targets.ts`: definições por defeito e compatibilidade com definições antigas.
- `lib/anonymous-match-votes.ts`: resumos agregados e projeção de palpites públicos.
- `lib/match-vote-outcome.ts`: classificação/liquidação dos resultados.
- `lib/feature-view.ts`, `lib/types.ts`: projeção sanitizada do estado.
- `components/match-score-prediction.tsx`: diálogo do jogador.
- `components/admin-match-voting.tsx`, `components/admin-match-voting.module.css`: regras administrativas e cartão do jogo.
- Testes: `tests/match-voting.test.ts`, `tests/spectator.test.ts`, `tests/feature-view.test.ts`.
- Browser: `e2e/apostas-options.spec.ts` (novo), `e2e/match-voting.spec.ts`, `e2e/player-betting.spec.ts`, `e2e/official-betting-results.spec.ts`, `e2e/spectator.spec.ts`.
- Documentação: `docs/PLAYER-CARDS-PREDICTIONS.md`, `docs/PLAYER-CARDS-AND-PREDICTIONS.md`.
- CI: novo passo em `.github/workflows/deploy.yml` para `e2e/apostas-options.spec.ts`.

## Validação executada

- `npm run typecheck` — passou.
- `TMPDIR=/dev/shm npm test` — passou (suite completa).
- `npm run build` — passou (Next.js 16.4.6, build de produção).
- Playwright dirigido:
  - `e2e/apostas-options.spec.ts` — passou.
  - `e2e/match-voting.spec.ts` — passou.
  - `e2e/player-betting.spec.ts` — passou.
  - `e2e/official-betting-results.spec.ts` — passou.
  - `e2e/spectator.spec.ts` — passou.

Nota de ambiente local: o cache do Playwright tinha revisões de Chromium diferentes da esperada pelo pacote instalado; os testes foram executados com `PLAYWRIGHT_BROWSERS_PATH` a apontar para um diretório com os links para os browsers disponíveis. Em CI/ambiente normal basta `npx playwright test <spec>`.

## Como testar manualmente

1. Arrancar a demonstração local (`npm run dev:demo`) e entrar como `admin@fightclub.local` / `FightClub2026!`.
2. Abrir **Administração → Central de Apostas**.
3. Confirmar que as regras mostram, por defeito:
   - formato **Vencedor + sets (2-0/2-1)**;
   - alteração de palpites **Editável até ao encerramento**;
   - palpites públicos permitidos;
   - pontuação vencedor 3, resultado exato 2.
4. Alterar para formato **Ambos**, política **Submissão única**, ativar/desativar públicos e ajustar pontuações; guardar e confirmar que a versão/estado persistiu.
5. Noutro browser/contexto entrar como jogador (ex.: `adversario@fightclub.local`) e abrir **Apostas**.
6. Escolher um jogo futuro:
   - No formato por sets, escolher vencedor + `2-0` ou `2-1`, ativar **Tornar este palpite público**, guardar.
   - Confirmar que o cartão mostra **O teu palpite**, indicador **Público** e a secção **Palpites públicos** com o nome do autor.
   - Abrir noutra conta e confirmar que vê o nome e a previsão pública; um palpite privado não deve aparecer nessa secção nem nos dados individuais devolvidos pela API.
   - Com política **Editável**, usar **Editar palpite** para alterar winner/sets ou público e confirmar que existe apenas um palpite por conta.
   - Com política **Submissão única**, confirmar que não aparece **Editar palpite**; remover o palpite e voltar a submetê-lo antes do encerramento.
7. Com formato **Ambos**, escolher **Vencedor de cada set**, indicar 2 sets (ou 3 apenas se os dois primeiros forem divididos), verificar que não existem campos de jogos por set e guardar.
8. Confirmar que, após o horário de encerramento, novos palpites/edições são recusados.
9. Opcionalmente, registar resultado oficial com sets e confirmar na Central de Apostas a liquidação, pontuação e aviso de resultado.

## Testes automatizados sugeridos

```bash
npm run typecheck
TMPDIR=/dev/shm npm test
npm run build
npx playwright test e2e/apostas-options.spec.ts e2e/match-voting.spec.ts e2e/player-betting.spec.ts e2e/official-betting-results.spec.ts e2e/spectator.spec.ts
```

Casos cobertos em `tests/match-voting.test.ts` incluem formato por defeito, rejeição de pontuação por jogo/sets, ativação de ambos os formatos, validações de sets, política `single` vs `editable`, concorrência, visibilidade pública/privada, desativação administrativa de públicos, auditoria/versão das regras, projeção sem anúncio e liquidação com pontuações configuráveis.
