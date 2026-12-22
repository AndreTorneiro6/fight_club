# Layout dos cromos Neivini — 19 dezembro 2026

A frente dos cromos usa os modelos fornecidos e apresenta agora valores competitivos Neivini. A caderneta continua exclusiva do espaço **Administrador**; jogadores e espetadores não recebem acesso.

## Modelos e apresentação

- Ouro: `templates/cromo_ouro.jpeg`, publicado sem alterar bytes em `public/cromos/original-ouro.jpeg`.
- Prata/Bronze: `templates/cromo_prata_bronze.jpeg`, publicado sem alterar bytes em `public/cromos/original-prata-bronze.jpeg`. Cada divisão usa a sua área do original combinado, sem filtros nem redesenho.
- `PlayerStickerArtwork` partilha a arte entre o cromo pessoal, a prévia administrativa e a caderneta/saquetas. Mantém fotografia à direita, rating e iniciais à esquerda, nome, divisão e os seis atributos. A apresentação competitiva Neivini só é ativada nas vistas administrativas; o cartão pessoal existente dos jogadores conserva a autoavaliação.
- Os seis atributos começam em 50. Cada vitória confirmada sobe dois atributos pseudoaleatórios e cada derrota baixa dois. A escolha é derivada de IDs persistidos, por isso o mesmo historial produz sempre o mesmo cromo. Faltas de comparência, recusas e resultados não confirmados não contam.
- O rating começa em 80 na Ouro, 70 na Prata e 60 na Bronze, somando uma unidade por vitória e retirando uma por derrota. Rating e atributos são limitados a 0–99 e recalculados a partir dos resultados da época.
- Autoavaliações históricas e o editor pessoal dos jogadores ficam preservados, mas não alimentam a frente Neivini administrativa. O verso cartoon/assinatura existente mantém-se.
- A caderneta mantém as permissões administrativas anteriores. Saquetas, inventários, quantidades, vales e regras de trocas não mudam.
- A ampliação por diálogo nativo permite ler os cromos no telemóvel. Fecha com Escape ou Fechar e mantém os cromos em falta sem fotografia/atributos revelados.
- Exportação pessoal usa exatamente o SVG da prévia em PNG1024×1536; exportação de duas faces mantém1520×1060. Ambas incorporam apenas os ficheiros locais de arte explicitamente permitidos, fotografias locais autorizadas e cartoons locais já gerados. URLs externas continuam recusadas.
- IDs únicos do SVG usam `useId`, verificado na documentação React via Context7: https://react.dev/reference/react/useId.

## Preservação da arte

O JPEG original é sempre a base. Só retângulos com nomes, iniciais, rating e números de exemplo recebem textura restaurada dos WebP `fields-ouro.webp` e `fields-prata-bronze.webp`. Dois recortes adicionais usam `labels-competitive-ouro.webp` e `labels-competitive-prata-bronze.webp` para substituir as referências estáticas a autoavaliação por “RATING COMPETITIVO” e “ATRIBUTOS · RESULTADOS OFICIAIS · 0–99”. Molduras, ícones, metal, luzes, título e restante ilustração permanecem nos píxeis originais.

As duas limpezas foram feitas com o skill imagegen e a ferramenta integrada image_gen (não CLI). Os PNG de saída ficaram na pasta Codex generated_images e foram codificados como WebP qualidade90 para os ficheiros do projeto. Cada saída é usada apenas nos retângulos variáveis, nunca como ilustração integral substituta.

Em 19 de dezembro foram feitas mais duas limpezas locais com imagegen: remover apenas “RATING PESSOAL / AUTOAVALIAÇÃO” e “Atributos declarados pelo jogador · 0–99”, preservando todos os restantes píxeis e sem acrescentar texto. O texto competitivo é desenhado pelo SVG, mantendo-o legível e testável.

Prompts finais:

### gold

Referência: `templates/cromo_ouro.jpeg`

> LOCAL TEXT CLEANUP ONLY, NOT A REDESIGN. Preserve the supplied gold padel player card exactly: its 1024x1536 composition, metallic gold frame, floodlights, padel court/fences, dark smoky textures, empty portrait cavity and its beveled gold border, header FIGHT CLUB · PADEL, division OURO, all six attribute rows and icons, and every color, light and decorative detail. Remove ONLY the example overall number 49, the example initials IT below it, the example player name Ivo Tavares, and the six example attribute values 15,17,53,51,57,18 in the right ends of the attribute rows. Reconstruct the exact dark/smoky texture behind removed name/initials and the existing metallic gold texture behind removed numbers. Preserve the printed RATING PESSOAL / AUTOAVALIAÇÃO text, the static labels Velocidade, Smash, Lob, Voleio, Defesa, Físico, the footer Atributos declarados pelo jogador · 0–99, all row borders and all empty portrait framing. Remove no other text or artwork. Do not add anything. Same full image at same composition and aspect ratio. Only tiny rectangles containing those removed example fields will be copied from your result over the UNTOUCHED original JPEG; all other pixels will come directly from the original.

### silver-bronze

Referência: `templates/cromo_prata_bronze.jpeg`

> LOCAL TEXT CLEANUP ONLY, NOT A REDESIGN. Preserve this exact 1458x1079 composite of two side-by-side player cards, SILVER on the left and BRONZE on the right. Do not move, crop, resize, merge or redesign either card. Preserve all original silver and bronze metallic frames, colors, lights, fencing, smoke, empty portrait cavities and beveled borders, headers FIGHT CLUB · PADEL, division labels PRATA and BRONZE, all six attribute rows, row metallic number panels and icons. On EACH card remove ONLY its example overall number 49, its example initials IT, the example name Ivo Tavares and its six example numeric attribute values 15,17,53,51,57,18. Smoothly restore original dark texture behind names/initials, original metal texture behind numeric values. Keep RATING PESSOAL / AUTOAVALIAÇÃO, labels Velocidade, Smash, Lob, Voleio, Defesa, Físico, footer Atributos declarados pelo jogador · 0–99 unchanged. Do not remove any other text or alter any illustration. Same exact full composite composition. Only tiny variable-data rectangles will be used from your result; all surrounding artwork will still come from the original JPEG.

## Verificação

Teste de igualdade binária dos originais e geometria dos campos. Comparação no navegador de cada cromo renderizado contra o JPEG original: zero píxeis alterados fora dos campos dinâmicos, fotografia e dois recortes competitivos, com pequena margem para antialias. Verifica valores 0–99, nome completo dentro da moldura, fotos privadas, exportação das duas faces, cromo pessoal, filtros e caderneta privada/saquetas/ampliação/recompensas. As operações de teste usam apenas dados da demonstração isolada, sem alterar coleções reais.

## Cromo ampliado (22 dezembro 2026)

`scripts/build-cromo-detail-art.py` (OpenCV, execução local) apaga o jogador e os valores de exemplo de `templates/caderneta/Pasted image (5|8|10).png` e recorta os oito distintivos (ícones de Prata/Bronze são os do Ouro, recoloridos). Os valores reais são texto HTML posicionado em percentagem sobre a arte, dimensionado em `cqw`.
