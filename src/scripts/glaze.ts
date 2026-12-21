// Living Romantic oil-glaze shader (mood-reactive + subtle gallery-lamp warmth),
// slow celestial parallax, and persisted dusk / warm-vellum theme toggle.
(() => {
  const html = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const canvas = document.getElementById("glaze") as HTMLCanvasElement | null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const syncToggle = (theme: string) => {
    if (!toggle) return;
    const isStone = theme === "stone";
    toggle.setAttribute("aria-pressed", String(isStone));
    toggle.setAttribute("aria-label", isStone ? "Switch to torchlit dusk theme" : "Switch to warm vellum theme");
    toggle.title = isStone ? "Switch to torchlit dusk" : "Switch to warm vellum";
  };

  const setTheme = (next: "dusk" | "stone") => {
    html.dataset.theme = next;
    syncToggle(next);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = next === "stone" ? "#f5eee2" : "#15100c";
    try {
      localStorage.setItem("cd-theme-v2", next);
    } catch {}
    window.dispatchEvent(new CustomEvent("cd-theme-change", { detail: next }));
  };

  syncToggle(html.dataset.theme ?? "dusk");

  toggle?.addEventListener("click", () => {
    const next = html.dataset.theme === "stone" ? "dusk" : "stone";
    setTheme(next);
  });

  // Slow parallax depth on background celestial cartography
  const bgSvg = document.querySelector<SVGElement>(".bg-geometry svg");
  if (bgSvg && !reduced) {
    let ticking = false;
    const updateParallax = () => {
      ticking = false;
      const shift = Math.min(window.scrollY * 0.08, 240);
      bgSvg.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateParallax);
        }
      },
      { passive: true }
    );
    updateParallax();
  }

  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true });
  if (!gl) return;

  // Palettes for Thomas Cole's The Course of Empire (I–V) + default dusk
  type RGB = [number, number, number];
  interface Mood {
    warm: RGB;
    mid: RGB;
    cool: RGB;
  }

  const moods: Mood[] = [
    // I. The Savage State — breaking dawn storm
    { warm: [0.89, 0.68, 0.39], mid: [0.64, 0.43, 0.26], cool: [0.11, 0.22, 0.32] },
    // II. The Arcadian State — warm golden morning
    { warm: [0.94, 0.76, 0.41], mid: [0.76, 0.55, 0.25], cool: [0.15, 0.28, 0.37] },
    // III. Consummation — sunlit marble & burnished noon gold
    { warm: [0.98, 0.79, 0.42], mid: [0.85, 0.51, 0.23], cool: [0.14, 0.26, 0.42] },
    // IV. Destruction — tempest, ember & crimson smoke
    { warm: [0.92, 0.49, 0.20], mid: [0.78, 0.24, 0.14], cool: [0.10, 0.15, 0.24] },
    // V. Desolation — hushed amber dusk & Prussian moonlit nocturne
    { warm: [0.82, 0.61, 0.36], mid: [0.46, 0.43, 0.48], cool: [0.08, 0.17, 0.32] },
  ];

  // Homepage opens on Plate I (0); inner pages open on warm golden-amber dusk
  const isHome = Boolean(document.getElementById("empire-stage"));
  const initialMood: Mood = isHome
    ? moods[0]
    : { warm: [0.91, 0.70, 0.37], mid: [0.66, 0.44, 0.24], cool: [0.10, 0.21, 0.33] };

  const curWarm: RGB = [...initialMood.warm];
  const curMid: RGB = [...initialMood.mid];
  const curCool: RGB = [...initialMood.cool];
  let tgtMood: Mood = initialMood;

  window.addEventListener("cd-glaze-mood", (e) => {
    const idx = Number((e as CustomEvent<number>).detail);
    if (idx >= 0 && idx < moods.length) {
      tgtMood = moods[idx];
      if (reduced) {
        for (let i = 0; i < 3; i++) {
          curWarm[i] = tgtMood.warm[i];
          curMid[i] = tgtMood.mid[i];
          curCool[i] = tgtMood.cool[i];
        }
        requestAnimationFrame(render);
      }
    }
  });

  // Subtle gallery-lamp pointer warmth (desktop fine pointers only)
  let ptrClientX = window.innerWidth * 0.5;
  let ptrClientY = window.innerHeight * 0.34;
  let curMouseX = 0.5;
  let curMouseY = 0.34;
  let tgtMouseActive = 0;
  let curMouseActive = 0;

  if (!reduced && matchMedia("(pointer: fine)").matches) {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        ptrClientX = e.clientX;
        ptrClientY = e.clientY;
        tgtMouseActive = 1;
      },
      { passive: true }
    );
    document.addEventListener("pointerleave", () => {
      tgtMouseActive = 0;
    });
  }

  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }`;
  const fs = `
    precision mediump float;
    uniform vec2 u_res;
    uniform float u_scroll;
    uniform float u_time;
    uniform float u_light;
    uniform vec3 u_warm;
    uniform vec3 u_mid;
    uniform vec3 u_cool;
    uniform vec2 u_mouse;
    uniform float u_mouseActive;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p){
      float s = 0.0, w = 0.5;
      for(int i=0;i<4;i++){ s += w * noise(p); p = p * 2.02 + vec2(13.0, 7.0); w *= 0.5; }
      return s / 0.9375;
    }

    void main(){
      vec2 uv = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / max(u_res.x, 1.0);
      uv.y += u_scroll;
      float nx = gl_FragCoord.x / max(u_res.x, 1.0);

      vec2 q = uv * 1.05 - u_time * vec2(0.005, 0.007);
      vec2 warp = vec2(
        fbm(q + vec2(0.0, 0.018 * u_time)),
        fbm(q + vec2(4.1, 2.3) - 0.015 * u_time)
      );
      float f = fbm(q + 2.0 * warp);

      // Romantic chiaroscuro: radiant horizon break cooling into twilight margins
      vec2 sunCenter = vec2(0.54, 0.34);
      vec2 dSun = (uv - sunCenter) * vec2(0.78, 1.45);
      float horizonGlow = exp(-dot(dSun, dSun) * 2.15);

      float edge = abs(nx - 0.5) * 2.0;
      float twilight = clamp(edge * 0.65 + smoothstep(0.32, 1.7, uv.y) * 0.55, 0.0, 1.0);

      vec3 warmCol = mix(u_mid, u_warm, smoothstep(0.28, 0.72, warp.x * 0.65 + horizonGlow * 0.55));
      float coolMix = smoothstep(0.22, 0.92, twilight * (0.65 + 0.35 * warp.y)) * (1.0 - horizonGlow * 0.72);
      vec3 col = mix(warmCol, u_cool, coolMix * mix(0.88, 0.22, u_light));

      float mist = smoothstep(0.32, 0.78, f);
      float warmStrength = horizonGlow * (0.55 + 0.45 * mist);
      float ambientMist = mist * mix(0.34, 0.26, u_light);
      float intensity = max(warmStrength * mix(0.21, 0.18, u_light), ambientMist * mix(0.14, 0.13, u_light));

      float edgeFade = 1.0 - smoothstep(0.72, 1.08, edge) * mix(0.35, 0.45, u_light);
      float alpha = clamp(intensity * edgeFade, 0.0, 0.25);

      // Whisper-subtle gallery oil-lamp warmth near pointer
      vec2 dLamp = uv - u_mouse;
      float lamp = exp(-dot(dLamp, dLamp) * 9.5) * u_mouseActive;
      float lampAlpha = lamp * mix(0.07, 0.03, u_light) * (0.72 + 0.28 * mist);
      vec3 lampCol = mix(u_warm, vec3(0.96, 0.76, 0.44), 0.5);

      vec3 finalCol = col * alpha + lampCol * lampAlpha;
      float finalAlpha = clamp(alpha + lampAlpha, 0.0, 0.30);
      gl_FragColor = vec4(finalCol, finalAlpha);
    }
  `;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };

  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "u_res");
  const uScroll = gl.getUniformLocation(prog, "u_scroll");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uLight = gl.getUniformLocation(prog, "u_light");
  const uWarm = gl.getUniformLocation(prog, "u_warm");
  const uMid = gl.getUniformLocation(prog, "u_mid");
  const uCool = gl.getUniformLocation(prog, "u_cool");
  const uMouse = gl.getUniformLocation(prog, "u_mouse");
  const uMouseActive = gl.getUniformLocation(prog, "u_mouseActive");

  const resize = () => {
    const scale = 0.2;
    canvas.width = Math.max(120, Math.floor(window.innerWidth * scale));
    canvas.height = Math.max(120, Math.floor(window.innerHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener("resize", () => {
    resize();
    if (reduced) requestAnimationFrame(render);
  }, { passive: true });

  const start = performance.now();
  let rafId: number | null = null;

  const render = (now: number) => {
    rafId = null;
    const t = reduced ? 12.0 : (now - start) * 0.001;
    const isLight = html.dataset.theme === "stone" ? 1.0 : 0.0;
    const vw = Math.max(window.innerWidth, 1);
    const scrollNorm = Math.max(window.scrollY, 0) / vw;
    const tgtMouseX = ptrClientX / vw;
    const tgtMouseY = ptrClientY / vw + scrollNorm;

    // Smoothly breathe between Course of Empire sky moods & lamp pointer position
    for (let i = 0; i < 3; i++) {
      curWarm[i] += (tgtMood.warm[i] - curWarm[i]) * 0.038;
      curMid[i] += (tgtMood.mid[i] - curMid[i]) * 0.038;
      curCool[i] += (tgtMood.cool[i] - curCool[i]) * 0.038;
    }
    curMouseX += (tgtMouseX - curMouseX) * 0.055;
    curMouseY += (tgtMouseY - curMouseY) * 0.055;
    curMouseActive += (tgtMouseActive - curMouseActive) * 0.04;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uScroll, scrollNorm);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uLight, isLight);
    gl.uniform3f(uWarm, curWarm[0], curWarm[1], curWarm[2]);
    gl.uniform3f(uMid, curMid[0], curMid[1], curMid[2]);
    gl.uniform3f(uCool, curCool[0], curCool[1], curCool[2]);
    gl.uniform2f(uMouse, curMouseX, curMouseY);
    gl.uniform1f(uMouseActive, curMouseActive);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!reduced && !document.hidden) {
      rafId = requestAnimationFrame(render);
    }
  };

  if (!document.hidden || reduced) {
    rafId = requestAnimationFrame(render);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (!reduced && rafId === null) {
      rafId = requestAnimationFrame(render);
    }
  });
  if (reduced) {
    let scrollQueued = false;
    window.addEventListener("scroll", () => {
      if (scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame((now) => {
        scrollQueued = false;
        render(now);
      });
    }, { passive: true });
  }
  window.addEventListener("cd-theme-change", () => {
    if (reduced) requestAnimationFrame(render);
  });
})();
