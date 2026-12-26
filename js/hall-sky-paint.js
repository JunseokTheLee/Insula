// Hall.skyPaint — the colours of the changing sky (2026-12-27): what evening, a night full of
// stars, a shower in the sun and a rainbow look like, for every shader that paints a piece of
// sky or sea: the garden's and the village's (js/hall-garden-land.js), its clouds
// (js/hall-clouds.js) and the view from the windows (js/hall-window.js). WHEN there is what:
// js/hall-sky-plan.js. Needs hall-core.js; to be loaded before those three.
//
// Hall.skyPaint.uniforms(THREE, { bow, sun, moon }) -> { mood, orb }     for a ShaderMaterial. Where they stand along the horizon, in degrees
// Hall.skyPaint.put(uniforms, state)       state: Hall.sky.at(...), or null for the clear sky. Uniforms only, cheap enough for every frame
// Hall.skyPaint.GLSL                       into a fragment shader before main():
//   bool moody()                           false: a clear sky, and NOTHING below may be called. So its picture stays as it was, bit for bit
//   vec3 paintSky(vec3 col, vec2 at, float cloud, float light, float n, float px, float time)
//        col: as by day · at: degrees along the horizon and above it · cloud: how much of a cloud is there, light: how lit that is
//        n: brushwork, about -.5 … .5 · px: how many degrees a pixel is, fwidth(at.y). With sun, moon and stars
//   vec3 paintSea(vec3 col, vec2 at, float row, float n, float time)       at.y: degrees below the horizon · row: which row of the swell
//   vec3 paintCloud(vec3 col, float light) · vec3 paintAir(vec3 haze)      a cloud that floats by itself; the haze on the horizon
//   vec3 dayLight()                        what falls on land and ships, to be multiplied with: the state's own tint
//   vec4 rainbow(vec2 at, float n)         colour, and how much of it
//   #define SUN_UP before it: how high the evening sun stands, degrees (3.4)
// Hall.skyPaint.beyond(THREE) -> material  for a small modelled piece of garden seen from indoors through a door or the gate:
//        colours per vertex, as MeshBasicMaterial has them. What is blue in it is sky, or below LINE metres sea. material.sky(state)
//
// All colours are the screen's own (sRGB) numbers, as the painting of the sea has them. The night is a clear
// indigo that grows lighter toward the sea, never black; the brushwork of the painting stays visible in all of them.
"use strict";
(function (H) {
  const MOON = 13.6, LINE = 1.24;      // how high the moon stands at night, degrees; where the sea ends in the little gardens
  const GLSL = /* glsl */`
    #ifndef SUN_UP
    #define SUN_UP 3.4
    #endif
    uniform vec4 mood, orb;      // mood: dusk, night, stars, rain · orb: where along the horizon rainbow, sun and moon stand; how much of a rainbow there is
    float eve() { return min(1., mood.x * 1.5); }      // early in the morning, too, all of the blue is gone: a half of each would be grey
    bool moody() { return mood.x + mood.y + mood.w + orb.w > 0.; }
    vec3 dayLight() { return mix(mix(mix(vec3(1.), vec3(.92, .95, .99), mood.w), vec3(1., .87, .80), mood.x), vec3(.64, .70, .94), mood.y); }
    vec3 paintAir(vec3 haze) { return mix(mix(haze, vec3(1., .87, .74), eve()), vec3(.73, .74, .96), mood.y); }
    vec3 paintCloud(vec3 col, float light) {
      col = mix(col, mix(vec3(.79, .83, .93), vec3(.98, .98, .99), light), .7 * mood.w);
      col = mix(col, mix(vec3(.84, .64, .82), mix(vec3(1., .77, .74), vec3(1., .91, .80), smoothstep(.45, .95, light)), smoothstep(.05, .55, light)), eve());
      return mix(col, mix(vec3(.46, .49, .83), vec3(.77, .79, .98), light), mood.y);
    }
    vec2 skyDice(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    vec3 skyStars(vec2 at, float px, float time) {
      vec3 sum = vec3(0.);
      for (int i = 0; i < 3; i++) {
        // Cells of one size anywhere in the sky: fewer of them round a higher row.
        float big = i == 2 ? 1. : 0., S = i == 0 ? 2.3 : i == 1 ? 3.7 : 8.3, line = floor(at.y / S), wide = cos(radians(min((line + .5) * S, 84.)));
        vec2 g = vec2(at.x * wide, at.y) / S, id = floor(g) + float(i) * 71., a = skyDice(id), b = skyDice(id + 19.7), d = (g - floor(g) - .5 - (a - .5) * .7) * S;
        float r = max(mix(.085, .17, b.x) * (1. + .9 * big), px * (.75 + .5 * big)), l = length(d);
        float k = smoothstep(r, r * .3, l) + big * .8 * (smoothstep(r * 3.6, 0., abs(d.x)) * smoothstep(r * .5, 0., abs(d.y)) + smoothstep(r * 3.6, 0., abs(d.y)) * smoothstep(r * .5, 0., abs(d.x))) + .10 * exp(-l * l / (r * r * 7.));
        sum += k * step(.42 - .1 * big, b.y) * mix(.6, 1., b.x) * (.72 + .28 * sin(time * (.6 + a.x * 1.3) + a.y * 40.)) * mix(mix(vec3(1., .95, .78), vec3(.86, .93, 1.), step(.45, a.x)), vec3(1., .86, .92), step(.82, a.x));
      }
      return sum;
    }
    float egg(vec2 p, vec2 at, vec2 r, float turn) { float c = cos(turn), s = sin(turn); p -= at; return 1. - smoothstep(.86, 1.1, length(vec2(c * p.x + s * p.y, c * p.y - s * p.x) / r)); }
    vec3 paintSky(vec3 col, vec2 at, float cloud, float light, float n, float px, float time) {
      float up = at.y;
      if (mood.w > 0.) col = mix(mix(col, mix(col, vec3(.80, .90, .96), .45), mood.w), paintCloud(col, light), cloud * mood.w);
      if (mood.x > 0.) {
        vec3 c = mix(mix(vec3(1., .84, .66), vec3(1., .71, .63), smoothstep(0., 8., up)), vec3(.97, .67, .75), smoothstep(6., 17., up)); c = mix(mix(c, vec3(.80, .65, .88), smoothstep(14., 28., up)), vec3(.60, .61, .90), smoothstep(26., 56., up));
        // The sun sinks into the sea as the evening goes.
        vec2 s = vec2(at.x - orb.y, up - mix(-2.2, SUN_UP, mood.x)); float l = length(s * vec2(.55, 1.));
        c = mix(c * (1. + n * .16), vec3(1., .86, .56), .62 * exp(-l * l / 46.));
        c = mix(c, mix(vec3(.88, .64, .80), vec3(1., .90, .79), light), cloud * .9);
        float d = length(s); c = mix(c, vec3(1., .74, .46), .55 * exp(-max(d - 1.7, 0.) * .8)); c = mix(c, mix(vec3(1., .96, .76), vec3(1., .86, .50), smoothstep(.3, 1.8, d)), smoothstep(1.8 + px, 1.8 - px, d));
        col = mix(col, c, eve());
      }
      if (mood.y > 0.) {
        vec3 c = mix(mix(vec3(.67, .67, .95), vec3(.49, .52, .88), smoothstep(0., 10., up)), vec3(.35, .39, .77), smoothstep(8., 26., up)); c = mix(c, vec3(.27, .30, .67), smoothstep(24., 56., up)) * (1. + n * .22);
        float way = (up - 27. - 17. * sin(radians(at.x)) + n * 9.) / 8.; c += vec3(.12, .10, .15) * exp(-way * way) * (.8 + n);      // the milky way, a breath of it, once round the sky
        vec2 m = vec2(at.x - orb.z, up - ${MOON.toFixed(1)} + 5. * (1. - mood.y)); float d = length(m), r = 2.55;
        c += vec3(.24, .22, .14) * exp(-d * d / 34.);
        c += skyStars(at, px, time) * mood.z * smoothstep(1.5, 8., up) * smoothstep(180., 178., abs(at.x)) * (1. - .85 * cloud) * smoothstep(r + .5, r + 1.6, d);
        c = mix(c, mix(vec3(.46, .49, .83), vec3(.72, .74, .97), light), cloud * .72);
        // A large, friendly moon, and in it the hare that pounds rice there.
        vec2 q = m / r; float hare = max(max(max(egg(q, vec2(-.14, -.20), vec2(.30, .36), .25), egg(q, vec2(.10, .20), vec2(.21, .18), 0.)), max(egg(q, vec2(-.03, .52), vec2(.075, .24), .22), egg(q, vec2(.16, .54), vec2(.075, .24), -.12))), max(egg(q, vec2(.50, -.34), vec2(.17, .22), 0.), egg(q, vec2(.36, .02), vec2(.05, .34), .5)));
        vec3 disc = mix(mix(vec3(1., .97, .84), vec3(1., .91, .72), smoothstep(.2, 1., length(q + vec2(.3, -.35)) * .7)), vec3(.93, .82, .69), .62 * hare) * (1. + n * .05);
        c = mix(c, disc, smoothstep(r + px, r - px, d) * smoothstep(0., .5, mood.y));
        col = mix(col, c, mood.y);
      }
      return col;
    }
    // Light on the water below something bright: broken into dabs, wider the nearer it comes.
    float glitter(float off, float down, float row, float n, float time) { float w = 1.5 + down * .75; return exp(-off * off / (w * w)) * smoothstep(-.12, .22, n + .30 * sin(row * 5.3 + off * .7 - time * 1.3) + .16 * sin(row * 11. + off * 1.9 + time * 1.9)); }
    vec3 paintSea(vec3 col, vec2 at, float row, float n, float time) {
      float l = dot(col, vec3(.3, .59, .11)), far = exp(-at.y * .22), dab = smoothstep(.26, .42, n + .16 * sin(row * 7. + at.x * .5 + time * .9));
      if (mood.w > 0.) col = mix(col, mix(col, vec3(.62, .80, .88), .28), mood.w);
      if (mood.x > 0.) { vec3 c = mix(mix(vec3(.62, .46, .72), vec3(1., .82, .76), smoothstep(.28, .84, l)), vec3(1., .72, .64), .55 * far); c = mix(c, vec3(1., .92, .68), max(.5 * dab, .96 * glitter(at.x - orb.y, at.y, row, n, time) * smoothstep(.1, .6, mood.x))); col = mix(col, c, eve()); }
      if (mood.y > 0.) { vec3 c = mix(mix(vec3(.21, .26, .62), vec3(.58, .69, .97), smoothstep(.28, .92, l)), vec3(.52, .57, .92), .45 * far); c = mix(c, vec3(1., .95, .80), max(.14 * dab, .82 * glitter(at.x - orb.z, at.y, row, n, time) * smoothstep(.3, .9, mood.y))); col = mix(col, c, mood.y); }
      return col;
    }
    vec4 rainbow(vec2 at, float n) {
      float k = (length(at - vec2(orb.x, -5.)) - 20.6) / 4.8 + n * .05, e = clamp(k, 0., 1.) * 5.;
      vec3 c = mix(vec3(.80, .68, 1.), vec3(.55, .78, 1.), smoothstep(.2, 1., e)); c = mix(c, vec3(.62, .93, .70), smoothstep(1., 2., e)); c = mix(c, vec3(1., .96, .60), smoothstep(2., 2.9, e)); c = mix(c, vec3(1., .78, .50), smoothstep(2.9, 3.8, e)); c = mix(c, vec3(1., .58, .60), smoothstep(3.8, 4.7, e));
      return vec4(c, orb.w * .66 * smoothstep(0., .2, k) * smoothstep(1., .8, k) * smoothstep(-.4, 3., at.y) * (.92 + n * .5));
    }`;

  function put(u, s) {
    if (!s) { u.mood.value.set(0, 0, 0, 0); u.orb.value.w = 0; return; }
    u.mood.value.set(s.dusk, s.night, s.stars, s.rain); u.orb.value.w = s.bow;
  }
  function uniforms(THREE, { bow = 0, sun = 0, moon = 0 } = {}) { return { mood: { value: new THREE.Vector4(0, 0, 0, 0) }, orb: { value: new THREE.Vector4(bow, sun, moon, 0) } }; }

  function beyond(THREE) {
    const u = uniforms(THREE), m = new THREE.ShaderMaterial({
      uniforms: u, vertexColors: true,
      vertexShader: 'varying vec3 c, at; void main() { c = color; at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 c, at; ${GLSL}
        void main() {
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          // From here on in the screen's own numbers.
          if (moody()) {
            vec3 col = gl_FragColor.rgb; float up = (at.y - ${LINE.toFixed(2)}) * 13., open = smoothstep(.06, .16, col.b - col.r) * step(.5, col.b), white = step(1.5, at.y) * smoothstep(.93, .98, min(col.r, col.g)), along = (at.x + at.z) * 13.;
            vec3 sky = paintSky(col, vec2(along + 200., max(up, 0.)), white, .8, 0., .3, 0.), sea = mix(mix(mix(col, vec3(.62, .80, .88), .28 * mood.w), vec3(1., .76, .70), eve()), vec3(.48, .55, .92), mood.y);
            gl_FragColor.rgb = mix(col * dayLight(), up > 0. ? sky : sea, up > 0. ? max(open, white) : open * step(.3, at.y));
          }
        }`,
    });
    m.sky = s => put(u, s);
    return m;
  }
  H.skyPaint = { GLSL, uniforms, put, beyond, LINE };
})(window.Hall = window.Hall || {});
