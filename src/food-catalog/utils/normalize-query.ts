/**
 * Convierte una query de alimento en la clave de la caché (`food_queries`).
 * Solo unifica diferencias de escritura y de orden de palabras ("cooked red
 * beans" y "red beans cooked" son la misma clave); a la USDA se envía la query
 * original.
 */
export function normalizeQuery(query: string): string {
  return query
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ') // signos de puntuación a espacio
    .split(/\s+/) // colapsa espacios
    .filter((word) => word !== '')
    .sort() // el orden de las palabras no cambia la clave
    .join(' ');
}
