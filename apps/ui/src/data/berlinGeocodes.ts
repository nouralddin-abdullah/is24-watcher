// Berlin geocode tree sourced from IS24 geoservices API
// https://geoservices.immobilienscout24.de/shape/<geocode>?dataset=nextgen&list=children
// Generated: 2026-05-14

export interface Ortsteil {
  id: string;
  name: string;
}

export interface Borough {
  id: string;
  name: string;
  ortsteile: Ortsteil[];
}

export const BERLIN_CITY: { id: string; name: string } = {
  id: "1276003001",
  name: "Berlin",
};

export const BERLIN_BOROUGHS: Borough[] = [
  {
    id: "1100000004",
    name: "Charlottenburg-Wilmersdorf",
    ortsteile: [
      { id: "110000000401", name: "Charlottenburg" },
      { id: "110000000406", name: "Charlottenburg-Nord" },
      { id: "110000000405", name: "Westend" },
      { id: "110000000402", name: "Wilmersdorf" },
      { id: "110000000404", name: "Grunewald" },
      { id: "110000000407", name: "Halensee" },
      { id: "110000000403", name: "Schmargendorf" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000002",
    name: "Friedrichshain-Kreuzberg",
    ortsteile: [
      { id: "110000000201", name: "Friedrichshain" },
      { id: "110000000202", name: "Kreuzberg" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000011",
    name: "Lichtenberg",
    ortsteile: [
      { id: "110000001110", name: "Alt-Hohenschönhausen" },
      { id: "110000001111", name: "Fennpfuhl" },
      { id: "110000001104", name: "Falkenberg" },
      { id: "110000001101", name: "Friedrichsfelde" },
      { id: "110000001102", name: "Karlshorst" },
      { id: "110000001103", name: "Lichtenberg" },
      { id: "110000001106", name: "Malchow" },
      { id: "110000001109", name: "Neu-Hohenschönhausen" },
      { id: "110000001112", name: "Rummelsburg" },
      { id: "110000001107", name: "Wartenberg" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000010",
    name: "Marzahn-Hellersdorf",
    ortsteile: [
      { id: "110000001002", name: "Biesdorf" },
      { id: "110000001005", name: "Hellersdorf" },
      { id: "110000001003", name: "Kaulsdorf" },
      { id: "110000001004", name: "Mahlsdorf" },
      { id: "110000001001", name: "Marzahn" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000001",
    name: "Mitte",
    ortsteile: [
      { id: "110000000106", name: "Gesundbrunnen" },
      { id: "110000000103", name: "Hansaviertel" },
      { id: "110000000101", name: "Mitte" },
      { id: "110000000102", name: "Moabit" },
      { id: "110000000104", name: "Tiergarten" },
      { id: "110000000105", name: "Wedding" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000008",
    name: "Neukölln",
    ortsteile: [
      { id: "110000000802", name: "Britz" },
      { id: "110000000803", name: "Buckow" },
      { id: "110000000805", name: "Gropiusstadt" },
      { id: "110000000801", name: "Neukölln" },
      { id: "110000000804", name: "Rudow" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000003",
    name: "Pankow",
    ortsteile: [
      { id: "110000000303", name: "Blankenburg" },
      { id: "110000000308", name: "Blankenfelde" },
      { id: "110000000309", name: "Buch" },
      { id: "110000000310", name: "Französisch Buchholz" },
      { id: "110000000304", name: "Heinersdorf" },
      { id: "110000000305", name: "Karow" },
      { id: "110000000311", name: "Niederschönhausen" },
      { id: "110000000307", name: "Pankow" },
      { id: "110000000301", name: "Prenzlauer Berg" },
      { id: "110000000312", name: "Rosenthal" },
      { id: "110000000306", name: "Stadtrandsiedlung Malchow" },
      { id: "110000000302", name: "Weißensee" },
      { id: "110000000313", name: "Wilhelmsruh" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000012",
    name: "Reinickendorf",
    ortsteile: [
      { id: "110000001211", name: "Borsigwalde" },
      { id: "110000001205", name: "Frohnau" },
      { id: "110000001204", name: "Heiligensee" },
      { id: "110000001206", name: "Hermsdorf" },
      { id: "110000001203", name: "Konradshöhe" },
      { id: "110000001208", name: "Lübars" },
      { id: "110000001210", name: "Märkisches Viertel" },
      { id: "110000001201", name: "Reinickendorf" },
      { id: "110000001202", name: "Tegel" },
      { id: "110000001207", name: "Waidmannslust" },
      { id: "110000001209", name: "Wittenau" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000005",
    name: "Spandau",
    ortsteile: [
      { id: "110000000508", name: "Falkenhagener Feld" },
      { id: "110000000505", name: "Gatow" },
      { id: "110000000507", name: "Hakenfelde" },
      { id: "110000000502", name: "Haselhorst" },
      { id: "110000000506", name: "Kladow" },
      { id: "110000000503", name: "Siemensstadt" },
      { id: "110000000501", name: "Spandau" },
      { id: "110000000504", name: "Staaken" },
      { id: "110000000509", name: "Wilhelmstadt" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000006",
    name: "Steglitz-Zehlendorf",
    ortsteile: [
      { id: "110000000605", name: "Dahlem" },
      { id: "110000000603", name: "Lankwitz" },
      { id: "110000000602", name: "Lichterfelde" },
      { id: "110000000606", name: "Nikolassee" },
      { id: "110000000601", name: "Steglitz" },
      { id: "110000000607", name: "Wannsee" },
      { id: "110000000604", name: "Zehlendorf" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000007",
    name: "Tempelhof-Schöneberg",
    ortsteile: [
      { id: "110000000702", name: "Friedenau" },
      { id: "110000000706", name: "Lichtenrade" },
      { id: "110000000704", name: "Mariendorf" },
      { id: "110000000705", name: "Marienfelde" },
      { id: "110000000701", name: "Schöneberg" },
      { id: "110000000703", name: "Tempelhof" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
  {
    id: "1100000009",
    name: "Treptow-Köpenick",
    ortsteile: [
      { id: "110000000907", name: "Adlershof" },
      { id: "110000000906", name: "Altglienicke" },
      { id: "110000000901", name: "Alt-Treptow" },
      { id: "110000000903", name: "Baumschulenweg" },
      { id: "110000000908", name: "Bohnsdorf" },
      { id: "110000000911", name: "Friedrichshagen" },
      { id: "110000000913", name: "Grünau" },
      { id: "110000000904", name: "Johannisthal" },
      { id: "110000000910", name: "Köpenick" },
      { id: "110000000914", name: "Müggelheim" },
      { id: "110000000905", name: "Niederschöneweide" },
      { id: "110000000909", name: "Oberschöneweide" },
      { id: "110000000902", name: "Plänterwald" },
      { id: "110000000912", name: "Rahnsdorf" },
      { id: "110000000915", name: "Schmöckwitz" },
    ].sort((a, b) => a.name.localeCompare(b.name, "de")),
  },
].sort((a, b) => a.name.localeCompare(b.name, "de"));
