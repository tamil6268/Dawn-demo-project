// The Earth in one shader: daylight, city lights, haze and stars. No 3D library, so the page stays light.
import type { Vec } from './orbit';
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform vec2 c; uniform float R, map, lod, ready; uniform vec3 rt, up, fw, sun; uniform sampler2D day, night;
const float PI = 3.14159265;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 earth(vec3 n, float edge){
  vec2 uv = vec2(atan(n.y, n.x) / (2. * PI) + .5, .5 - asin(clamp(n.z, -1., 1.)) / PI);
  vec3 d = pow(textureLod(day, uv, lod).rgb, vec3(1.9)) * 1.75, l = textureLod(night, uv, max(0., lod - 1.)).rgb;
  float s = dot(n, sun), t = smoothstep(-.12, .22, s), g = max(0., dot(l, vec3(.4, .4, .2)) - .13);
  vec3 dark = d * vec3(.035, .05, .09) + vec3(1., .72, .36) * pow(g, 1.15) * 2.6;
  vec3 lit = d * (.22 + 1.05 * max(s, 0.));
  float sea = smoothstep(.02, .14, d.b - d.r); vec3 hv = normalize(sun + fw);
  lit += sea * vec3(1., .93, .8) * pow(max(dot(n, hv), 0.), 46.) * .38 * (1. - map);
  vec3 k = mix(dark, lit, t); k += vec3(.95, .42, .16) * exp(-pow(s / .05, 2.)) * .009;
  return mix(k, vec3(.30, .58, 1.) * (.12 + .95 * t), edge);
}
void main(){
  vec2 p = (gl_FragCoord.xy - c) / R; vec3 bg = vec3(.022, .038, .062);
  vec2 q = floor(gl_FragCoord.xy / 2.); float s = h(q); bg += step(.9988, s) * vec3(.75, .85, 1.) * h(q + 7.) * .34;
  if (map > .5) { if (abs(p.x) > PI || abs(p.y) > PI / 2.) { o = vec4(bg, 1.); return; }
    o = vec4(pow(earth(vec3(cos(p.y) * cos(p.x), cos(p.y) * sin(p.x), sin(p.y)), 0.) * ready, vec3(1. / 1.9)), 1.); return; }
  float r2 = dot(p, p), r = sqrt(r2), aa = 1.5 / R; vec3 k = bg;
  vec3 rim = normalize(rt * p.x + up * p.y); float side = smoothstep(-.35, .55, dot(rim, sun));
  k += vec3(.22, .5, 1.) * exp(-(max(r, 1.) - 1.) * 19.) * (.05 + .62 * side);
  if (r < 1. + aa) { float z = sqrt(max(0., 1. - r2)); vec3 n = normalize(rt * p.x + up * p.y + fw * z);
    vec3 e = pow(earth(n, pow(1. - z, 3.2) * .8) * mix(.12, 1., ready), vec3(1. / 1.9)); k = mix(e, k, smoothstep(1. - aa, 1. + aa, r)); }
  o = vec4(k, 1.);
}`;
export type View = { cx: number; cy: number; R: number; map: boolean; rt: Vec; up: Vec; fw: Vec; sun: Vec };
export function globe(canvas: HTMLCanvasElement, onload: () => void) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
  const u = (n: string) => gl.getUniformLocation(pr, n), U = Object.fromEntries(['c', 'R', 'map', 'lod', 'ready', 'rt', 'up', 'fw', 'sun', 'day', 'night'].map(n => [n, u(n)])), tex = [gl.createTexture(), gl.createTexture()];
  let width = 1, got = 0, shown = 0, dead = false;
  tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); });
  gl.uniform1i(U.day, 0); gl.uniform1i(U.night, 1);
  const load = async (src: string, i: number) => {
    const img = await createImageBitmap(await (await fetch(src)).blob()); if (dead) return;
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!i) width = img.width; got |= 1 << i; img.close(); onload();
  };
  load('/earth/day-s.webp', 0).then(() => load('/earth/night-s.webp', 1)).catch(() => {});
  return {
    /** A sharper Earth for large screens, once the page has settled. */
    sharpen: () => load('/earth/day.webp', 0).catch(() => {}),
    draw(v: View, dpr: number) {
      if (got & 1) shown = Math.min(1, shown + 0.04);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.c, v.cx * dpr, canvas.height - v.cy * dpr); gl.uniform1f(U.R, v.R * dpr); gl.uniform1f(U.map, +v.map); gl.uniform1f(U.ready, shown); gl.uniform1f(U.lod, Math.max(0, Math.log2(width / (2 * Math.PI * v.R * dpr))));
      gl.uniform3fv(U.rt, v.rt); gl.uniform3fv(U.up, v.up); gl.uniform3fv(U.fw, v.fw); gl.uniform3fv(U.sun, v.sun); gl.drawArrays(gl.TRIANGLES, 0, 3);
      return shown < 1;
    },
    end() { dead = true; tex.forEach(t => gl.deleteTexture(t)); gl.deleteProgram(pr); },
  };
}
