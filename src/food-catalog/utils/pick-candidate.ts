import type { FoodCandidate } from 'src/nutrition/dto/nutrition-values.dto';

export interface PickOptions {
  /** Si es una bebida, según Gemini. Sin valor no se premia ni se penaliza */
  isBeverage?: boolean;
}

/** Preparaciones de la lista cerrada del prompt: pesan menos que el alimento */
const PREPARATIONS = new Set([
  'raw',
  'cooked',
  'boiled',
  'fried',
  'grilled',
  'roasted',
  'baked',
]);

const STOP_WORDS = new Set(['with', 'and', 'or', 'of', 'in']);

/**
 * Palabras que delatan un derivado (polvo, sirope, potito, golosina...) y no
 * el alimento tal cual, con lo que restan. Solo cuentan si la búsqueda no
 * las pedía.
 */
const DERIVATIVE_WORDS = new Map<string, number>([
  ['babyfood', 3],
  ['candy', 3],
  ['bar', 3],
  ['powder', 3],
  ['flour', 3],
  ['oil', 3],
  ['dry', 3],
  ['mix', 3],
  ['concentrate', 3],
  ['syrup', 3],
  ['substitute', 3],
  ['unprepared', 2],
  ['frozen', 1],
]);

const LIQUID_WORDS = new Set(['fluid', 'juice', 'drink', 'brewed', 'beverage']);

/** Marcas: la USDA las escribe en mayúsculas (POWERADE, NESTLE...) */
const BRAND = /\b[A-Z][A-Z'&-]{2,}\b/;

/** Lo que resta cada puesto por debajo del primero en el orden de la USDA */
const RANK_PENALTY = 0.3;

/** Una bebida que se bebe tal cual rara vez pasa de estas kcal por 100 g */
const MAX_DRINK_KCAL = 150;

const stem = (word: string): string => {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
};

const tokenize = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(stem);

const isBeverageEntry = (candidate: FoodCandidate): boolean =>
  candidate.category === 'Beverages' ||
  /^(alcoholic )?beverages?\b/i.test(candidate.name);

/**
 * Primer tramo de la descripción, que en la USDA es el alimento base
 * ("Potatoes, french fried..."). El prefijo "Beverages," no cuenta.
 */
const headTokens = (name: string): string[] => {
  const segments = name.split(',').map((segment) => segment.trim());
  const head =
    segments.length > 1 && /^(alcoholic )?beverages?$/i.test(segments[0])
      ? segments[1]
      : segments[0];
  return tokenize(head ?? '');
};

/** Búsqueda ya troceada, para no repetir el trabajo con cada candidato */
interface ParsedQuery {
  all: string[];
  core: string[];
  preparations: string[];
  /** Peso de cada palabra del alimento: las raras entre los candidatos pesan más */
  weights: Map<string, number>;
}

function parseQuery(query: string, candidates: FoodCandidate[]): ParsedQuery {
  const all = tokenize(query).filter((t) => !STOP_WORDS.has(t));
  const core = all.filter((t) => !PREPARATIONS.has(t));
  const preparations = all.filter((t) => PREPARATIONS.has(t));

  // "arepa" identifica el alimento mejor que "corn" si casi todos los
  // candidatos llevan "corn": cuanto menos se repite una palabra, más pesa.
  const names = candidates.map((c) => new Set(tokenize(c.name)));
  const weights = new Map<string, number>();
  for (const token of core) {
    const found = names.filter((words) => words.has(token)).length;
    weights.set(token, 1 + Math.log(names.length / Math.max(found, 1)));
  }
  return { all, core, preparations, weights };
}

function score(
  query: ParsedQuery,
  candidate: FoodCandidate,
  options: PickOptions,
): number {
  const words = new Set(tokenize(candidate.name));

  // 1. Cuánto del alimento pedido aparece en la descripción (hasta 10)
  const total = query.core.reduce((sum, t) => sum + query.weights.get(t)!, 0);
  const matched = query.core
    .filter((t) => words.has(t))
    .reduce((sum, t) => sum + query.weights.get(t)!, 0);
  const coverage = total > 0 ? matched / total : 0;
  let points = 10 * coverage;

  // Los dos siguientes solo cuentan en la medida en que el alimento encaja:
  // que un pescado esté "raw" no lo acerca a unas frutas "raw".

  // 2. La preparación pedida (hasta 4)
  if (query.preparations.length > 0) {
    const found = query.preparations.filter((t) => words.has(t)).length;
    points += (coverage * 4 * found) / query.preparations.length;
  }

  // 3. El alimento base de la descripción es el que se busca (hasta 5):
  // "Rice, brown" sí; "Pork sausage rice links" solo en parte.
  const head = headTokens(candidate.name);
  if (head.length > 0) {
    const inQuery = head.filter((t) => query.core.includes(t)).length;
    points += (coverage * 5 * inQuery) / head.length;
  }

  // 4. Derivados, marcas y palabras de más
  let extras = 0;
  for (const word of words) {
    if (query.all.includes(word)) continue;
    extras += 1;
    points -= DERIVATIVE_WORDS.get(word) ?? 0;
  }
  points -= Math.min(extras * 0.3, 3);
  if (BRAND.test(candidate.name)) points -= 3;

  // 5. Sin calorías el alimento saldría con 0 kcal
  if (candidate.calories === null) points -= 5;

  // 6. Bebidas
  const beverageEntry = isBeverageEntry(candidate);
  if (options.isBeverage) {
    if (beverageEntry || [...words].some((w) => LIQUID_WORDS.has(w))) {
      points += 4;
    }
    const alcoholic = /alcoholic/i.test(candidate.name);
    if (!alcoholic && (candidate.calories ?? 0) > MAX_DRINK_KCAL) points -= 8;
  } else if (options.isBeverage === false && beverageEntry) {
    points -= 6;
  }

  return points;
}

/**
 * Puntuación de cada candidato de la USDA para la búsqueda, en el mismo
 * orden. Más alto es mejor encaje.
 */
export function scoreCandidates(
  query: string,
  candidates: FoodCandidate[],
  options: PickOptions = {},
): number[] {
  const parsed = parseQuery(query, candidates);
  // La posición en la USDA también cuenta: es su orden de relevancia y
  // desempata cuando ningún candidato encaja del todo.
  return candidates.map(
    (candidate, index) =>
      score(parsed, candidate, options) - index * RANK_PENALTY,
  );
}

/**
 * Parte del alimento buscado (sin contar la preparación) que aparece en la
 * descripción de la USDA, de 0 a 1. Con 0 el alimento elegido no tiene nada
 * que ver con lo que se pidió.
 */
export function matchCoverage(query: string, foodName: string): number {
  const core = tokenize(query).filter(
    (t) => !STOP_WORDS.has(t) && !PREPARATIONS.has(t),
  );
  if (core.length === 0) return 1;
  const words = new Set(tokenize(foodName));
  return core.filter((t) => words.has(t)).length / core.length;
}

/**
 * Elige el candidato con mejor puntuación. A igualdad gana el primero, que
 * es el orden de relevancia de la USDA.
 */
export function pickBestCandidate(
  query: string,
  candidates: FoodCandidate[],
  options: PickOptions = {},
): FoodCandidate | null {
  const scores = scoreCandidates(query, candidates, options);
  let best: FoodCandidate | null = null;
  let bestScore = -Infinity;
  candidates.forEach((candidate, index) => {
    if (scores[index] > bestScore) {
      best = candidate;
      bestScore = scores[index];
    }
  });
  return best;
}
