/** True only in the `vite build --mode crazygames` bundle; the production build drops every branch behind it. */
export const IS_CG: boolean = import.meta.env.MODE === 'crazygames';

/** Resolves a site-root asset path such as `/art/x.png` against the build's base URL. */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL ?? '/';
  return base + path.replace(/^\//, '');
}
