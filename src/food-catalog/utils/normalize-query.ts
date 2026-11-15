/**
 * Convierte una query de alimento en la clave de la caché (`food_queries`).
 * Solo unifica diferencias de escritura; a la USDA se envía la query original.
 */
export function normalizeQuery(query: string): string {
  return query
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ') // signos de puntuación a espacio
    .replace(/\s+/g, ' ') // colapsa espacios
    .trim();
}
