import { staticFile } from "remotion";

/**
 * Media path in props -> URL the renderer can load:
 * - http(s) and data URLs pass through;
 * - absolute paths (POSIX, or Windows drive paths) become file:// URLs;
 * - anything else is relative to remotion-composer/public/.
 */
export const resolveAsset = (src: string): string => {
  if (/^(https?:|data:)/i.test(src)) return src;
  const path = src.replace(/^file:\/\//i, "").replace(/\\/g, "/");
  const drive = path.match(/^\/?([A-Za-z]:\/.*)$/);
  if (drive) return `file:///${drive[1]}`;
  if (path.startsWith("/")) return `file://${path}`;
  return staticFile(path);
};
