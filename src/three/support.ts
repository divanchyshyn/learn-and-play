let supported: boolean | null = null;

/** Whether this device can draw 3D graphics. */
export function hasWebGL(): boolean {
  if (supported !== null) return supported;
  try {
    const context = typeof WebGL2RenderingContext === 'undefined' ? null : document.createElement('canvas').getContext('webgl2');
    supported = context !== null;
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    supported = false;
  }
  return supported;
}
