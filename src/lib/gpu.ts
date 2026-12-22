/**
 * A rough GPU tier, decided once on the client from the WebGL renderer name,
 * core count, memory and screen. Scenes read it to pick particle counts,
 * pixel ratio and whether post effects run.
 *
 *  0: no WebGL2, or a very weak device. Show stills.
 *  1: phones and integrated graphics. Light scene, no bloom.
 *  2: good laptops. Full scene, bloom at half resolution.
 *  3: desktop GPUs. Everything.
 */
export type GpuTier = 0 | 1 | 2 | 3;

export function detectGpuTier(): GpuTier {
  if (typeof window === "undefined") return 1;
  // Manual override for testing, e.g. ?gpu=1
  const forced = new URLSearchParams(window.location.search).get("gpu");
  if (forced && /^[0-3]$/.test(forced)) return Number(forced) as GpuTier;
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" });
  } catch {
    gl = null;
  }
  if (!gl) return 0;

  let renderer = "";
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  if (ext) renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "").toLowerCase();
  gl.getExtension("WEBGL_lose_context")?.loseContext();

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory ?? 8;
  const mobile = /android|iphone|ipad|ipod|mobile/i.test(nav.userAgent) || window.matchMedia("(pointer: coarse)").matches;

  if (/swiftshader|llvmpipe|software|basic render/.test(renderer)) return 0;
  if (mobile) return mem >= 6 && /apple|adreno \(tm\) (7|8)|mali-g7/.test(renderer) ? 2 : 1;
  if (/rtx|radeon rx|geforce gtx (10|16)|apple m[2-9]|apple m1 (pro|max|ultra)|arc a/.test(renderer)) return 3;
  if (/apple m1|apple gpu|radeon|geforce|quadro/.test(renderer)) return 2;
  if (/intel|uhd|iris|mali|adreno/.test(renderer)) return cores >= 8 && mem >= 8 ? 2 : 1;
  return cores >= 8 ? 2 : 1;
}
