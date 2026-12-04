/* Live Topographic Contour & Compass Bearing Graphics Engine (WebGL2 with 2D Canvas Fallback) */
(function (global) {
  'use strict';

  function initTerrainEngine(canvas) {
    if (!canvas) return;
    const motionQuery = global.matchMedia('(prefers-reduced-motion: reduce)');
    let reduceMotion = motionQuery.matches;
    let pointerX = 0.0;
    let pointerY = 0.0;
    let targetX = 0.0;
    let targetY = 0.0;
    let rafId = null;

    global.addEventListener('pointermove', (e) => {
      targetX = (e.clientX / Math.max(1, global.innerWidth) - 0.5) * 0.45;
      targetY = (e.clientY / Math.max(1, global.innerHeight) - 0.5) * 0.45;
    }, { passive: true });

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power'
    });

    if (gl) {
      startWebGL2(gl);
    } else {
      startCanvas2D(canvas);
    }

    function startWebGL2(ctx) {
      const vsSource = `#version 300 es
        precision highp float;
        const vec2 VERTS[3] = vec2[3](
          vec2(-1.0, -1.0),
          vec2( 3.0, -1.0),
          vec2(-1.0,  3.0)
        );
        out vec2 vUv;
        void main() {
          vec2 p = VERTS[gl_VertexID];
          vUv = p * 0.5 + 0.5;
          gl_Position = vec4(p, 0.0, 1.0);
        }`;

      const fsSource = `#version 300 es
        precision highp float;
        in vec2 vUv;
        out vec4 fragColor;

        uniform vec2 uRes;
        uniform float uTime;
        uniform vec2 uPointer;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += amp * noise(p);
            p = rot * p * 2.02 + vec2(4.1, 1.7);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
          vec2 uv = (vUv - 0.5) * aspect;

          vec2 drift = vec2(uTime * 0.018, uTime * 0.011) + uPointer * 0.25;
          float elev = fbm(uv * 2.35 + drift);
          float ridge = fbm(uv * 4.8 - drift * 0.6 + vec2(elev * 0.8));
          float h = elev * 0.72 + ridge * 0.28;

          // Anti-aliased topographic elevation contour lines
          float levels = 15.0;
          float f = fract(h * levels);
          float df = fwidth(h * levels);
          float minorLine = 1.0 - smoothstep(0.0, max(0.025, df * 1.35), min(f, 1.0 - f));

          float majorLevels = 3.0;
          float mf = fract(h * majorLevels);
          float mdf = fwidth(h * majorLevels);
          float majorLine = 1.0 - smoothstep(0.0, max(0.03, mdf * 1.6), min(mf, 1.0 - mf));

          // Radar sweep bearing radiating from upper-right telemetry anchor
          vec2 radarOrigin = vec2(0.32 * aspect.x, 0.05);
          vec2 rel = uv - radarOrigin;
          float dist = length(rel);
          float angle = atan(rel.y, rel.x);
          float sweepAngle = mod(uTime * 0.42, 6.2831853) - 3.1415926;
          float diff = mod(sweepAngle - angle + 6.2831853, 6.2831853);
          float sweep = exp(-diff * 3.4) * smoothstep(1.35, 0.05, dist) * 0.42;

          // Subtle coordinate grid
          vec2 gridUv = abs(fract(uv * 5.0) - 0.5);
          float grid = (1.0 - smoothstep(0.0, 0.012, min(gridUv.x, gridUv.y))) * 0.055;

          vec3 baseCol = vec3(0.027, 0.043, 0.062);
          vec3 emerald = vec3(0.00, 1.00, 0.616);
          vec3 cyan = vec3(0.220, 0.741, 0.973);

          vec3 col = baseCol;
          col += mix(vec3(0.01, 0.03, 0.04), vec3(0.03, 0.08, 0.11), smoothstep(0.25, 0.82, h));
          col += cyan * minorLine * 0.14;
          col += emerald * majorLine * 0.28;
          col += emerald * sweep * (0.28 + majorLine * 0.85);
          col += cyan * grid;

          // Soft radial vignette to keep headline contrast effortless
          float vig = smoothstep(1.35, 0.28, length(uv * vec2(0.75, 1.0)));
          col *= mix(0.45, 1.0, vig);

          fragColor = vec4(col, 1.0);
        }`;

      function compile(type, src) {
        const s = ctx.createShader(type);
        ctx.shaderSource(s, src);
        ctx.compileShader(s);
        if (!ctx.getShaderParameter(s, ctx.COMPILE_STATUS)) {
          ctx.deleteShader(s);
          return null;
        }
        return s;
      }

      const vs = compile(ctx.VERTEX_SHADER, vsSource);
      const fs = compile(ctx.FRAGMENT_SHADER, fsSource);
      if (!vs || !fs) {
        startCanvas2D(canvas);
        return;
      }
      const prog = ctx.createProgram();
      ctx.attachShader(prog, vs);
      ctx.attachShader(prog, fs);
      ctx.linkProgram(prog);
      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
        startCanvas2D(canvas);
        return;
      }

      const uRes = ctx.getUniformLocation(prog, 'uRes');
      const uTime = ctx.getUniformLocation(prog, 'uTime');
      const uPointer = ctx.getUniformLocation(prog, 'uPointer');

      function resize() {
        const dpr = Math.min(global.devicePixelRatio || 1, 2);
        const w = Math.max(300, Math.floor(canvas.clientWidth * dpr));
        const h = Math.max(200, Math.floor(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.viewport(0, 0, canvas.width, canvas.height);
      }

      function draw(ms) {
        resize();
        pointerX += (targetX - pointerX) * 0.06;
        pointerY += (targetY - pointerY) * 0.06;

        ctx.useProgram(prog);
        ctx.uniform2f(uRes, canvas.width, canvas.height);
        ctx.uniform1f(uTime, reduceMotion ? 3.2 : (ms || 0) * 0.001);
        ctx.uniform2f(uPointer, pointerX, pointerY);
        ctx.drawArrays(ctx.TRIANGLES, 0, 3);

        if (!reduceMotion) {
          rafId = global.requestAnimationFrame(draw);
        } else {
          rafId = null;
        }
      }

      if ('ResizeObserver' in global) {
        new ResizeObserver(() => {
          if (reduceMotion) draw(0);
        }).observe(canvas);
      }

      motionQuery.addEventListener('change', (e) => {
        reduceMotion = e.matches;
        if (reduceMotion && rafId) {
          global.cancelAnimationFrame(rafId);
          draw(0);
        } else if (!reduceMotion && !rafId) {
          rafId = global.requestAnimationFrame(draw);
        }
      });

      if (reduceMotion) {
        draw(0);
      } else {
        rafId = global.requestAnimationFrame(draw);
      }
    }

    function startCanvas2D(cv) {
      const c2d = cv.getContext('2d');
      if (!c2d) return;
      function paint() {
        const w = cv.width = Math.max(320, cv.clientWidth);
        const h = cv.height = Math.max(200, cv.clientHeight);
        c2d.fillStyle = '#080b0f';
        c2d.fillRect(0, 0, w, h);
        c2d.strokeStyle = 'rgba(0, 255, 157, 0.16)';
        c2d.lineWidth = 1.2;
        for (let r = 80; r < Math.max(w, h) * 1.1; r += 46) {
          c2d.beginPath();
          c2d.ellipse(w * 0.72, h * 0.45, r * 1.35, r * 0.85, -0.22, 0, Math.PI * 2);
          c2d.stroke();
        }
      }
      paint();
      global.addEventListener('resize', paint, { passive: true });
    }
  }

  global.initTerrainEngine = initTerrainEngine;
})(window);
