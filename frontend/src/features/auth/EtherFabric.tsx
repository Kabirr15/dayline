// Shader adapted from the Ether Fabric export supplied from React Bits.
import { useEffect, useRef } from "react";

const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uClock;
uniform float uIntro;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uScale;
uniform float uWarp;
uniform int uDetail;
uniform float uBands;
uniform float uAngle;
uniform float uSheen;
uniform float uSoft;
uniform float uGrain;
uniform vec3 uMouse;
uniform vec2 uDrag;

float hash(uvec3 v) {
  uint h = v.x * 1664525u + v.y * 1013904223u + v.z * 2654435761u;
  h ^= h >> 16;
  h *= 0x7feb352du;
  h ^= h >> 15;
  h *= 0x846ca68bu;
  h ^= h >> 16;
  return float(h) / 4294967295.0;
}

vec2 sineWarp(vec2 p, float t, float amount) {
  float a = 1.35 * amount;
  for (int i = 0; i < 8; i++) {
    if (i >= uDetail) break;
    float phase = float(i) * 1.618;
    p.x += a * sin(p.y * 1.25 + t * 0.16 + phase * 2.39);
    p.y += a * cos(p.x * 1.85 + t * 0.12 + phase * 1.73);
    a *= 0.52;
  }
  return p;
}

float band(float lo, float hi, float x) {
  float c = (lo + hi) * 0.5;
  float w = (hi - lo) * 0.5 * uSoft;
  return smoothstep(c - w, c + w + 1e-4, x);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  vec2 st = uv - 0.5;
  st.x *= uRes.x / uRes.y;

  vec2 toMouse = st - uMouse.xy;
  float pull = exp(-dot(toMouse, toMouse) / 0.07) * uMouse.z;
  st -= uDrag * pull;

  float ca = cos(uAngle);
  float sa = sin(uAngle);
  st = mat2(ca, sa, -sa, ca) * st;
  st *= 2.2 / max(uScale, 0.05);

  float reveal = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  vec2 wp = sineWarp(st, uTime, uWarp * mix(0.35, 1.0, reveal));

  float m1 = sin((wp.x * 1.55 + wp.y * 0.95) * uBands) * 0.5 + 0.5;
  float m2 = sin((wp.x * 0.85 - wp.y * 1.35) * uBands + uTime * 0.08) * 0.5 + 0.5;
  float pattern = mix(m1, m2, 0.12);

  vec3 color = uC0;
  color = mix(color, uC1, band(0.08, 0.52, pattern));
  color = mix(color, uC2, band(0.6, 0.86, pattern));
  color = mix(color, uC3, band(0.84, 0.97, pattern));

  float sheenWave = sin(wp.x * 0.22 + wp.y * 0.12 - uTime * 0.4) * 0.5 + 0.5;
  float sheen = pow(sheenWave, 8.0) * uSheen;
  float low = 1.0 - smoothstep(0.5, 0.66, pattern);
  color += uC2 * 0.22 * sheen * low;
  color += uC3 * 0.38 * sheen * (1.0 - low);

  color = mix(uC0, color, reveal);

  uvec2 cell = uvec2(floor(frag / (1.6 * uDpr)));
  uint seed = uint(mod(floor(uClock * 24.0), 4096.0));
  float raw = (hash(uvec3(cell, seed)) + hash(uvec3(cell + uvec2(7919u, 104729u), seed + 4099u))) * 0.5;
  float g = smoothstep(0.2, 0.8, raw) - 0.5;
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color += g * luma * (1.0 - luma) * 4.0 * 0.18 * uGrain;

  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

function makeProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return null;

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

export function EtherFabric() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const panel = canvas?.parentElement;
    if (!canvas || !panel) return;
    const animationAllowed = matchMedia(
      "(min-width: 601px) and (prefers-reduced-motion: no-preference)",
    );
    let stopAnimation: (() => void) | undefined;

    function startAnimation(canvas: HTMLCanvasElement, panel: HTMLElement) {
      const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
      });
      if (!gl) return;
      const program = makeProgram(gl);
      if (!program) return;

      gl.useProgram(program);
      const location = (name: string) => gl.getUniformLocation(program, name);
      const uniforms = {
        resolution: location("uRes"),
        time: location("uTime"),
        mouse: location("uMouse"),
        drag: location("uDrag"),
      };

      // A narrow forest palette keeps the foreground readable across the waves.
      gl.uniform3f(location("uC0"), 0.035, 0.1, 0.082);
      gl.uniform3f(location("uC1"), 0.08, 0.24, 0.19);
      gl.uniform3f(location("uC2"), 0.18, 0.42, 0.31);
      gl.uniform3f(location("uC3"), 0.49, 0.62, 0.38);
      gl.uniform1f(location("uDpr"), 1);
      gl.uniform1f(location("uClock"), 0);
      gl.uniform1f(location("uIntro"), 1);
      gl.uniform1f(location("uScale"), 1.15);
      gl.uniform1f(location("uWarp"), 1.05);
      gl.uniform1i(location("uDetail"), 5);
      gl.uniform1f(location("uBands"), 1.05);
      gl.uniform1f(location("uAngle"), Math.PI / 6);
      gl.uniform1f(location("uSheen"), 0.75);
      gl.uniform1f(location("uSoft"), 0.9);
      gl.uniform1f(location("uGrain"), 0.18);

      let frame = 0;
      let time = 0;
      let lastFrame = 0;
      let pointer: { x: number; y: number } | undefined;
      let mouseX = 0;
      let mouseY = 0;
      let dragX = 0;
      let dragY = 0;

      const resize = () => {
        canvas.width = Math.max(1, canvas.clientWidth);
        canvas.height = Math.max(1, canvas.clientHeight);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      };
      const draw = (now: number) => {
        const elapsed = lastFrame
          ? Math.min((now - lastFrame) / 1000, 0.05)
          : 0;
        lastFrame = now;
        time += elapsed * 0.46;
        dragX *= Math.exp(-elapsed * 2.5);
        dragY *= Math.exp(-elapsed * 2.5);
        gl.uniform1f(uniforms.time, time);
        gl.uniform3f(uniforms.mouse, mouseX, mouseY, 0.62);
        gl.uniform2f(uniforms.drag, dragX, dragY);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        frame = requestAnimationFrame(draw);
      };
      const move = (event: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.height) return;
        mouseX = (event.clientX - rect.left - rect.width / 2) / rect.height;
        mouseY = (rect.top + rect.height / 2 - event.clientY) / rect.height;
        if (pointer) {
          dragX = Math.max(-0.45, Math.min(0.45, dragX + mouseX - pointer.x));
          dragY = Math.max(-0.45, Math.min(0.45, dragY + mouseY - pointer.y));
        }
        pointer = { x: mouseX, y: mouseY };
      };
      const leave = () => {
        pointer = undefined;
      };

      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      panel.addEventListener("pointermove", move, { passive: true });
      panel.addEventListener("pointerleave", leave);
      canvas.addEventListener("webglcontextlost", stop);
      resize();
      draw(performance.now());
      canvas.dataset.ready = "true";

      function stop() {
        delete canvas.dataset.ready;
        cancelAnimationFrame(frame);
        observer.disconnect();
        panel.removeEventListener("pointermove", move);
        panel.removeEventListener("pointerleave", leave);
        canvas.removeEventListener("webglcontextlost", stop);
        gl?.deleteProgram(program);
      }
      return stop;
    }

    const sync = () => {
      stopAnimation?.();
      stopAnimation =
        animationAllowed.matches && !document.hidden
          ? startAnimation(canvas, panel)
          : undefined;
    };
    animationAllowed.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      animationAllowed.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      stopAnimation?.();
    };
  }, []);

  return <canvas ref={canvasRef} className="ether-fabric" aria-hidden="true" />;
}
