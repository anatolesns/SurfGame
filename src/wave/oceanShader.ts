import { chopGlsl } from '@src/wave/chop';
import { skyGlsl } from '@src/world/skyGlsl';
import { TRAIL } from '@src/fx/trail';
import { waveGlsl } from '@src/wave/waveGlsl';

export const oceanVertex = /* glsl */ `
  ${waveGlsl}
  uniform vec2 uFlow;
  uniform float uTime;
  uniform sampler2D uFoam;

  varying vec3 vWorld, vNormal, vAlongCrest, vUpFace;
  varying vec4 vWave;
  varying vec2 vWater;

  ${chopGlsl}
  vec3 surfacePoint(float u, float skin, float beyond, vec4 crest, vec4 section, out float rough) {
    vec3 p = vec3(u, section.y * crest.y, section.x * crest.y + crest.z + beyond);
    vec2 water = vec2(u, section.w * crest.y + beyond) + uFlow;
    float open = max(1.0 - smoothstep(0.0, 2.6, skin), smoothstep(16.0, 19.0, skin));
    p.y += chop(water) * open * calm(p.z);

    // The edge of the thrown sheet falls in uneven fingers.
    float frayed = smoothstep(3.1, 4.4, crest.x) * (1.0 - smoothstep(5.4, 6.3, crest.x))
      * (1.0 - smoothstep(0.0, 1.2, abs(skin - 12.0)));
    if (frayed > 0.001) {
      vec2 fall = profileAt(crest.x, 12.0).xy - profileAt(crest.x, 11.0).xy;
      float fingers = textureLod(uFoam, vec2(water.x / 7.3, water.x * 0.017), 2.0).b * 0.6
        + textureLod(uFoam, vec2(water.x / 2.1, water.x * 0.011 + 0.4), 1.0).b * 0.4;
      p.zy += normalize(fall) * (fingers - 0.35) * frayed * 0.26 * crest.y;
    }

    // Broken water boils: push the skin out along its rough normal.
    rough = smoothstep(6.0, 7.3, crest.x) * (1.0 - 0.8 * smoothstep(9.6, 11.6, crest.x))
      * smoothstep(11.8, 13.0, skin) * (1.0 - smoothstep(15.6, 18.2, skin));
    if (rough > 0.001) {
      float big = textureLod(uFoam, water / vec2(13.0, 11.0) + vec2(uTime * 0.05, -uTime * 0.11), 3.0).b;
      float small = textureLod(uFoam, water / vec2(4.3, 3.9) - vec2(uTime * 0.03, uTime * 0.24), 2.0).b;
      float lump = (big - 0.42) * 1.5 + (small - 0.45) * 0.8;
      // Never deeper than the sheet is thick, or the froth would show through the roof.
      float push = max(lump * rough * 0.32, -0.7 * section.z) * crest.y;
      p += normalize(vec3(0.0, 0.9, -0.5)) * push;
    }
    return p;
  }

  void main() {
    float u = position.x, skin = position.y, beyond = position.z;
    vec4 crest = crestAt(u);
    vec4 section = profileAt(crest.x, skin);
    float rough, unused;
    vec3 p = surfacePoint(u, skin, beyond, crest, section, rough);

    float du = max(0.12, abs(u) * 0.004), ds = beyond == 0.0 ? 0.11 : 0.0;
    float db = beyond == 0.0 ? 0.0 : max(0.4, abs(beyond) * 0.02);
    vec4 crestB = crestAt(u + du);
    vec3 pu = surfacePoint(u + du, skin, beyond, crestB, profileAt(crestB.x, skin), unused) - p;
    float side = skin > 18.8 && beyond == 0.0 ? -1.0 : 1.0;
    vec3 ps = (surfacePoint(u, skin + ds * side, beyond + db, crest, profileAt(crest.x, skin + ds * side), unused) - p) * side;

    vAlongCrest = normalize(pu);
    vUpFace = normalize(ps + vec3(0.0, 0.0, 1e-5));
    vNormal = normalize(cross(vUpFace, vAlongCrest));
    vWorld = p;
    vWave = vec4(crest.x, skin, section.z * crest.y, rough);
    vWater = vec2(u, section.w * crest.y + beyond) + uFlow;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

export const oceanFragment = /* glsl */ `
  uniform vec3 uSunDirection, uSunColor;
  ${skyGlsl}
  uniform highp sampler2D uCrest;
  uniform sampler2D uRipples, uFoam, uTrail;
  uniform vec4 uBoard;
  uniform vec3 uBoardForward;
  uniform vec3 uAmbientSky, uAmbientGround, uWaterDeep, uWaterMid, uWaterThin, uFoamColor;
  uniform float uTime, uHazeDensity, uBioluminescence;

  varying vec3 vWorld, vNormal, vAlongCrest, vUpFace;
  varying vec4 vWave;
  varying vec2 vWater;

  // How much sunlight clears the crest before reaching a point in front of the wave.
  float sunOverCrest(vec3 p, float outer) {
    if (uSunDirection.z < 0.02) return 1.0;
    vec3 q = p + uSunDirection * max(-p.z, 0.0) / uSunDirection.z;
    float x = clamp((q.x + 128.0) / 320.0, 0.0, 1.0) * 1022.0;
    int i = int(x);
    float top = mix(texelFetch(uCrest, ivec2(i, 0), 0).w, texelFetch(uCrest, ivec2(i + 1, 0), 0).w, fract(x));
    return mix(smoothstep(-0.4, 0.9, q.y - top), 1.0, outer * smoothstep(-1.0, 0.0, p.z));
  }

  float foamCover(float amount, float web) {
    return smoothstep(1.0 - amount - 0.14, 1.0 - amount + 0.22, web) * smoothstep(0.0, 0.06, amount);
  }

  void main() {
    // Antialiasing extrapolates at the edge of triangles seen from the side.
    float phase = vWave.x, skin = vWave.y, thickness = max(vWave.z, 0.0);
    vec3 toEye = cameraPosition - vWorld;
    float distance = length(toEye);
    vec3 V = toEye / distance;
    vec3 T = normalize(vAlongCrest), S = normalize(vUpFace), G = normalize(vNormal);
    vec3 L = uSunDirection;

    float face = smoothstep(3.0, 5.0, skin) * (1.0 - smoothstep(12.0, 12.6, skin));
    float outer = smoothstep(11.9, 12.1, skin);
    float lip = smoothstep(2.6, 3.3, phase) * (1.0 - smoothstep(6.6, 7.4, phase));
    float broken = smoothstep(5.6, 7.1, phase);

    // Ripples, in the frame of the moving water. On the face they stretch into flow lines.
    vec4 a = texture2D(uRipples, vWater / 11.0 + uTime * vec2(0.006, 0.018));
    vec4 b = texture2D(uRipples, vWater / 3.7 + uTime * vec2(-0.02, 0.05) + 0.37);
    vec4 c = texture2D(uRipples, vWater / 47.0 - uTime * vec2(0.004, 0.002));
    vec4 d = texture2D(uRipples, vWater / vec2(2.3, 21.0));
    vec4 streaks = texture2D(uFoam, vWater / vec2(3.1, 17.0) + 0.63);
    float calm = mix(1.0, 0.36, face);
    vec2 slope = (a.xy * 0.42 + b.xy * 0.3) * calm + c.xy * 0.34 * (1.0 - face);
    // The thrown sheet is fluted by the fall.
    float thrown = smoothstep(3.4, 5.2, phase) * smoothstep(8.0, 11.0, skin) * (1.0 - smoothstep(14.5, 17.0, skin));
    slope += vec2(d.x, d.y * 0.1) * (0.24 * face + 0.5 * thrown);
    thickness = thickness * mix(1.0, 0.35 + 1.9 * streaks.b, max(thrown, face * 0.55)) + thrown * streaks.b * 0.5;
    float lost = (max(a.w - dot(a.xy, a.xy), 0.0) * 0.18 + max(b.w - dot(b.xy, b.xy), 0.0) * 0.09) * calm * calm
      + max(c.w - dot(c.xy, c.xy), 0.0) * 0.12 * (1.0 - face);
    vec3 N = normalize(G - slope.x * T - slope.y * S);
    // Ripples that face away turn back toward the eye, without a crease.
    float facing = dot(N, V);
    N = normalize(N + V * 0.5 * (sqrt(facing * facing + 0.005) - facing));

    // Wake of the board: froth with ragged edges, torn into lace as it ages.
    vec4 near = texture2D(uFoam, vWater / vec2(2.7, 3.6) + 0.21);
    vec4 bubbles = texture2D(uFoam, vWater / vec2(0.9, 1.1) + 0.47);
    vec2 ragged = vWater + (vec2(near.b, bubbles.b) - 0.5) * 0.34;
    vec2 trail = texture2D(uTrail, ragged / vec2(float(${TRAIL.width}), float(${TRAIL.height}))).rg;
    float age = mod(uTime - trail.r, float(${TRAIL.period})) / float(${TRAIL.seconds});
    float wake = trail.g * (1.0 - smoothstep(0.55, 1.0, age));

    // Shade under the board.
    vec3 toBoard = vWorld - uBoard.xyz;
    toBoard -= uBoardForward * clamp(dot(toBoard, uBoardForward), -0.78, 0.78);
    float contact = uBoard.w * smoothstep(0.5, 0.08, length(toBoard));

    float lit = sunOverCrest(vWorld, outer);
    float NdotV = max(dot(N, V), 0.001);
    float NdotL = max(dot(N, L), 0.0);
    vec3 sky = uAmbientSky * (0.62 + 0.38 * N.y) + uAmbientGround * (0.38 - 0.38 * N.y);

    // Water swallows red first, then green: thin sheets glow pale, thick ones turn deep blue.
    thickness += contact * 1.4;
    vec3 passed = exp(-thickness * vec3(1.5, 0.5, 0.42));
    float toward = pow(max(dot(-V, L), 0.0), 2.5);
    vec3 body = uWaterDeep * (sky * 1.5 + uSunColor * 0.1 * mix(0.5, 1.0, lit));
    body += uWaterMid * (sky * 0.4 + uSunColor * 0.12 * NdotL * lit) * (0.45 + 0.55 * passed.g);
    // Only the hollow side and the thin crest glow: from behind, the swell keeps its deep color.
    float glow = 1.0 - 0.75 * smoothstep(12.0, 14.5, skin) * (1.0 - thrown) * (1.0 - broken);
    body += uWaterThin * passed * glow * (uSunColor * (0.1 + 0.42 * toward) + sky * 0.32);

    // Reflection. Inside the barrel, water mostly reflects water.
    vec3 R = reflect(-V, N);
    float inside = smoothstep(4.0, 6.2, phase) * smoothstep(4.0, 6.0, skin) * (1.0 - outer);
    float blur = clamp(1.0 + log2(1.0 + lost * 260.0), 1.0, 7.0);
    vec3 reflected = skyColor(normalize(vec3(R.x, abs(R.y) + 0.01, R.z)), blur);
    vec3 around = body * 1.3 + uWaterMid * sky * 0.35;
    reflected = mix(around, reflected, smoothstep(-0.4, 0.06, R.y));
    reflected = mix(reflected, around, inside * (1.0 - smoothstep(0.3, 0.92, R.x)));
    float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0) * (1.0 - 0.55 * clamp(lost * 9.0, 0.0, 1.0));
    vec3 color = mix(body, reflected, fresnel) * (1.0 - 0.38 * contact);

    // Sun glitter (GGX), widened by the ripples lost to distance.
    vec3 H = normalize(L + V);
    float alpha2 = 0.0012 + lost * 0.8;
    float NdotH = max(dot(N, H), 0.0);
    float denominator = NdotH * NdotH * (alpha2 - 1.0) + 1.0;
    float glitter = alpha2 / (3.14159 * denominator * denominator);
    float schlick = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
    // The moon draws softer sparkles than the sun.
    float brightest = mix(16.0, 3.0, uBioluminescence);
    color += uSunColor * min(glitter * schlick * 0.25 / max(NdotV, 0.1), brightest) * NdotL * lit;

    // Foam: old lace on the open water and the face, fresh and dense wherever the wave breaks.
    vec4 wide = texture2D(uFoam, vWater / vec2(7.5, 10.5));
    float patches = texture2D(uFoam, vWater / 41.0).b;
    float web = mix(wide.r, near.g, 0.42);
    float amount = face * smoothstep(1.2, 3.0, phase) * (0.06 + 0.52 * smoothstep(0.38, 0.72, patches));
    amount = max(amount, (1.0 - face) * (1.0 - outer) * 0.44 * smoothstep(0.46, 0.76, patches));
    amount = max(amount, (1.0 - outer) * broken * (1.0 - smoothstep(0.0, 5.0, skin)) * 0.62
      * exp(-max(-vWorld.z - 7.0, 0.0) / 9.0));
    float seaward = exp(-max(vWorld.z - 3.0, 0.0) / 26.0);
    amount = max(amount, outer * smoothstep(15.0, 18.0, skin) * broken * 0.62 * seaward);
    float cover = foamCover(amount, web);
    float lace = mix(bubbles.b * 0.55 + near.b * 0.45, near.r * 0.6 + bubbles.r * 0.4, smoothstep(0.02, 0.17, age));
    cover = max(cover, foamCover(wake * mix(1.1, 0.4, smoothstep(0.0, 0.36, age)), lace));

    // The thrown sheet ends in lace.
    float end = abs(skin - 12.0);
    float frayed = smoothstep(3.3, 4.3, phase) * (1.0 - smoothstep(5.3, 6.1, phase)) * (1.0 - smoothstep(0.0, 0.7, end));
    float whole = smoothstep(0.0, 0.16, mix(near.r, bubbles.r, 0.4) + 0.16 - 0.9 * frayed);

    float edge = 1.0 - smoothstep(0.0, mix(0.55, 1.0, outer), end);
    float sheet = outer * (1.0 - smoothstep(12.0, 16.0, skin)) * smoothstep(3.2, 5.0, phase);
    float torn = mix(streaks.r, near.g, 0.4);
    cover = max(cover, foamCover(lip * edge * 1.1, near.g * 0.6 + 0.4));
    cover = max(cover, foamCover(sheet * (0.42 + 0.3 * smoothstep(4.0, 6.5, phase)), torn));
    float spent = smoothstep(10.0, 12.0, phase);
    float white = outer * broken * (1.0 - smoothstep(15.2, 17.6, skin)) * mix(1.15, 0.4, spent);
    cover = max(cover, foamCover(white, near.r * 0.4 + near.b * 0.6));

    // Froth is soft: lumps from the cloudy channel, a fine grain of bubbles, few filaments.
    vec4 froth = texture2D(uFoam, vWater / vec2(1.7, 1.9) + vec2(0.0, -uTime * 0.05));
    float fine = bubbles.b * 0.6 + bubbles.a * 0.4;
    float relief = mix(near.r, froth.b * 0.45 + fine * 0.65, 0.35 + 0.5 * white);
    vec3 foamNormal = normalize(G + ((froth.b - 0.5) * 1.1 + (bubbles.b - 0.5) * 1.3) * S
      + ((near.b - 0.5) * 1.2 + (bubbles.r - 0.4) * 0.8) * T);
    float wrap = clamp(dot(foamNormal, L) * 0.55 + 0.45, 0.0, 1.0);
    vec3 foamLight = sky * 0.85 + uSunColor * (0.34 * wrap * mix(0.4, 1.0, lit) + 0.1 * toward);
    vec3 foam = uFoamColor * foamLight * mix(0.45, 1.25, relief);
    // Thin foam lets the water's color through.
    foam = mix(foam, foam * 0.55 + body * 0.9, (1.0 - white) * 0.35);
    color = mix(color, foam, clamp(cover, 0.0, 1.0) * 0.97);

    if (uBioluminescence > 0.01) {
      // Plankton lights up wherever the water is stirred.
      float sparks = pow(bubbles.r, 3.0) * 2.4 + pow(near.r, 4.0) * 1.2;
      float stirred = 1.1 * wake * exp(-age * 3.2) + 0.55 * lip * edge + 0.5 * white * froth.b
        + cover * (0.1 + 0.32 * broken + 0.28 * lip) + 0.3 * contact;
      // Glowing threads are drawn up the face and around the barrel.
      stirred += (face + thrown) * smoothstep(2.2, 5.0, phase) * pow(streaks.r, 4.0) * 0.34;
      color += uBioluminescence * vec3(0.012, 0.42, 0.62) * stirred * (0.35 + sparks);
    }

    float haze = 1.0 - exp(-uHazeDensity * uHazeDensity * distance * distance);
    color = mix(color, skyColor(normalize(vec3(-V.x, 0.004, -V.z)), 3.0), haze);
    gl_FragColor = vec4(color, whole);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
