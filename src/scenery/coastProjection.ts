import { COAST_PERIOD, COAST_REACH } from './coast';

export const COAST_SPACE = /* glsl */ `
uniform float coastTravel;
uniform vec3 sunDirection;

// Offset along X that brings a landmark to the copy the camera looks at. The anchor is the landmark
// abscissa shared by a whole object, so that no triangle is torn apart.
float coastJump(float anchor) {
  bool looksBack = viewMatrix[0][2] > 0.0;
  float behind = looksBack ? ${COAST_REACH.toFixed(1)} : ${(COAST_PERIOD - COAST_REACH).toFixed(1)};
  float copies = ceil((coastTravel - behind - anchor) / ${COAST_PERIOD.toFixed(1)});
  return copies * ${COAST_PERIOD.toFixed(1)} - coastTravel;
}

// The coast curves seaward with distance like the shore of a bay, which brings the summits into the
// picture. Both ends sink under the horizon, like real land does: no edge is ever seen.
vec3 coastBay(vec3 place) {
  float ahead = place.x - cameraPosition.x;
  place.z += ahead > 0.0
    ? 260.0 * smoothstep(600.0, 3000.0, ahead)
    : 500.0 * smoothstep(500.0, 2200.0, -ahead);
  float remote = max(0.0, (abs(ahead) - 2900.0) / 1300.0);
  place.y -= 900.0 * remote * remote;
  return place;
}
`;

// Stands for <project_vertex> on the whole coast, and expects a `float jump`.
// The fog sees a shorter distance, so that colors stay rich: above all with the sun behind the eye,
// where the air scatters little light, and right under the sun, where the glare of the sky would
// drown the slopes. Scaling the view position from the eye once the depth is written changes nothing
// else.
export const COAST_PROJECTION = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
mvPosition.x += jump;
mvPosition.xyz = coastBay(mvPosition.xyz);
vec3 fromEye = mvPosition.xyz - cameraPosition;
float sight = max(1.0, length(fromEye));
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
float glare = pow(max(0.0, dot(fromEye, sunDirection) / sight), 4.0);
mvPosition.xyz *= mix(0.42, 0.68, smoothstep(700.0, 2800.0, sight))
  * mix(0.7, 1.0, smoothstep(-0.7, 0.3, fromEye.x / sight))
  * (1.0 - 0.62 * glare);`;
