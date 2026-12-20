# Apostas por marcador de sets e páginas institucionais Neivini

## Alterações

- A Central de Apostas volta a aceitar o formato `set_scores`, além de `set_tally` e `set_winners`.
- O marcador por set apresenta uma grelha compacta ATAQUE/DEFESA, mostra o 3.º set apenas após 1–1, aceita super tie-break e calcula o vencedor no servidor.
- A definição e a apresentação do bónus por resultado exato foram removidas. Novos palpites guardam bónus zero; palpites históricos mantêm os valores já contratados para continuarem liquidáveis sem reescrita.
- A caderneta Neivini administrativa inclui uma página de cromo do Neiva Padel Club e uma página de cromo por campo ativo, antes das páginas das divisões.
- O acesso à caderneta mantém-se exclusivo do espaço Administrador.

## Validação automática

```bash
npm run typecheck
TMPDIR=/dev/shm npm test
npm run build
PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/apostas-options.spec.ts
PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/match-voting.spec.ts
PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/official-betting-results.spec.ts
PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/sticker-album.spec.ts
```

## Teste manual

1. Em **Administrador → Central de Apostas**, selecionar **Todos**, confirmar que não existe campo de bónus e guardar.
2. Num jogo aberto, escolher **Resultado de cada set**, preencher um resultado 1–1 nos dois primeiros sets e confirmar que o terceiro aparece.
3. Guardar um super tie-break válido no terceiro set e confirmar o texto do palpite no cartão.
4. Em **Administrador → Caderneta**, abrir a Neivini e folhear capa, clube, cada campo ativo e divisões.
5. Confirmar que um utilizador no espaço Jogador continua sem acesso à caderneta.
