import rawWorld from 'world-atlas/countries-110m.json';
import type { ClimateTag, CountrySeed } from '../sim/types';

interface TopologyGeometry {
  id?: string | number;
  type: 'Polygon' | 'MultiPolygon' | 'GeometryCollection';
  arcs?: unknown;
  properties?: { name?: string };
  geometries?: TopologyGeometry[];
}

interface TopologyData {
  arcs: number[][][];
  transform: { scale: [number, number]; translate: [number, number] };
  objects: { countries: { geometries: TopologyGeometry[] } };
}

export interface MapCountry {
  id: string;
  name: string;
  seed: CountrySeed;
  polygons: number[][][];
  center: [number, number];
  bounds: [number, number, number, number];
}

const topology = rawWorld as unknown as TopologyData;
const projectedWidth = 1000;
const projectedHeight = 500;

const excludedTerritories = new Set(['Antarctica', 'Fr. S. Antarctic Lands']);

const populationHint: Record<string, number> = {
  China: 1410, India: 1450, 'United States of America': 340, Indonesia: 282, Pakistan: 251, Nigeria: 232,
  Brazil: 212, Bangladesh: 174, Russia: 144, Ethiopia: 132, Mexico: 130, Japan: 123, Egypt: 114,
  Philippines: 117, 'Dem. Rep. Congo': 109, Vietnam: 101, Iran: 90, Turkey: 86, Germany: 84,
  Thailand: 72, 'United Kingdom': 69, France: 68, Tanzania: 68, 'South Africa': 64, Italy: 59,
  Kenya: 56, Colombia: 53, Sudan: 50, Uganda: 49, Spain: 48, Argentina: 46, Algeria: 46,
  Ukraine: 37, Canada: 40, Morocco: 37, Poland: 37, Angola: 37, Peru: 34, Malaysia: 35,
  Mozambique: 34, Ghana: 34, Nepal: 30, Venezuela: 29, Madagascar: 30, Cameroon: 29, Australia: 27,
  'North Korea': 26, Taiwan: 23, Syria: 23, 'Sri Lanka': 22, 'Burkina Faso': 23, Romania: 19,
  Chile: 20, Kazakhstan: 20, Netherlands: 18, Ecuador: 18, Cambodia: 17, Senegal: 18,
  'South Korea': 52, 'Saudi Arabia': 37, Iraq: 46, Afghanistan: 43, Yemen: 35, Uzbekistan: 36,
  Sweden: 10.5, Norway: 5.5, Finland: 5.6, Denmark: 6, Iceland: 0.39, Greenland: 0.057,
  'New Zealand': 5.2, Switzerland: 8.9, Austria: 9.1, Belgium: 11.7, Portugal: 10.4, Greece: 10.4,
  Czechia: 10.8, Hungary: 9.6, Israel: 9.8, 'United Arab Emirates': 10, Qatar: 2.9, Kuwait: 4.3,
  Ireland: 5.3, Cuba: 11, Haiti: 11.7, 'Dominican Rep.': 11.4, Jamaica: 2.8, Mongolia: 3.4,
};

const richNations = new Set([
  'United States of America', 'Canada', 'United Kingdom', 'Germany', 'France', 'Japan', 'South Korea',
  'Australia', 'New Zealand', 'Switzerland', 'Norway', 'Sweden', 'Finland', 'Denmark', 'Iceland',
  'Netherlands', 'Belgium', 'Austria', 'Luxembourg', 'Ireland', 'Italy', 'Spain', 'Portugal',
  'Israel', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Taiwan', 'Brunei',
]);

const upperMidNations = new Set([
  'China', 'Russia', 'Brazil', 'Mexico', 'Argentina', 'Chile', 'Poland', 'Czechia', 'Hungary',
  'Slovakia', 'Slovenia', 'Croatia', 'Greece', 'Turkey', 'Malaysia', 'Thailand', 'Saudi Arabia',
  'Oman', 'Romania', 'Bulgaria', 'Estonia', 'Latvia', 'Lithuania', 'Colombia', 'Peru', 'Uruguay',
  'Costa Rica', 'Panama', 'South Africa', 'Kazakhstan', 'Belarus', 'Ukraine', 'Serbia',
]);

const aridNations = new Set([
  'Saudi Arabia', 'Egypt', 'Algeria', 'Libya', 'Morocco', 'Tunisia', 'W. Sahara', 'Mauritania',
  'Mali', 'Niger', 'Chad', 'Sudan', 'S. Sudan', 'Iraq', 'Iran', 'Syria', 'Jordan', 'Oman',
  'Yemen', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Israel', 'Palestine', 'Afghanistan',
  'Turkmenistan', 'Uzbekistan', 'Kazakhstan', 'Namibia', 'Botswana', 'Australia', 'Somalia',
  'Somaliland', 'Djibouti', 'Eritrea',
]);

const humidNations = new Set([
  'Brazil', 'Indonesia', 'Malaysia', 'Philippines', 'Vietnam', 'Thailand', 'Myanmar', 'Cambodia',
  'Laos', 'Bangladesh', 'India', 'Sri Lanka', 'Dem. Rep. Congo', 'Congo', 'Gabon', 'Cameroon',
  'Nigeria', 'Ghana', 'Côte d\'Ivoire', 'Liberia', 'Sierra Leone', 'Guinea', 'Colombia',
  'Venezuela', 'Ecuador', 'Peru', 'Guyana', 'Suriname', 'Panama', 'Costa Rica', 'Nicaragua',
  'Honduras', 'Guatemala', 'Belize', 'Cuba', 'Haiti', 'Dominican Rep.', 'Jamaica', 'Madagascar',
  'Papua New Guinea', 'Brunei', 'Timor-Leste', 'Fiji', 'Solomon Is.', 'Vanuatu',
]);

const coldOverrides = new Set([
  'Greenland', 'Iceland', 'Norway', 'Sweden', 'Finland', 'Russia', 'Canada', 'Mongolia',
  'Estonia', 'Latvia', 'Lithuania', 'Belarus', 'Kazakhstan',
]);

const seaportOnlyIslands = new Set([
  'Greenland', 'Madagascar', 'Iceland', 'Cuba', 'Haiti', 'Dominican Rep.', 'Jamaica', 'Bahamas',
  'Puerto Rico', 'Fiji', 'Solomon Is.', 'Vanuatu', 'New Caledonia', 'Falkland Is.', 'Sri Lanka',
  'Timor-Leste', 'Brunei', 'Cyprus', 'N. Cyprus', 'Trinidad and Tobago',
]);

const majorIslandHubs = new Set([
  'United Kingdom', 'Japan', 'Australia', 'New Zealand', 'Indonesia', 'Philippines', 'Ireland', 'Taiwan',
]);

const landlockedNations = new Set([
  'Switzerland', 'Austria', 'Hungary', 'Czechia', 'Slovakia', 'Belarus', 'Kazakhstan', 'Mongolia',
  'Nepal', 'Bhutan', 'Afghanistan', 'Uzbekistan', 'Tajikistan', 'Kyrgyzstan', 'Turkmenistan',
  'Ethiopia', 'Uganda', 'Rwanda', 'Burundi', 'Zambia', 'Zimbabwe', 'Botswana', 'Malawi', 'Mali',
  'Niger', 'Chad', 'Burkina Faso', 'Central African Rep.', 'S. Sudan', 'Bolivia', 'Paraguay',
  'Armenia', 'Azerbaijan', 'Serbia', 'Macedonia', 'Kosovo', 'Moldova', 'Luxembourg', 'Lesotho', 'eSwatini',
]);

const hash = (value: string): number => {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
};

const arcIds = (arcs: unknown, found: Set<number>): void => {
  if (typeof arcs === 'number') found.add(arcs < 0 ? ~arcs : arcs);
  else if (Array.isArray(arcs)) for (const arc of arcs) arcIds(arc, found);
};

const decodedArcs = topology.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  const result: [number, number][] = [];
  for (const [dx, dy] of arc) {
    x += dx!;
    y += dy!;
    result.push([x * topology.transform.scale[0] + topology.transform.translate[0], y * topology.transform.scale[1] + topology.transform.translate[1]]);
  }
  return result;
});

const decodeArc = (reference: number): [number, number][] => {
  const forward = decodedArcs[reference < 0 ? ~reference : reference] ?? [];
  return reference < 0 ? [...forward].reverse() : forward;
};

const decodeRing = (references: number[]): [number, number][] => {
  const result: [number, number][] = [];
  for (const reference of references) {
    const points = decodeArc(reference);
    result.push(...(result.length > 0 ? points.slice(1) : points));
  }
  if (result.length > 0 && (result[0]![0] !== result.at(-1)![0] || result[0]![1] !== result.at(-1)![1])) result.push(result[0]!);
  return result;
};

const projectRing = (ring: [number, number][]): number[] => {
  const projected: number[] = [];
  let previousLongitude = ring[0]?.[0] ?? 0;
  for (const [longitude, latitude] of ring) {
    let unwrappedLongitude = longitude;
    while (unwrappedLongitude - previousLongitude > 180) unwrappedLongitude -= 360;
    while (unwrappedLongitude - previousLongitude < -180) unwrappedLongitude += 360;
    projected.push(((unwrappedLongitude + 180) / 360) * projectedWidth, ((90 - latitude) / 180) * projectedHeight);
    previousLongitude = unwrappedLongitude;
  }
  return projected;
};

const ringBounds = (points: number[]): [number, number, number, number] => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]!;
    const y = points[i + 1]!;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
};

const worldGeometries = topology.objects.countries.geometries;
const ownership = new Map<number, string[]>();
for (const geometry of worldGeometries) {
  if (geometry.type === 'GeometryCollection') continue;
  const id = String(geometry.id ?? '');
  const ids = new Set<number>();
  arcIds(geometry.arcs, ids);
  for (const arc of ids) ownership.set(arc, [...(ownership.get(arc) ?? []), id]);
}

const neighborMap = new Map<string, Set<string>>();
for (const ids of ownership.values()) {
  for (const id of ids) {
    const neighbors = neighborMap.get(id) ?? new Set<string>();
    for (const other of ids) if (other !== id) neighbors.add(other);
    neighborMap.set(id, neighbors);
  }
}

export const inertLandPolygons: number[][][][] = [];

const rawCountries = worldGeometries
  .filter((item) => item.type !== 'GeometryCollection' && item.id !== undefined)
  .map((geometry): MapCountry | null => {
    const id = String(geometry.id);
    const name = geometry.properties?.name ?? `Territory ${id}`;
    const ringsByPolygon = geometry.type === 'Polygon'
      ? [geometry.arcs as number[][]]
      : geometry.type === 'MultiPolygon'
        ? (geometry.arcs as number[][][])
        : [];
    const polygons = ringsByPolygon
      .map((polygon) => polygon.map((references) => projectRing(decodeRing(references))))
      .filter((polygon) => (polygon[0]?.length ?? 0) >= 8);
    if (polygons.length === 0) return null;

    if (excludedTerritories.has(name)) {
      inertLandPolygons.push(polygons);
      return null;
    }

    // Use the largest outer ring by bounding box area for realistic centroid placement
    let bestRing = polygons[0]![0]!;
    let bestArea = -1;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const polygon of polygons) {
      const outer = polygon[0];
      if (!outer || outer.length < 6) continue;
      const b = ringBounds(outer);
      const area = (b[2] - b[0]) * (b[3] - b[1]);
      if (area > bestArea) {
        bestArea = area;
        bestRing = outer;
      }
      if (b[0] < minX) minX = b[0];
      if (b[1] < minY) minY = b[1];
      if (b[2] > maxX) maxX = b[2];
      if (b[3] > maxY) maxY = b[3];
    }

    let sx = 0;
    let sy = 0;
    let count = 0;
    for (let i = 0; i < bestRing.length; i += 2) {
      sx += bestRing[i]!;
      sy += bestRing[i + 1]!;
      count += 1;
    }
    const cx = count ? sx / count : 500;
    const cy = count ? sy / count : 250;

    const seed = hash(id + name);
    const vibe = (offset: number): number => ((seed >>> (offset % 24)) & 255) / 255;

    const latitude = Math.abs(90 - (cy / projectedHeight) * 180);
    let temperature = Math.max(0.05, Math.min(0.98, 1 - latitude / 78));
    let humidity = 0.5;
    let climateTag: ClimateTag = 'temperate';

    if (coldOverrides.has(name) || latitude >= 53) {
      temperature = Math.min(temperature, 0.24 - vibe(4) * 0.14);
      humidity = 0.4 + vibe(6) * 0.25;
      climateTag = 'cold';
    } else if (aridNations.has(name)) {
      temperature = Math.max(temperature, 0.72 + vibe(5) * 0.22);
      humidity = 0.12 + vibe(8) * 0.16;
      climateTag = 'arid';
    } else if (humidNations.has(name)) {
      temperature = Math.max(temperature, 0.68 + vibe(5) * 0.22);
      humidity = 0.76 + vibe(8) * 0.2;
      climateTag = 'humid';
    } else if (latitude < 23) {
      temperature = Math.max(0.7, temperature);
      humidity = 0.55 + vibe(8) * 0.25;
      climateTag = 'hot';
    }

    const wealth = richNations.has(name)
      ? 0.78 + vibe(0) * 0.2
      : upperMidNations.has(name)
        ? 0.5 + vibe(0) * 0.22
        : 0.18 + vibe(0) * 0.28;

    const urbanization = richNations.has(name)
      ? 0.68 + vibe(7) * 0.26
      : upperMidNations.has(name)
        ? 0.48 + vibe(7) * 0.28
        : 0.2 + vibe(7) * 0.35;

    const healthcare = Math.min(0.96, wealth * 0.8 + 0.1);
    const neighbors = [...(neighborMap.get(id) ?? [])];
    const isIsland = seaportOnlyIslands.has(name) || majorIslandHubs.has(name) || neighbors.length === 0;
    const hasAirport = !seaportOnlyIslands.has(name) && (wealth > 0.32 || (populationHint[name] ?? 0) > 15 || majorIslandHubs.has(name));
    const hasSeaport = !landlockedNations.has(name) || isIsland;

    const airTraffic = hasAirport ? Math.min(1, 0.18 + wealth * 0.54 + urbanization * 0.28) : 0;
    const seaTraffic = hasSeaport ? Math.min(1, (isIsland ? 0.45 : 0.2) + wealth * 0.35 + vibe(16) * 0.25) : 0;
    const population = (populationHint[name] ?? 5 + vibe(14) * 32) * 1_000_000;

    const countrySeed: CountrySeed = {
      id,
      name,
      population,
      wealth,
      temperature,
      humidity,
      climateTag,
      urbanization,
      hasAirport,
      hasSeaport,
      isIsland,
      airTraffic,
      seaTraffic,
      healthcare,
      neighbors,
    };
    return { id, name, seed: countrySeed, polygons, center: [cx, cy], bounds: [minX, minY, maxX, maxY] };
  })
  .filter((country): country is MapCountry => country !== null);

const totalPopulation = rawCountries.reduce((sum, country) => sum + country.seed.population, 0);
const populationCorrection = 8_100_000_000 / totalPopulation;

export const worldCountries: MapCountry[] = rawCountries.map((country) => ({
  ...country,
  seed: { ...country.seed, population: Math.round(country.seed.population * populationCorrection) },
}));

export const worldSeeds: CountrySeed[] = worldCountries.map((country) => country.seed);

const countryLookup = new Map<string, MapCountry>(worldCountries.map((c) => [c.id, c]));
export const mapCountryById = (id: string): MapCountry | undefined => countryLookup.get(id);

export const countryAt = (x: number, y: number): MapCountry | undefined => {
  for (let index = worldCountries.length - 1; index >= 0; index -= 1) {
    const country = worldCountries[index]!;
    const [minX, minY, maxX, maxY] = country.bounds;
    if (x < minX || x > maxX || y < minY || y > maxY) continue;
    if (country.polygons.some((polygon) => polygon.some((ring, ringIndex) => ringIndex === 0 && pointInRing(x, y, ring)))) {
      return country;
    }
  }
  return undefined;
};

const pointInRing = (x: number, y: number, points: number[]): boolean => {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const xi = points[i]!;
    const yi = points[i + 1]!;
    const xj = points[j]!;
    const yj = points[j + 1]!;
    const crossing = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (crossing) inside = !inside;
  }
  return inside;
};
