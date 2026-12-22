/** Prefix a public/ path with the GitHub Pages base path when one is set. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function asset(path: string): string {
  if (!path || /^(https?:)?\/\//.test(path) || path.startsWith("data:")) return path;
  if (BASE_PATH && path.startsWith(BASE_PATH + "/")) return path;
  return `${BASE_PATH}${path.startsWith("/") ? "" : "/"}${path}`;
}
