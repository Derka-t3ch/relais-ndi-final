/* =========================================================
   RELAIS — poussière dorée dans les faisceaux (V5)
   Les grains suivent le jeu de projecteurs réels : chaque projecteur porte
   un lot de grains qui flottent dans son cône, dérivent lentement et
   scintillent en tournant dans la lumière. Positions calculées par la carte
   graphique (aucune mise à jour de tampon par image) : un seul appel de dessin.
   ========================================================= */

import * as THREE from 'three';

const PAR_SPOT = 56;

export function creerPoussiereFaisceaux(nSpots) {
  const N = Math.max(1, nSpots), n = N * PAR_SPOT;
  const spot = new Float32Array(n), rnd = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  let h = 12345;
  const a = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    spot[i] = Math.floor(i / PAR_SPOT);
    rnd[i * 4] = a(); rnd[i * 4 + 1] = a(); rnd[i * 4 + 2] = a(); rnd[i * 4 + 3] = a();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));   // inutilisée : le shader place les grains
  geo.setAttribute('aSpot', new THREE.BufferAttribute(spot, 1));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
  const vec = () => Array.from({ length: N }, () => new THREE.Vector3());
  const uniforms = {
    uT: { value: 0 },
    uTaille: { value: 12 },
    uSrc: { value: vec() }, uAxe: { value: vec() }, uCoul: { value: vec() },
    uLong: { value: new Array(N).fill(1) }, uTan: { value: new Array(N).fill(0.25) }, uI: { value: new Array(N).fill(0) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    defines: { N },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSpot; attribute vec4 aRnd;
      uniform vec3 uSrc[N]; uniform vec3 uAxe[N]; uniform vec3 uCoul[N];
      uniform float uLong[N]; uniform float uTan[N]; uniform float uI[N];
      uniform float uT; uniform float uTaille;
      varying vec3 vCoul; varying float vA;
      void main() {
        int k = int(aSpot + 0.5);
        vec3 ax = uAxe[k]; float L = uLong[k];
        // chaque grain glisse lentement le long du faisceau et tourne autour de son axe
        float t = 0.16 + 0.8 * fract(aRnd.x + uT * 0.004 * (0.4 + aRnd.w));
        vec3 u = normalize(cross(ax, abs(ax.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
        vec3 w = cross(ax, u);
        float th = aRnd.z * 6.2832 + uT * 0.06 * (aRnd.w - 0.5);
        float r = sqrt(aRnd.y) * uTan[k] * L * t * 0.85;
        vec3 p = uSrc[k] + ax * L * t + (u * cos(th) + w * sin(th)) * r;
        p += vec3(sin(uT * 0.31 + aRnd.w * 17.0), sin(uT * 0.23 + aRnd.w * 11.0), cos(uT * 0.27 + aRnd.w * 13.0)) * 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float z = max(0.05, -mv.z);
        gl_PointSize = uTaille * (0.6 + aRnd.w * 0.8) / z;
        // scintillement (une facette qui renvoie la lumière), effacement au sol, au bord du cône et tout près de l'œil
        float sc = pow(0.5 + 0.5 * sin(uT * (0.8 + aRnd.w * 1.6) + aRnd.w * 40.0), 3.0);
        vA = uI[k] * (0.25 + 0.75 * sc) * (1.0 - smoothstep(0.82, 0.96, t)) * (1.0 - 0.6 * aRnd.y) * smoothstep(0.35, 1.2, z) * (1.0 - smoothstep(9.0, 16.0, z));
        vCoul = uCoul[k];
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCoul; varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = 1.0 - dot(c, c) * 4.0;
        if (d <= 0.0 || vA <= 0.002) discard;
        gl_FragColor = vec4(vCoul * d * d * vA * 0.55, 1.0);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.name = 'poussiere-faisceaux';
  points.userData.dynamique = true;

  const v = new THREE.Vector3();
  /**
   * spots : le jeu de projecteurs de musee.js ({ s: SpotLight, i, e }) ; dehors : rien.
   * hauteurPx : hauteur du rendu, pour garder des grains de ~2 cm quelle que soit la définition.
   */
  function maj(t, spots, { dehors = false, hauteurPx = 720, fov = 62 } = {}) {
    uniforms.uT.value = t;
    uniforms.uTaille.value = 0.022 * hauteurPx / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    for (let k = 0; k < N; k++) {
      const sp = spots[k];
      if (!sp || dehors || !sp.e) { uniforms.uI.value[k] = 0; continue; }
      const s = sp.s;
      uniforms.uSrc.value[k].copy(s.position);
      v.subVectors(s.target.position, s.position);
      const L = Math.min(9, v.length());
      uniforms.uAxe.value[k].copy(v.normalize());
      uniforms.uLong.value[k] = L;
      uniforms.uTan.value[k] = Math.tan(s.angle);
      uniforms.uI.value[k] = Math.min(1.2, sp.i);
      uniforms.uCoul.value[k].set(s.color.r, s.color.g, s.color.b);
    }
  }
  return { objet: points, maj };
}
