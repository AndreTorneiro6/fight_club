# Neivini — caderneta 3D e cromos competitivos

Data: 19 dezembro 2026  
Branch: `feature/neivini-album`

## Entrega

- A caderneta administrativa passa a chamar-se **Neivini** e apresenta capa, páginas por divisão, espaços numerados, navegação anterior/seguinte e viragem 3D. A animação é removida quando o sistema pede movimento reduzido.
- O desenho segue a linguagem visual rosa/laranja/escura fornecida em `templates/`, mantendo as molduras originais Ouro, Prata e Bronze.
- Atributos começam todos em 50. Cada vitória confirmada sobe dois atributos e cada derrota baixa dois; seleção e intensidade são variadas por resultado, mas determinísticas e auditáveis.
- Rating inicial por divisão: Ouro 80, Prata 70, Bronze 60. Cada vitória soma 1 e cada derrota subtrai 1. Todos os valores ficam entre 0 e 99.
- O cálculo usa o historial confirmado da época, inclui os membros guardados nas equipas e exclui faltas de comparência, recusas e resultados não confirmados.
- As autoavaliações e o cartão pessoal existentes permanecem inalterados para jogadores, mas deixam de definir os cromos Neivini administrativos.
- O acesso publicado mantém-se apenas no espaço **Administrador**. A comunidade não é aberta; as trocas privadas administrativas existentes são preservadas.

## Arte

Os JPEG fornecidos continuam a ser a base. Duas limpezas locais geradas por imagegen removem apenas as referências estáticas a autoavaliação. O SVG escreve “RATING COMPETITIVO” e “ATRIBUTOS · RESULTADOS OFICIAIS · 0–99” nos respetivos recortes. Os testes comparam os píxeis e não permitem alterações fora de fotografia, dados variáveis e recortes competitivos.

## Verificação automática

```bash
npm run typecheck
TMPDIR=/dev/shm npm test
npm run build
PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/personal-cromo.spec.ts e2e/sticker-album.spec.ts e2e/gamification.spec.ts
TMPDIR=/var/tmp DEMO_TEST_STICKER_TRADING=1 PLAYWRIGHT_BROWSERS_PATH=/tmp/opencode/pw-browsers npx playwright test e2e/sticker-trading.spec.ts
```

Resultado local: typecheck verde; 742/742 testes verdes; build de produção verde; browser 1/1 cromo pessoal, 1/1 caderneta, 1/1 gamificação e 3/3 piloto de trocas verdes.

## Verificação manual

1. Entrar como administrador e abrir **Administrador → Caderneta**.
2. Confirmar a capa Neivini e abrir a caderneta.
3. Percorrer Ouro, Prata e Bronze com os botões e indicadores; confirmar rating base 80/70/60 e numeração dos espaços.
4. Abrir um cromo, alternar frente/verso e confirmar os valores competitivos.
5. Em **Administrador → Cartões dos jogadores**, confirmar que o cromo competitivo é apenas leitura e pode ser partilhado em PNG.
6. Trocar para espaço Jogador e confirmar que a Caderneta continua indisponível.
7. Ativar movimento reduzido no sistema e confirmar que a mudança de página deixa de animar.

Screenshots locais revistos: `/var/tmp/neivini-desktop.png`, `/var/tmp/neivini-mobile.png` e `/var/tmp/cromo-personal-mobile.png`.
