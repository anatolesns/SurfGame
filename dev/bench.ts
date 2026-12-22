// GPU cost of a frame: window.__bench(render, gl) returns the mean milliseconds per frame.
declare global {
  interface Window {
    __bench?: (frames?: number) => number;
  }
}

export function installBench(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  frame: () => void,
) {
  const pixel = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  window.__bench = (frames = 60) => {
    frame();
    sync();
    const start = performance.now();
    for (let i = 0; i < frames; i++) {
      frame();
      sync();
    }
    return Math.round(((performance.now() - start) / frames) * 100) / 100;
  };
}
