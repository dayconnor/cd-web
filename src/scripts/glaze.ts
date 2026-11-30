// Subtle living oil-glaze ambient light shader + persisted dusk / golden-cream theme toggle.
(() => {
  const html = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const canvas = document.getElementById("glaze") as HTMLCanvasElement | null;

  const setTheme = (next: "dusk" | "stone") => {
    html.dataset.theme = next;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = next === "stone" ? "#f6efe0" : "#15100c";
    try {
      localStorage.setItem("cd-theme", next);
    } catch {}
    window.dispatchEvent(new CustomEvent("cd-theme-change", { detail: next }));
  };

  toggle?.addEventListener("click", () => {
    const next = html.dataset.theme === "stone" ? "dusk" : "stone";
    setTheme(next);
  });

  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true });
  if (!gl) return;

  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }`;
  const fs = `
    precision mediump float;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_light;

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
      vec2 q = uv * 1.15 - u_time * vec2(0.008, 0.012);
      vec2 warp = vec2(
        fbm(q + vec2(0.0, 0.03 * u_time)),
        fbm(q + vec2(4.1, 2.3) - 0.025 * u_time)
      );
      float f = fbm(q + 2.1 * warp);

      vec3 gold = vec3(0.87, 0.65, 0.32);
      vec3 amber = vec3(0.76, 0.43, 0.21);
      vec3 duskSea = vec3(0.24, 0.34, 0.45);

      vec3 col = mix(amber, gold, smoothstep(0.32, 0.68, warp.x));
      col = mix(col, duskSea, smoothstep(0.55, 0.85, warp.y) * (0.28 - 0.14 * u_light));

      float mask = smoothstep(0.42, 0.76, f);
      float alpha = mask * mix(0.13, 0.19, u_light);
      gl_FragColor = vec4(col * alpha, alpha);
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
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uLight = gl.getUniformLocation(prog, "u_light");

  const resize = () => {
    const scale = 0.2;
    const h = Math.min(document.documentElement.scrollHeight, 6000);
    canvas.width = Math.max(120, Math.floor(window.innerWidth * scale));
    canvas.height = Math.max(120, Math.floor(h * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener("resize", resize);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();

  const render = (now: number) => {
    const t = reduced ? 12.0 : (now - start) * 0.001;
    const isLight = html.dataset.theme === "stone" ? 1.0 : 0.0;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uLight, isLight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!reduced) requestAnimationFrame(render);
  };

  requestAnimationFrame(render);
  window.addEventListener("cd-theme-change", () => {
    if (reduced) requestAnimationFrame(render);
  });
})();
