/**
 * Official club regulation, transcribed word for word from the PDF in
 * templates/. When the club sends a new PDF, update both together.
 */
export const regulationFile =
  "Regulamento_Fight_Club_Ataque_Defesa_Desafios_Atualizado.pdf";

export const regulationTitle =
  "Regulamento — Sistema de Ataque, Defesa e Desafios";

export const regulationIntro =
  "O Fight Club inspira-se na filosofia da MMA: não basta estar preparado para atacar. É preciso saber defender, adaptar-se aos adversários e evoluir constantemente. Cada posição no ranking representa um desafio; ninguém tem o seu lugar garantido.";

/** A string is one bullet; `options` are the lettered alternatives under it. */
export type RegulationItem = string | { text: string; options: string[] };

export const regulationSections: {
  title: string;
  items: RegulationItem[];
}[] = [
  {
    title: "1. Sistema de desafios",
    items: [
      "Cada dupla pode desafiar uma dupla até três posições acima da sua posição atual no ranking.",
      "Os desafios devem respeitar os papéis semanais de ataque e defesa, as prioridades, a disponibilidade e as regras de organização da competição.",
    ],
  },
  {
    title: "2. Quando não é possível concretizar um desafio?",
    items: [
      "Sempre que não seja possível concretizar um desafio dentro das três posições acima, o Neiva Padel Club poderá intervir. Isso pode acontecer por indisponibilidade de horários, conflitos de ocupação dos campos, incompatibilidade dos papéis semanais de ataque e defesa ou inexistência de uma dupla elegível com o papel necessário.",
      {
        text: "O clube poderá:",
        options: [
          "a) Organizar diretamente o confronto, ajustando a marcação e os horários entre as duplas;",
          "b) Ajustar excecionalmente os papéis de ataque e defesa, permitindo um confronto que respeite a lógica competitiva;",
          "c) Abrir o ranking para cima, autorizando um desafio a uma dupla situada para além das três posições habituais, quando necessário.",
        ],
      },
      "Estas medidas são excecionais, ficam sob responsabilidade da organização e devem ser registadas e justificadas. O objetivo é impedir que os papéis semanais ou a disponibilidade bloqueiem a competição.",
    ],
  },
  {
    title: "3. Desafio pelo título",
    items: [
      "O 1.º classificado é o campeão e tem sempre o papel de defesa.",
      "Os 2.º, 3.º e 4.º classificados podem desafiar o campeão pelo título, respeitando as regras de prioridade e a organização da competição.",
      {
        text: "Na ronda final, o Neiva Padel Club poderá optar por uma das seguintes modalidades:",
        options: [
          "a) Abrir os desafios pelo título. Nesse caso, o campeão será desafiado pela primeira dupla que apresentar um desafio válido, respeitando as condições comunicadas pela organização;",
          "b) Organizar diretamente a disputa do título, selecionando as duplas com base nas prestações e no mérito competitivo demonstrados ao longo da competição.",
        ],
      },
      "A modalidade escolhida para a ronda final será comunicada pelo clube.",
    ],
  },
  {
    title: "4. Prioridade dos desafios",
    items: [
      "Quando várias duplas desafiam a mesma equipa, tem prioridade o primeiro desafio válido recebido.",
      "Se uma dupla beneficiou da prioridade na semana anterior, aplica-se a regra de rotação para dar oportunidade às restantes duplas elegíveis.",
      "Quando existirem conflitos que impeçam a organização normal dos jogos, o Neiva Padel Club poderá intervir para encontrar uma solução.",
    ],
  },
  {
    title: "5. Ataque e defesa",
    items: [
      "O ataque corresponde à iniciativa de desafiar uma dupla acima no ranking; a defesa corresponde a aceitar o desafio e proteger a posição.",
      "As funções semanais são organizadas tendo em conta a classificação e o histórico de funções de cada dupla, procurando promover a alternância entre ataque e defesa.",
      "O 1.º classificado defende sempre. O último classificado ataca sempre, por não ter uma dupla abaixo para desafiar.",
      "A alternância deve ser promovida de forma equilibrada, sem criar bloqueios à realização dos jogos. Em caso de incompatibilidade, a organização pode ajustar excecionalmente os papéis nos termos do ponto 2.",
    ],
  },
  {
    title: "6. Frequência dos jogos e recuperações",
    items: [
      "Cada dupla realiza, por regra, um jogo oficial por semana.",
      "Quando uma dupla não puder jogar numa semana por motivo justificado, comunicado antecipadamente e aceite pelo clube, poderá recuperar o jogo em atraso na semana seguinte, juntamente com o jogo normal, mediante autorização e organização do clube.",
    ],
  },
  {
    title: "7. Resultados, ranking e ausências",
    items: [
      "Os resultados só produzem alterações no ranking depois de registados e validados.",
      "Os desafios adiados mantêm-se pendentes e são acompanhados pela organização, para evitar que a ordem de realização dos jogos crie bloqueios ou vantagens indevidas.",
      "Uma ausência prolongada, previamente comunicada e aceite pelo clube, pode beneficiar de proteção temporária do ranking. Durante esse período, as restantes duplas continuam a competir normalmente. O regresso e a recuperação dos jogos em atraso são organizados pelo clube.",
    ],
  },
  {
    title: "8. Filosofia do Fight Club",
    items: [
      "No Fight Club, atacar é procurar subir. Defender é provar que mereces manter a tua posição. Evoluir é aprender com cada confronto.",
      "PLAY. ATTACK. DEFEND. EVOLVE.",
      "THE FIGHT NEVER STOPS.",
    ],
  },
];
