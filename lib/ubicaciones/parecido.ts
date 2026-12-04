// Sugerencias de nombres parecidos (aldeas, municipios) sin importar tildes, mayúsculas ni errores
// pequeños: "concexcion de maria" encuentra "Concepción de María". La App usa el mismo cálculo.

/** "Concepción  de María" -> "concepcion de maria" */
export function normalizar(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuántas letras hay que cambiar, quitar o agregar para pasar de a a b (Levenshtein). */
export function distancia(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Qué tanto se parece lo escrito al nombre, de 0 a 1. Cuenta como parecido si coincide el comienzo
 * (la persona sigue escribiendo) o si la palabra completa tiene pocos errores.
 */
export function parecido(escrito: string, nombre: string): number {
  const q = normalizar(escrito);
  const n = normalizar(nombre);
  if (!q || !n) return 0;
  if (q === n) return 1;
  if (n.startsWith(q)) return 0.9 + 0.1 * (q.length / n.length) - 0.001;
  const completo = 1 - distancia(q, n) / Math.max(q.length, n.length);
  // Comparar con el comienzo del nombre del mismo largo ("concexcion d" ~ "concepcion d")
  const inicio = q.length < n.length ? (1 - distancia(q, n.slice(0, q.length)) / q.length) * 0.92 : 0;
  // Alguna palabra del nombre empieza igual ("solubre" ~ "Llano de Solubre")
  const palabra = n.split(" ").some((w) => w.length >= 3 && w.startsWith(q)) ? 0.8 : 0;
  return Math.max(completo, inicio, palabra);
}

/** Los nombres más parecidos a lo escrito (de mayor a menor), solo los que pasan el mínimo. */
export function sugerencias<T>(lista: T[], escrito: string, nombre: (x: T) => string, max = 6, minimo = 0.6): T[] {
  const q = normalizar(escrito);
  if (q.length < 2) return [];
  return lista
    .map((x) => ({ x, p: parecido(q, nombre(x)) }))
    .filter((r) => r.p >= minimo)
    .sort((a, b) => b.p - a.p || nombre(a.x).localeCompare(nombre(b.x), "es"))
    .slice(0, max)
    .map((r) => r.x);
}

/** La que coincide exacto (sin importar tildes ni mayúsculas), si hay. */
export function igual<T>(lista: T[], escrito: string, nombre: (x: T) => string): T | undefined {
  const q = normalizar(escrito);
  return q ? lista.find((x) => normalizar(nombre(x)) === q) : undefined;
}
