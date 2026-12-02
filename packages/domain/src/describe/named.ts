import type { LonLat } from "@atlas/core";
import { distanceKm } from "../event.ts";

export type NameSource = "catalog" | "largest" | "table" | "atlas" | "summary";

export interface NamedQuake {
  name: string;
  source: NameSource;
  usgsId: string;
  usgsName: string;
  portuguese: string | null;
  time: number;
  position: LonLat;
  magnitude: number;
}

export const NAMING = { seconds: 120, magnitude: 0.2, km: 100 };

const named = (name: string, source: NameSource, usgsId: string, usgsName: string, iso: string, position: LonLat, magnitude: number, portuguese: string | null = null): NamedQuake => ({
  name,
  source,
  usgsId,
  usgsName,
  portuguese,
  time: Date.parse(iso),
  position,
  magnitude,
});

export const NAMED_QUAKES: NamedQuake[] = [
  named("O terremoto do Equador e da Colômbia", "catalog", "official19060131153610_30", "1906 Ecuador-Colombia Earthquake", "1906-01-31T15:36:10.000Z", [-79.369, 0.955], 8.8),
  named("O terremoto de São Francisco", "catalog", "official19060418131226300_12", "The 1906 San Francisco, California Earthquake", "1906-04-18T13:12:26.300Z", [-122.55, 37.75], 7.9),
  named("O terremoto de Valparaíso", "catalog", "iscgemsup16957911", "The 1906 Valparaiso, Chile Earthquake", "1906-08-17T00:40:04.250Z", [-71.4, -32.4], 8.2),
  named("O terremoto de Messina", "catalog", "iscgem16958009", "The 1908 Messina, Italy Earthquake and Tsunami", "1908-12-28T04:20:27.550Z", [15.487, 37.965], 7.09),
  named("O terremoto de Haiyuan", "table", "iscgem912687", "Ningxia-Gansu, China", "1920-12-16T12:05:52.400Z", [105.554, 36.358], 7.94, "na Wikipédia em português e também pelo USGS na lista de grandes deslizamentos do século 20"),
  named("O terremoto de Atacama", "largest", "official19221111043251_30", "Atacama, Chile", "1922-11-11T04:32:51.000Z", [-69.852, -28.293], 8.5),
  named("O grande terremoto de Kantō", "table", "iscgem911526", "Kanto, Japan", "1923-09-01T02:58:35.270Z", [139.344, 35.274], 7.96, "na Wikipédia em português e na Agência Brasil"),
  named("O terremoto de Tango", "table", "iscgem909128", "Tango, Japan", "1927-03-07T09:27:41.990Z", [134.994, 35.559], 7),
  named("O terremoto de Gansu", "table", "iscgem909273", "Gansu, China", "1927-05-22T22:32:50.180Z", [102.493, 37.666], 7.7),
  named("O terremoto de Sanriku", "catalog", "official19330302173100_30", "1933 Sanriku (Sanriku-oki) Earthquake, Japan", "1933-03-02T17:31:00.000Z", [144.59, 39.209], 8.4),
  named("O terremoto de Bihar-Nepal", "catalog", "iscgem904745", "1934 Bihar-Nepal Earthquake", "1934-01-15T08:43:25.820Z", [86.941, 27.275], 8),
  named("O terremoto do Mar de Banda", "catalog", "official19380201190422_30", "1938 Banda Sea Earthquake", "1938-02-01T19:04:22.000Z", [131.614, -5.045], 8.5),
  named("O terremoto de Erzincan", "table", "iscgem902291", "Erzincan, Turkey", "1939-12-26T23:57:23.820Z", [39.586, 39.907], 7.8),
  named("O terremoto da Ilha Unimak", "catalog", "official19460401122901_30", "The 1946 Unimak Island, Alaska Earthquake", "1946-04-01T12:29:01.000Z", [-162.832, 53.492], 8.6),
  named("O terremoto de Assam-Tibete", "catalog", "official19500815140934_30", "1950 Assam-Tibet Earthquake", "1950-08-15T14:09:34.000Z", [96.445, 28.363], 8.6),
  named("O terremoto de Kamchatka", "largest", "official19521104165830_30", "Kamchatka, Russia", "1952-11-04T16:58:30.000Z", [159.779, 52.623], 9),
  named("O terremoto das Ilhas Andreanof", "largest", "official19570309142233_30", "Andreanof Islands, Aleutian Islands, Alaska", "1957-03-09T14:22:33.000Z", [-175.626, 51.499], 8.6),
  named("O terremoto de Valdivia", "catalog", "official19600522191120_30", "1960 Great Chilean Earthquake (Valdivia Earthquake)", "1960-05-22T19:11:20.000Z", [-73.407, -38.143], 9.5),
  named("O terremoto das Ilhas Curilas", "catalog", "official19631013051759_30", "1963 Kuril Islands Earthquake", "1963-10-13T05:17:59.000Z", [149.483, 44.872], 8.5),
  named("O terremoto do Alasca", "catalog", "official19640328033616_30", "The 1964 Prince William Sound, Alaska Earthquake", "1964-03-28T03:36:16.000Z", [-147.339, 60.908], 9.2),
  named("O terremoto das Ilhas Rat", "catalog", "official19650204050122_30", "1965 Western Aleutian Islands (Hawadax/Rat Islands) Earthquake", "1965-02-04T05:01:22.000Z", [178.715, 51.251], 8.7),
  named("O terremoto de Tonghai", "atlas", "iscgem799712", "Tonghai, China", "1970-01-04T17:00:41.150Z", [102.474, 24.157], 7.1),
  named("O terremoto de Áncash", "atlas", "iscgem796163", "Ancash/Chimbote, Peru", "1970-05-31T20:23:30.720Z", [-78.847, -9.266], 7.9),
  named("O terremoto de Pattan", "atlas", "usp000099f", "Pattan, Pakistan", "1974-12-28T12:11:43.700Z", [72.87, 35.054], 6.2),
  named("O terremoto da Guatemala", "atlas", "usp0000ex3", "Guatemala", "1976-02-04T09:01:43.400Z", [-89.101, 15.324], 7.5),
  named("O terremoto de Tangshan", "table", "usp0000hjg", "Tangshan, China", "1976-07-27T19:42:54.600Z", [117.978, 39.57], 7.5),
  named("O terremoto de Tabas", "atlas", "usp0000wjx", "Tabas, Iran", "1978-09-16T15:35:56.600Z", [57.434, 33.386], 7.4),
  named("O terremoto do México de 1985", "catalog", "usp0002jwe", "1985 Michoacan, Mexico Earthquake", "1985-09-19T13:17:47.350Z", [-102.533, 18.19], 8, "na CNN Brasil e na Wikipédia em português"),
  named("O terremoto de Spitak", "table", "usp0003pmm", "Spitak, Armenia", "1988-12-07T07:41:24.200Z", [44.185, 40.987], 6.8),
  named("O terremoto de Loma Prieta", "catalog", "nc216859", "The 1989 Loma Prieta, California Earthquake", "1989-10-18T00:04:15.190Z", [-121.88, 37.036], 6.9),
  named("O terremoto de Rudbar-Manjil", "atlas", "usp0004arq", "Rudbar-Manjil, Iran", "1990-06-20T21:00:09.980Z", [49.409, 36.957], 7.4),
  named("O terremoto de Latur-Killari", "table", "usp000618c", "Latur-Killari, India", "1993-09-29T22:25:48.620Z", [76.451, 18.066], 6.2),
  named("O terremoto de Northridge", "catalog", "ci3144585", "Northridge, California, earthquake", "1994-01-17T12:30:55.390Z", [-118.537, 34.213], 6.7),
  named("O terremoto de Kobe", "table", "usp0006rew", "Kobe, Japan", "1995-01-16T20:46:52.120Z", [135.018, 34.583], 6.9),
  named("O terremoto de Izmit", "table", "usp0009d4z", "Izmit, Turkey", "1999-08-17T00:01:39.130Z", [29.864, 40.748], 7.6),
  named("O terremoto de Gujarat", "table", "usp000a8ds", "Gujarat, India", "2001-01-26T03:16:40.500Z", [70.232, 23.419], 7.7),
  named("O terremoto de Arequipa", "largest", "official20010623203314130_33", "Arequipa, Peru Earthquake", "2001-06-23T20:33:14.130Z", [-73.641, -16.265], 8.4),
  named("O terremoto de Bam", "atlas", "usp000cg2d", "Bam, Iran", "2003-12-26T01:56:52.440Z", [58.311, 28.995], 6.6),
  named("O terremoto de Sumatra-Andamã", "catalog", "official20041226005853450_30", "2004 Sumatra - Andaman Islands Earthquake", "2004-12-26T00:58:53.450Z", [95.982, 3.295], 9.1),
  named("O terremoto da Caxemira", "atlas", "usp000e12e", "Kashmir, Pakistan", "2005-10-08T03:50:40.800Z", [73.588, 34.539], 7.6),
  named("O terremoto de Yogyakarta", "atlas", "usp000ej1c", "Yogyakarta, Indonesia", "2006-05-26T22:53:58.920Z", [110.446, -7.961], 6.3),
  named("O terremoto de Sichuan", "table", "usp000g650", "Eastern Sichuan, China", "2008-05-12T06:28:01.570Z", [103.322, 31.002], 7.9),
  named("O terremoto do Haiti", "atlas", "usp000h60h", "Haiti", "2010-01-12T21:53:10.060Z", [-72.571, 18.443], 7),
  named("O terremoto de Maule", "catalog", "official20100227063411530_30", "2010 Maule, Chile Earthquake", "2010-02-27T06:34:11.530Z", [-72.898, -36.122], 8.8),
  named("O grande terremoto de Tōhoku", "catalog", "official20110311054624120_30", "2011 Great Tohoku Earthquake, Japan", "2011-03-11T05:46:24.120Z", [142.373, 38.297], 9.1),
  named("O terremoto da Bacia de Wharton", "catalog", "official20120411083836720_20", "2012 Wharton Basin Earthquake", "2012-04-11T08:38:36.720Z", [93.063, 2.327], 8.6),
  named("O terremoto do Nepal", "summary", "us20002926", "M 7.8 Nepal earthquake", "2015-04-25T06:11:25.950Z", [84.731, 28.23], 7.8),
  named("O terremoto de Kahramanmaraş", "catalog", "us6000jllz", "Pazarcik earthquake, Kahramanmaras earthquake sequence", "2023-02-06T01:17:34.342Z", [37.014, 37.226], 7.8),
  named("O terremoto de Mianmar de 2025", "catalog", "us7000pn9s", "2025 Mandalay, Burma (Myanmar) Earthquake", "2025-03-28T06:20:52.715Z", [95.936, 22.011], 7.7, "na CNN Brasil e na Wikipédia em português"),
];

export function namedQuake(anchor: { time: number; position: LonLat; magnitude: number }): NamedQuake | null {
  return (
    NAMED_QUAKES.find(
      (quake) =>
        Math.abs(quake.time - anchor.time) <= NAMING.seconds * 1000 && Math.abs(quake.magnitude - anchor.magnitude) <= NAMING.magnitude + 1e-9 && distanceKm(quake.position, anchor.position) <= NAMING.km,
    ) ?? null
  );
}

const WHERE: Record<NameSource, string> = {
  catalog: "no catálogo",
  largest: "na lista dos 20 maiores terremotos desde 1900",
  table: "na tabela de terremotos significativos",
  atlas: "no ShakeMap Atlas",
  summary: "no resumo do evento",
};

export function nameNote(quake: NamedQuake) {
  if (quake.portuguese) return `Nome consagrado em português, usado ${quake.portuguese}. O USGS identifica o evento ${quake.usgsId} ${WHERE[quake.source]} como ${quake.usgsName}.`;
  if (quake.source === "catalog") return `Nome dado pelo USGS ao evento ${quake.usgsId}: ${quake.usgsName}.`;
  return `Nome dado pelo USGS ao evento ${quake.usgsId} ${WHERE[quake.source]}: ${quake.usgsName}.`;
}
