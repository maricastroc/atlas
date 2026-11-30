import type { CameraPose, LonLat } from "@atlas/core";

export type Basis = "observed" | "calculated" | "approximate";

export const BASIS_LABEL: Record<Basis, string> = {
  observed: "Observado",
  calculated: "Calculado",
  approximate: "Reconstrução aproximada",
};

export interface Fact {
  basis: Basis;
  figure: string;
  text: string;
}

export interface Note {
  basis: Basis;
  text: string;
}

export interface Moment {
  id: string;
  numeral: string;
  kind: string;
  tag: string;
  region: string;
  title: string;
  lede: string;
  place: LonLat;
  time: number;
  timeZone: string;
  localLabel: string;
  magnitude: number;
  depthKm: number;
  archive: boolean;
  pose: CameraPose;
  plate: CameraPose;
  before: string;
  rupture: string;
  after: string;
  facts: Fact[];
  body: string[];
  notes: Note[];
  plateNumber: string;
}

export const NOW = Date.parse("2026-11-29T17:15:00Z");
export const HOME_ZONE = "America/Fortaleza";
export const HOME_NAME = "Fortaleza";

export const MOMENTS: Moment[] = [
  {
    id: "atlantico",
    numeral: "I",
    kind: "Perto de você",
    tag: "Perto de você",
    region: "Dorsal Mesoatlântica",
    title: "Um tremor no meio do Atlântico",
    lede: "Magnitude 5,3, a 1.336 km de Fortaleza. Eram 4h35 no Ceará, ainda noite.",
    place: [-39.5199, 8.2395],
    time: Date.parse("2026-11-29T07:34:59.746Z"),
    timeZone: "America/Fortaleza",
    localLabel: "em Fortaleza",
    magnitude: 5.3,
    depthKm: 10,
    archive: false,
    pose: { lon: -37.2, lat: 4.6, rangeKm: 3300, heading: 62, tilt: 54 },
    plate: { lon: -39.5, lat: 6, rangeKm: 19000, heading: 0, tilt: 0 },
    before: "Madrugada em Fortaleza. Falta pouco mais de meia hora para o Sol nascer.",
    rupture: "O fundo do Atlântico se move. Magnitude 5,3, a 10 km de profundidade.",
    after: "Em 11 minutos, a primeira onda já cruzou um terço do planeta.",
    facts: [
      { basis: "observed", figure: "5,3", text: "de magnitude, às 07:34:59 UTC, a 10 km de profundidade" },
      { basis: "calculated", figure: "1.336 km", text: "do epicentro até Fortaleza" },
      { basis: "calculated", figure: "38 min", text: "depois, o Sol nasceu em Fortaleza" },
      { basis: "approximate", figure: "≈ 3 min", text: "para a primeira onda chegar ao Ceará" },
    ],
    body: [
      "Às 4h35 de domingo, o fundo do oceano se moveu a 1.336 km de Fortaleza [2]. O tremor teve magnitude 5,3 e partiu de 10 km de profundidade [1].",
      "O epicentro fica sobre a dorsal, a cadeia de montanhas submarinas onde o fundo do Atlântico se abre. Ali as placas Sul-Americana e Africana se afastam alguns centímetros por ano.",
      "A essa distância ninguém sente. A primeira onda levou cerca de três minutos para chegar ao Ceará [3], onde ainda era noite. O Sol nasceu 38 minutos depois [2].",
    ],
    notes: [
      { basis: "observed", text: "USGS, dados revisados." },
      { basis: "calculated", text: "A partir da posição do epicentro e da posição do Sol." },
      { basis: "approximate", text: "Tempo de percurso típico da onda P. Tabela aproximada, ainda sem conferência." },
    ],
    plateNumber: "Prancha 333 de 2026",
  },
  {
    id: "los-angeles",
    numeral: "II",
    kind: "Sequência em andamento",
    tag: "Sequência",
    region: "Los Angeles, Estados Unidos",
    title: "122 réplicas ao largo de Los Angeles",
    lede: "Um tremor de 5,0 sob a baía de Santa Mônica. Desde então, outro a cada onze minutos.",
    place: [-118.45983, 33.85717],
    time: Date.parse("2026-11-28T17:30:29.730Z"),
    timeZone: "America/Los_Angeles",
    localLabel: "em Los Angeles",
    magnitude: 5.0,
    depthKm: 13,
    archive: false,
    pose: { lon: -118.9, lat: 33.3, rangeKm: 760, heading: 38, tilt: 56 },
    plate: { lon: -118.4, lat: 33.9, rangeKm: 19000, heading: 0, tilt: 0 },
    before: "9h30 de sábado em Los Angeles. Manhã clara, o Sol a 26° de altura.",
    rupture: "Magnitude 5,0, a 5 km de Manhattan Beach e 13 km abaixo do mar.",
    after: "A terra seguiu tremendo. Foram 122 abalos na mesma área em 23 horas.",
    facts: [
      { basis: "observed", figure: "5,0", text: "de magnitude, a 5 km de Manhattan Beach" },
      { basis: "calculated", figure: "122", text: "tremores na mesma área nas 23 horas seguintes" },
      { basis: "observed", figure: "4,5", text: "a maior réplica, 2 h 11 min depois" },
      { basis: "approximate", figure: "≈ 5 s", text: "para a primeira onda chegar ao centro de Los Angeles" },
    ],
    body: [
      "Às 9h30 de sábado, um tremor de magnitude 5,0 partiu de 13 km de profundidade, sob a baía de Santa Mônica, a 5 km de Manhattan Beach [1].",
      "Nas 23 horas seguintes, o catálogo registrou outros 122 tremores na mesma área, onze deles de magnitude 3 ou mais [2]. O maior, de 4,5, veio 2 h 11 min depois do primeiro [1].",
      "É o que os sismólogos chamam de sequência: um abalo principal e as réplicas que acomodam a falha em volta. O centro de Los Angeles fica a 29 km. A primeira onda chega lá em cerca de cinco segundos [3].",
    ],
    notes: [
      { basis: "observed", text: "USGS e rede sísmica do sul da Califórnia, dados revisados." },
      { basis: "calculated", text: "Contagem no feed do USGS até 17:15 UTC de 29 de novembro." },
      { basis: "approximate", text: "Tempo de percurso típico da onda P. Tabela aproximada, ainda sem conferência." },
    ],
    plateNumber: "Prancha 332 de 2026",
  },
  {
    id: "molucas",
    numeral: "III",
    kind: "Enxame",
    tag: "Enxame",
    region: "Mar das Molucas, Indonésia",
    title: "Seis tremores sem um principal no mar das Molucas",
    lede: "De 4,5 a 5,4, todos num raio de 37 km. Nenhum se destaca dos outros.",
    place: [126.861, 2.816],
    time: Date.parse("2026-11-28T21:03:26.866Z"),
    timeZone: "Asia/Jayapura",
    localLabel: "nas Molucas",
    magnitude: 5.4,
    depthKm: 35,
    archive: false,
    pose: { lon: 127.6, lat: 0.4, rangeKm: 2300, heading: -24, tilt: 52 },
    plate: { lon: 126.9, lat: 2.8, rangeKm: 19000, heading: 0, tilt: 0 },
    before: "6h03 nas Molucas. O céu clareia, o Sol nasce em 18 minutos.",
    rupture: "O primeiro dos seis. Magnitude 5,2, a 34 km de profundidade.",
    after: "Em oito horas vieram outros cinco. O maior, de 5,4, foi o quinto.",
    facts: [
      { basis: "observed", figure: "6", text: "tremores de 4,5 a 5,4 em 7 h 51 min" },
      { basis: "calculated", figure: "37 km", text: "é a maior distância entre dois deles" },
      { basis: "observed", figure: "5,4", text: "o maior, que foi o quinto da série" },
      { basis: "calculated", figure: "18 min", text: "antes do nascer do Sol, o primeiro" },
    ],
    body: [
      "Entre 21:03 de sábado e 04:54 de domingo, hora universal, seis tremores de magnitude 4,5 a 5,4 partiram do mesmo trecho do mar das Molucas, a cerca de 170 km de Tobelo [1].",
      "Nenhum deles domina. O maior, de 5,4, foi o quinto, e os epicentros cabem num círculo de 37 km [2]. Sem um abalo principal, a série é um enxame, não uma sequência.",
      "Sob esse mar, duas zonas de subducção se encaram e uma pequena placa afunda dos dois lados ao mesmo tempo. É um dos trechos mais ativos do planeta.",
    ],
    notes: [
      { basis: "observed", text: "USGS, dados revisados." },
      { basis: "calculated", text: "A partir dos epicentros e da posição do Sol." },
    ],
    plateNumber: "Prancha 332 de 2026",
  },
  {
    id: "yukon",
    numeral: "IV",
    kind: "Raro para o lugar",
    tag: "Raro para o lugar",
    region: "Yukon, Canadá",
    title: "O primeiro de magnitude 5 no Yukon desde ao menos 1973",
    lede: "Magnitude 5,1, a 53 km de Watson Lake. Em 53 anos de catálogo, nenhum igual por perto.",
    place: [-129.1415, 59.632],
    time: Date.parse("2026-11-28T20:13:33.040Z"),
    timeZone: "America/Whitehorse",
    localLabel: "no Yukon",
    magnitude: 5.1,
    depthKm: 10,
    archive: false,
    pose: { lon: -128.2, lat: 57.2, rangeKm: 1900, heading: -12, tilt: 55 },
    plate: { lon: -129.1, lat: 59.6, rangeKm: 19000, heading: 0, tilt: 0 },
    before: "13h13 no Yukon. É quase meio-dia pelo Sol, que não passa de 9° de altura.",
    rupture: "Magnitude 5,1, a 53 km de Watson Lake e 10 km de profundidade.",
    after: "Em 53 anos de catálogo, nenhum tremor desse tamanho num raio de 300 km.",
    facts: [
      { basis: "observed", figure: "5,1", text: "de magnitude, a 53 km de Watson Lake" },
      { basis: "calculated", figure: "0", text: "tremores de magnitude 5 ou mais num raio de 300 km desde 1973" },
      { basis: "calculated", figure: "9°", text: "a altura do Sol, perto do meio-dia solar" },
      { basis: "approximate", figure: "≈ 50 s", text: "para a primeira onda chegar a Whitehorse" },
    ],
    body: [
      "Às 20:13 de sábado, hora universal, um tremor de magnitude 5,1 partiu de 10 km de profundidade, a 53 km de Watson Lake, no sul do Yukon [1].",
      "O número é modesto. O lugar é que chama atenção: no catálogo do USGS, de 1973 até a véspera, não há nenhum tremor de magnitude 5 ou mais num raio de 300 km dali [2].",
      "Era perto do meio-dia solar e o Sol estava só 9° acima do horizonte [2]. Em Whitehorse, a 349 km, a primeira onda chegou em menos de um minuto [3].",
    ],
    notes: [
      { basis: "observed", text: "USGS, dados revisados." },
      { basis: "calculated", text: "Busca no catálogo do USGS, de 1973 a 27 de novembro de 2026, e posição do Sol." },
      { basis: "approximate", text: "Tempo de percurso típico da onda P. Tabela aproximada, ainda sem conferência." },
    ],
    plateNumber: "Prancha 332 de 2026",
  },
  {
    id: "noto",
    numeral: "V",
    kind: "Do arquivo",
    tag: "Arquivo",
    region: "Noto, Japão",
    title: "A terra se rompe sob a península de Noto",
    lede: "1º de janeiro de 2024, 16h10 no Japão. Magnitude 7,5. O Sol se punha em 33 minutos.",
    place: [137.271, 37.4874],
    time: Date.parse("2024-01-01T07:10:09.476Z"),
    timeZone: "Asia/Tokyo",
    localLabel: "em Noto",
    magnitude: 7.5,
    depthKm: 10,
    archive: true,
    pose: { lon: 137.1, lat: 37.1, rangeKm: 1750, heading: -24, tilt: 50 },
    plate: { lon: 137.27, lat: 37.49, rangeKm: 19000, heading: 0, tilt: 0 },
    before: "16h10 em Noto. O Sol se põe em 33 minutos.",
    rupture: "A ponta da península se rompe. Magnitude 7,5, a 10 km de profundidade.",
    after: "Em 11 minutos, a primeira onda já cruzou um terço do planeta.",
    facts: [
      { basis: "observed", figure: "7,5", text: "de magnitude, a 10 km de profundidade" },
      { basis: "observed", figure: "65", text: "réplicas de magnitude 4 ou mais em 24 horas" },
      { basis: "calculated", figure: "1964", text: "o ano do último tremor maior num raio de 300 km" },
      { basis: "approximate", figure: "≈ 4 min", text: "para a primeira onda chegar a Pequim" },
    ],
    body: [
      "Um tremor de magnitude 7,5 partiu a ponta da península a 10 km de profundidade [1]. Foi o mais forte num raio de 300 km desde o terremoto de Niigata, em 1964 [2].",
      "Quatro minutos antes, um abalo de 5,8 já tinha sacudido o mesmo lugar. O principal liberou 355 vezes mais energia [2]. Nas 24 horas seguintes vieram 65 réplicas de magnitude 4 ou mais. A maior, de 6,2, chegou oito minutos e meio depois [1].",
      "A primeira onda passou por Tóquio em 44 segundos, por Seul em dois minutos e por Pequim em quase quatro [3]. A essa distância ninguém sente. Só os sismógrafos registram.",
    ],
    notes: [
      { basis: "observed", text: "USGS, evento us6000m0xl, dados revisados." },
      { basis: "calculated", text: "A partir do catálogo do USGS, de 1900 a 2023, e da posição do Sol." },
      { basis: "approximate", text: "Tempo de percurso típico da onda P. Tabela aproximada, ainda sem conferência." },
    ],
    plateNumber: "Prancha 1 de 2024",
  },
];

export const momentById = (id: string | null | undefined) => MOMENTS.find((moment) => moment.id === id) ?? null;
