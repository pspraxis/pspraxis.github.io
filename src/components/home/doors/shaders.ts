/**
 * Fragment shaders for the shader-drawn doors (see ShaderDoor.tsx).
 *
 * WAFER (Door 02 · CANVAS Lab): a 300 mm silicon wafer turning slowly under a sweeping studio
 * light. Full dies in a grid with silver scribe lanes, partial dies and a bare edge ring, a
 * notch, a bevelled rim. The fine metal lines on each die act as a grating, so the light
 * breaks into rainbow bands that move as the wafer turns and the pointer moves.
 *
 * NEBULA (Door 03 · Thought Nebula): a ring nebula seen at a tilt, ray-marched: glowing gas
 * in a broken ring around an empty centre with one white star in it (the zero, and time
 * as a circle, from the two articles). Teal inside, gold through the ring, rose at the rim.
 */

const COMMON = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;

export const WAFER = `${COMMON}
vec3 rainbow(float x){ return 0.5 + 0.5 * cos(6.2831 * (x + vec3(0.0, 0.33, 0.67))); }

// the studio around the wafer: a dark room, one long soft light bar sweeping slowly overhead
vec3 env(vec3 r, float sweep){
  vec3 c = vec3(0.012, 0.014, 0.018) + vec3(0.03, 0.032, 0.04) * smoothstep(-0.2, 1.0, r.y);
  vec2 d = r.xz / max(r.y, 0.05);
  float bar = exp(-pow((d.x * 0.92 + d.y * 0.38 - sweep) / 0.12, 2.0)) * smoothstep(1.8, 0.2, abs(d.y * 0.92 - d.x * 0.38));
  c += vec3(1.0, 0.98, 0.95) * bar * 2.2;
  float fill = exp(-pow((d.x + 1.3) / 0.5, 2.0)) * 0.12;
  c += vec3(0.75, 0.82, 1.0) * fill;
  return c;
}

void main(){
  float aspect = uRes.x / uRes.y;
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  bool wide = aspect > 1.15;
  vec2 sp = uv - (wide ? vec2(0.32, 0.1) : vec2(0.0, 0.2));
  vec3 ro = vec3(0.5 + uMouse.x * 0.3, 1.9 - uMouse.y * 0.1, -2.6);
  vec3 ta = vec3(0.0, 0.0, 0.12);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(sp.x * uu + sp.y * vv + (wide ? 1.75 : 1.2) * ww);

  float sweep = 0.6 * sin(uTime * 0.11) - 0.1;
  vec3 col = vec3(0.0);
  // background: dark, a faint warm floor glow under the wafer
  col = vec3(0.008, 0.009, 0.012) + vec3(0.05, 0.045, 0.04) * exp(-pow(length(sp - vec2(0.0, -0.32)) / 0.65, 2.0));
  // dust in the air, catching the light
  vec2 g = gl_FragCoord.xy / uRes.y * 90.0;
  vec2 gid = floor(g);
  float hs = h21(gid);
  if (hs > 0.985) {
    float tw = 0.5 + 0.5 * sin(uTime * (0.6 + hs * 2.0) + hs * 40.0);
    col += vec3(0.75, 0.78, 0.85) * smoothstep(0.35, 0.0, length(fract(g) - 0.5)) * 0.35 * tw;
  }

  float tp = -ro.y / rd.y;
  if (rd.y < 0.0 && tp > 0.0) {
    vec3 p = ro + rd * tp;
    vec2 q = rot(uTime * 0.035) * p.xz;
    float r = length(q);
    float notch = length(q - vec2(0.0, -1.0));
    // soft contact shadow just around the wafer
    col *= 1.0 - 0.6 * smoothstep(1.25, 1.0, r);
    if (r < 1.0 && notch > 0.028) {
      vec3 n = vec3(0.0, 1.0, 0.0);
      float cell = 0.082;
      vec2 gg = q / cell + vec2(0.5, 0.5);
      vec2 id = floor(gg);
      vec2 f = fract(gg);
      vec2 far = max(abs(id * cell - 0.5 * cell), abs((id + 1.0) * cell - 0.5 * cell));
      bool full = length(far) < 0.955;
      float edgeD = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
      float scribe = smoothstep(0.045, 0.03, edgeD);
      // blocks inside a die: memories, logic, analog, each with its own line direction
      vec2 bf = f * vec2(3.0, 4.0);
      vec2 bid = floor(bf);
      float hb = h21(bid + id * 7.13);
      float horiz = step(0.5, hb);
      float pitch = mix(70.0, 140.0, fract(hb * 7.0));
      float lines = 0.5 + 0.5 * sin((horiz > 0.5 ? f.y : f.x) * pitch * 6.2831);
      float blockGap = smoothstep(0.06, 0.1, min(min(fract(bf.x), 1.0 - fract(bf.x)), min(fract(bf.y), 1.0 - fract(bf.y))));
      // tiny tilt per block makes the light break up a little, like real dies
      n = normalize(n + vec3(hb - 0.5, 0.0, fract(hb * 13.0) - 0.5) * 0.02);
      // bevelled rim
      float bev = smoothstep(0.982, 1.0, r);
      n = normalize(n + vec3(rot(-uTime * 0.035) * (q / r), 0.0).xzy * bev * 1.4);
      vec3 rr = reflect(rd, n);
      float fres = 0.32 + 0.68 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
      vec3 spec = env(rr, sweep);
      // silicon: a dark mirror, a little grey-blue
      vec3 base = vec3(0.03, 0.033, 0.04);
      float onDie = full ? (1.0 - scribe) : 0.0;
      // bare silicon at the edge ring and in partial dies is smoother and brighter
      vec3 c = base + spec * mix(0.45, 0.16, onDie) * fres;
      // grating: rainbow from the die lines, strongest just off the light bar
      vec2 dd = rr.xz / max(rr.y, 0.05);
      float off = (dd.x * 0.92 + dd.y * 0.38 - sweep);
      // first-order diffraction: a band of colour a little to one side of the light's reflection
      float halo = exp(-pow((off - 0.28) / 0.16, 2.0)) + 0.5 * exp(-pow((off + 0.34) / 0.12, 2.0));
      float phase = off * 1.6 + (horiz > 0.5 ? q.y : q.x) * 0.25 + hb * 0.15;
      vec3 iri = mix(vec3(0.5), rainbow(phase * 1.6), 0.8) * halo * (0.25 + 0.75 * lines) * blockGap;
      c += iri * onDie * 0.62;
      // die texture under the coating: blocks a shade apart, faint bronze and steel tints
      vec3 tint = mix(vec3(0.05, 0.04, 0.03), vec3(0.03, 0.04, 0.06), fract(hb * 3.7));
      c += tint * (0.4 + hb) * onDie * blockGap;
      // scribe lanes: dull silver
      c = mix(c, vec3(0.07, 0.072, 0.08) + spec * 0.28, scribe * (full ? 1.0 : 0.0));
      // rim highlight
      c += vec3(0.9, 0.92, 1.0) * bev * 0.25 * (0.5 + 0.5 * dot(normalize(q), vec2(0.6, 0.8)));
      // anti-alias the outer edge
      float aa = smoothstep(1.0, 0.996, r) * smoothstep(0.028, 0.034, notch);
      col = mix(col, c, aa);
    }
  }
  // vignette, gentle grain, filmic curve
  col *= 1.0 - 0.45 * pow(length(uv * vec2(0.8, 1.0)), 2.0);
  col += (h21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.012;
  col = aces(col * 1.15);
  gl_FragColor = vec4(pow(col, vec3(0.4545)), 1.0);
}
`;

export const NEBULA = `${COMMON}
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }

vec3 stars(vec2 uv){
  vec3 c = vec3(0.0);
  for (int k = 0; k < 2; k++){
    float sc = k == 0 ? 60.0 : 140.0;
    vec2 g = uv * sc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float h = h21(id + float(k) * 17.0);
    if (h > 0.93){
      vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5;
      float d = length(f - o * 0.6);
      float b = pow(h21(id + 11.0), 6.0) * (k == 0 ? 2.0 : 0.7) + 0.06;
      vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), h21(id + 5.0));
      c += tint * b * smoothstep(0.08, 0.0, d) ;
    }
  }
  return c;
}

void main(){
  float aspect = uRes.x / uRes.y;
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  bool wide = aspect > 1.15;
  vec2 sp = uv - (wide ? vec2(0.3, 0.1) : vec2(0.0, 0.2));
  float yaw = uMouse.x * 0.18 + sin(uTime * 0.05) * 0.1;
  vec3 ro = vec3(0.0, 0.0, -4.4);
  ro.xz = rot(yaw) * ro.xz;
  ro.y += -uMouse.y * 0.3;
  vec3 ww = normalize(-ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(sp.x * uu + sp.y * vv + (wide ? 1.7 : 1.25) * ww);

  vec3 col = stars(gl_FragCoord.xy / uRes.y) ;
  // a faint galactic dust band behind
  col += vec3(0.05, 0.04, 0.05) * fbm(vec3(uv * 2.0, 1.0)) * smoothstep(0.6, 0.0, abs(uv.y + uv.x * 0.3 - 0.1));

  // march through the ring's bounding sphere
  float b = dot(ro, rd); float cc = dot(ro, ro) - 2.7 * 2.7; float disc = b * b - cc;
  vec3 acc = vec3(0.0); float T = 1.0;
  if (disc > 0.0){
    float t0 = max(0.0, -b - sqrt(disc)); float t1 = -b + sqrt(disc);
    const int STEPS = 38;
    float dt = (t1 - t0) / float(STEPS);
    float t = t0 + dt * (0.25 + 0.5 * h21(gl_FragCoord.xy));
    mat2 tilt = rot(1.02);
    for (int i = 0; i < STEPS; i++){
      vec3 p = ro + rd * t;
      vec3 q = p; q.yz = tilt * q.yz; q.xy = rot(0.35) * q.xy;
      float rr = length(q.xy);
      float ang = atan(q.y, q.x);
      vec3 flow = vec3(rot(uTime * 0.02) * q.xy, q.z);
      float n = fbm(flow * 1.9 + vec3(0.0, 0.0, uTime * 0.03));
      float n2 = fbm(flow * 4.6 + 3.0);
      float shell = exp(-pow((rr - 1.05 - (n - 0.5) * 0.3) / 0.2, 2.0)) * exp(-pow(q.z / 0.38, 2.0));
      float halo = exp(-pow((rr - 1.6) / 0.35, 2.0)) * exp(-pow(q.z / 0.9, 2.0)) * 0.1;
      float inner = exp(-pow(rr / 0.75, 2.0)) * exp(-pow(q.z / 0.6, 2.0)) * 0.18;
      // filaments: thin bright strands where the fine noise folds
      float fil = pow(1.0 - abs(n2 * 2.0 - 1.0), 6.0);
      float d = (shell * smoothstep(0.35, 0.7, n) * (0.35 + 1.6 * fil) + halo * smoothstep(0.45, 0.8, n2) + inner * n * 0.6) * (0.85 + 0.15 * sin(ang * 3.0 + n * 6.0));
      if (d > 0.002){
        float x = clamp((rr - 0.6) / 1.0, 0.0, 1.0);
        vec3 teal = vec3(0.2, 0.85, 0.8);
        vec3 gold = vec3(1.0, 0.6, 0.22);
        vec3 rose = vec3(0.95, 0.28, 0.32);
        vec3 e = x < 0.4 ? mix(teal, gold, x / 0.4) : mix(gold, rose, (x - 0.4) / 0.6);
        // light from the central star falls off with distance
        float lit = 1.4 / (0.6 + rr * rr);
        acc += T * e * d * lit * dt * 1.7;
        T *= exp(-d * dt * 3.2);
        if (T < 0.03) break;
      }
      t += dt;
    }
  }
  col = col * T + acc;
  // the white star in the empty centre, with soft spikes
  vec3 sc = ro + rd * dot(-ro, rd);
  float dc = length(sc) ;
  vec2 cuv = vec2(dot(sc, uu), dot(sc, vv));
  float core = exp(-dc * dc * 900.0) * 3.0 + exp(-dc * 22.0) * 0.25;
  float spikes = (exp(-abs(cuv.x) * 220.0) * exp(-abs(cuv.y) * 9.0) + exp(-abs(cuv.y) * 220.0) * exp(-abs(cuv.x) * 9.0)) * 0.35;
  col += vec3(0.92, 0.96, 1.0) * (core + spikes);
  col *= 1.0 - 0.4 * pow(length(uv * vec2(0.8, 1.0)), 2.0);
  col += (h21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.01;
  col = aces(col * 1.2);
  gl_FragColor = vec4(pow(col, vec3(0.4545)), 1.0);
}
`;
