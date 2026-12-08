const MAX_DPR = 2;

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;

void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uImageSize;
uniform vec2 uFocal;
uniform float uTime;
uniform float uStrength;

varying vec2 vUv;

vec2 coverUv(vec2 uv, vec2 viewSize, vec2 imgSize, vec2 focal) {
  float viewAspect = viewSize.x / max(viewSize.y, 1.0);
  float imgAspect = imgSize.x / max(imgSize.y, 1.0);
  vec2 scale = viewAspect < imgAspect
    ? vec2(viewAspect / imgAspect, 1.0)
    : vec2(1.0, imgAspect / viewAspect);
  return uv * scale + (1.0 - scale) * focal;
}

void main() {
  vec2 baseUv = coverUv(vUv, uResolution, uImageSize, uFocal);

  float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
  vec2 p = vec2(baseUv.x * imgAspect, baseUv.y);

  float drift = sin(p.x * 2.6 + uTime * 0.24) * 0.35 + cos(p.y * 3.1 - uTime * 0.21) * 0.35;

  vec2 d1 = vec2(0.82, 0.57);
  vec2 d2 = vec2(-0.61, 0.79);
  vec2 d3 = vec2(0.34, -0.94);
  vec2 d4 = vec2(-0.91, -0.41);

  float ph1 = dot(p, d1) * 6.8 + uTime * 0.48 + drift;
  float ph2 = dot(p, d2) * 9.8 - uTime * 0.41 - drift * 0.8;
  float ph3 = dot(p, d3) * 15.2 + uTime * 0.62;
  float ph4 = dot(p, d4) * 21.5 - uTime * 0.54;

  vec2 grad =
    d1 * cos(ph1) * 1.0 +
    d2 * cos(ph2) * 0.76 +
    d3 * cos(ph3) * 0.42 +
    d4 * cos(ph4) * 0.22;

  vec2 edge = smoothstep(0.0, 0.045, baseUv) * smoothstep(0.0, 0.045, 1.0 - baseUv);
  float edgeMask = edge.x * edge.y;
  float surfaceMask = mix(0.68, 1.15, 1.0 - smoothstep(0.08, 0.85, baseUv.y));

  vec2 refractOffset = grad * (0.0032 * uStrength * edgeMask * surfaceMask);
  refractOffset.x /= imgAspect;

  vec2 uvR = clamp(baseUv + refractOffset * 1.08, 0.0, 1.0);
  vec2 uvG = clamp(baseUv + refractOffset, 0.0, 1.0);
  vec2 uvB = clamp(baseUv + refractOffset * 0.92, 0.0, 1.0);

  vec3 color = vec3(
    texture2D(uTexture, uvR).r,
    texture2D(uTexture, uvG).g,
    texture2D(uTexture, uvB).b
  );

  float caustic = (sin(ph2 + ph3 * 0.5) + cos(ph1 - ph4 * 0.4)) * 0.5;
  float highlight = smoothstep(0.45, 0.95, max(color.g, color.b));
  color *= 1.0 + caustic * (0.028 * uStrength * surfaceMask * highlight);

  gl_FragColor = vec4(color, 1.0);
}
`;

interface GlResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  texture: WebGLTexture;
  uResolution: WebGLUniformLocation;
  uFocal: WebGLUniformLocation;
  uTime: WebGLUniformLocation;
  uStrength: WebGLUniformLocation;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function readFocal(backdrop: HTMLElement): [number, number] {
  const style = getComputedStyle(backdrop);
  const fx = Number.parseFloat(style.getPropertyValue('--aqua-focal-x'));
  const fy = Number.parseFloat(style.getPropertyValue('--aqua-focal-y'));
  return [
    Number.isFinite(fx) ? fx : 0.6,
    Number.isFinite(fy) ? fy : 0.25,
  ];
}

function createGlResources(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
): GlResources | null {
  if (image.naturalWidth <= 0 || image.naturalHeight <= 0) return null;

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl || gl.isContextLost()) return null;
  gl.clearColor(0, 0, 0, 0);

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const aPos = gl.getAttribLocation(program, 'aPos');
  const uTexture = gl.getUniformLocation(program, 'uTexture');
  const uResolution = gl.getUniformLocation(program, 'uResolution');
  const uImageSize = gl.getUniformLocation(program, 'uImageSize');
  const uFocal = gl.getUniformLocation(program, 'uFocal');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uStrength = gl.getUniformLocation(program, 'uStrength');

  if (
    aPos < 0 ||
    !uTexture ||
    !uResolution ||
    !uImageSize ||
    !uFocal ||
    !uTime ||
    !uStrength
  ) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  if (!buffer || !texture) {
    if (buffer) gl.deleteBuffer(buffer);
    if (texture) gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  } catch {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }

  if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) {
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.uniform1i(uTexture, 0);
  gl.uniform2f(uImageSize, image.naturalWidth, image.naturalHeight);

  return {
    gl,
    program,
    buffer,
    texture,
    uResolution,
    uFocal,
    uTime,
    uStrength,
  };
}

function disposeGlResources(resources: GlResources | null): void {
  if (!resources || resources.gl.isContextLost()) return;
  resources.gl.deleteTexture(resources.texture);
  resources.gl.deleteBuffer(resources.buffer);
  resources.gl.deleteProgram(resources.program);
}

function waitForImage(image: HTMLImageElement): Promise<boolean> {
  if (image.complete) {
    return Promise.resolve(image.naturalWidth > 0 && image.naturalHeight > 0);
  }
  return new Promise((resolve) => {
    const onLoad = () => {
      cleanup();
      resolve(image.naturalWidth > 0 && image.naturalHeight > 0);
    };
    const onError = () => {
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      image.removeEventListener('load', onLoad);
      image.removeEventListener('error', onError);
    };
    image.addEventListener('load', onLoad, { once: true });
    image.addEventListener('error', onError, { once: true });
  });
}

export function initWaterMotion(): void {
  const backdrop = document.querySelector<HTMLElement>('[data-aqua-backdrop]');
  const image = backdrop?.querySelector<HTMLImageElement>('[data-aqua-image]');
  const canvas = backdrop?.querySelector<HTMLCanvasElement>('[data-aqua-canvas]');
  if (!backdrop || !image || !canvas || canvas.dataset.aquaInit === '1') return;
  canvas.dataset.aquaInit = '1';

  const hero = document.querySelector<HTMLElement>('[data-aqua-hero]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-aqua-toggle]');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let res: GlResources | null = null;
  let ready = false;
  let contextLost = false;
  let heroVisible = true;
  let playing = !motionQuery.matches;
  let manualState: 'playing' | 'paused' | null = null;
  let rafId: number | null = null;
  let elapsed = 0;
  let strength = 0;
  let lastTimestamp = 0;
  let focal: [number, number] = readFocal(backdrop);

  const syncToggle = (): void => {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    toggle.dataset.state = playing ? 'playing' : 'paused';
    toggle.title = playing ? 'Tạm dừng chuyển động nước' : 'Bật chuyển động nước';
  };

  const stopLoop = (): void => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTimestamp = 0;
  };

  const shouldRun = (): boolean =>
    ready && !contextLost && playing && heroVisible && !document.hidden;

  const resize = (): boolean => {
    if (!res) return false;
    const rect = backdrop.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    focal = readFocal(backdrop);
    res.gl.viewport(0, 0, width, height);
    res.gl.uniform2f(res.uResolution, width, height);
    res.gl.uniform2f(res.uFocal, focal[0], focal[1]);
    return true;
  };

  const drawFrame = (): boolean => {
    if (!res || res.gl.isContextLost()) return false;
    res.gl.uniform1f(res.uTime, elapsed);
    res.gl.uniform1f(res.uStrength, strength);
    res.gl.drawArrays(res.gl.TRIANGLE_STRIP, 0, 4);
    return !res.gl.isContextLost();
  };

  const tick = (now: number): void => {
    rafId = null;
    if (!shouldRun()) return;

    if (lastTimestamp > 0) {
      const dt = Math.min(Math.max((now - lastTimestamp) / 1000, 0), 0.1);
      elapsed += dt;
      if (strength < 1) {
        strength = Math.min(1, strength + dt * 0.85);
      }
    }
    lastTimestamp = now;

    if (!drawFrame()) {
      handleUnavailable();
      return;
    }

    if (shouldRun()) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const syncLoop = (): void => {
    if (shouldRun()) {
      if (rafId === null) {
        lastTimestamp = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  };

  const handleUnavailable = (): void => {
    ready = false;
    stopLoop();
    canvas.classList.remove('is-ready');
    if (toggle) toggle.hidden = true;
  };

  const startGl = (): boolean => {
    disposeGlResources(res);
    res = createGlResources(canvas, image);
    if (!res) return false;
    if (!resize() || !drawFrame() || res.gl.getError() !== res.gl.NO_ERROR) {
      disposeGlResources(res);
      res = null;
      return false;
    }

    ready = true;
    contextLost = false;
    canvas.classList.add('is-ready');
    syncToggle();
    if (toggle) toggle.hidden = false;
    syncLoop();
    return true;
  };

  const onResize = (): void => {
    if (!ready || contextLost) return;
    if (!resize()) return;
    if (!drawFrame()) {
      handleUnavailable();
    }
  };

  const onVisibilityChange = (): void => {
    syncLoop();
    if (!document.hidden && ready && !contextLost && rafId === null) {
      if (!drawFrame()) {
        handleUnavailable();
      }
    }
  };

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    res = null;
    handleUnavailable();
  });

  canvas.addEventListener('webglcontextrestored', () => {
    if (!startGl()) {
      handleUnavailable();
    }
  });

  toggle?.addEventListener('click', () => {
    if (!ready || contextLost) return;
    playing = !playing;
    manualState = playing ? 'playing' : 'paused';
    syncToggle();
    syncLoop();
  });

  motionQuery.addEventListener('change', (event) => {
    if (event.matches) {
      playing = false;
      manualState = null;
    } else if (manualState !== 'paused') {
      playing = true;
    }
    syncToggle();
    syncLoop();
  });

  document.addEventListener('visibilitychange', onVisibilityChange);

  if (hero && typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        heroVisible = entry.isIntersecting;
        syncLoop();
      },
      { threshold: 0 },
    );
    observer.observe(hero);
  }

  if (typeof ResizeObserver === 'function') {
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(backdrop);
  }
  window.addEventListener('resize', onResize, { passive: true });

  void waitForImage(image).then((loaded) => {
    if (!loaded || contextLost) return;
    if (!startGl()) {
      handleUnavailable();
    }
  });
}
