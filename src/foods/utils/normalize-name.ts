/**
 * Clave de un nombre de alimento escrito por el usuario: minúsculas, sin
 * acentos ni signos y con los espacios colapsados. A diferencia de la clave
 * de `food_queries` no se ordenan las palabras: "café con leche" y "leche
 * con café" pueden no ser lo mismo.
 */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word !== '')
    .join(' ');
}

/** Primera letra en mayúscula, como los nombres que da el análisis de fotos. */
export function displayName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}
