/* =========================================================
   RELAIS — atlas de textures par lieu (V5)
   Chaque cartel, planche, panneau, date gravée au sol avait sa propre texture, donc son
   propre matériau, donc son propre appel de dessin : une trentaine par lieu, que la fusion
   statique ne pouvait pas réunir. Ici, les textures « uniques » d'un lieu sont recopiées dans
   une ou deux grandes pages (sans réduction : le texte garde sa netteté), les UV des maillages
   sont recalées sur leur emplacement, et les maillages de même nature partagent alors un seul
   matériau : la fusion statique les réunit ensuite en un appel de dessin.
   ========================================================= */

import * as THREE from 'three';

const PAGE_L = 2048, PAGE_H_MAX = 4096, MARGE = 6;

/* Ce qui distingue deux matériaux une fois la texture mise de côté */
function signature(m) {
  return [m.type, m.color?.getHexString(), m.roughness, m.metalness, m.transparent, m.opacity, m.side, m.depthWrite, m.depthTest,
    m.toneMapped, m.alphaTest, m.blending, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.fog].join('|');
}

function eligible(o) {
  if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData?.dynamique) return false;
  const m = o.material, t = m.map;
  if (!t || !t.image || !(t.image instanceof HTMLCanvasElement) || t.image.width > PAGE_L) return false;
  if (t.repeat.x !== 1 || t.repeat.y !== 1 || t.offset.x || t.offset.y || t.rotation || !t.flipY) return false;
  for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap', 'envMap']) if (m[k]) return false;
  if (m.isShaderMaterial || m.onBeforeCompile?.toString().length > 20) return false;
  const uv = o.geometry?.attributes.uv;
  if (!uv) return false;
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) return false; }
  return true;
}

/**
 * Regroupe les textures uniques d'un lieu. racine : le groupe du lieu.
 * Renvoie le nombre de matériaux économisés.
 */
export function atlasLieu(racine, { anisotropie = 8, garder = new Set() } = {}) {
  const parSig = new Map();
  const visiter = (o) => {
    if (o.userData?.dynamique || garder.has(o)) return;
    if (eligible(o)) {
      const s = signature(o.material);
      (parSig.get(s) || parSig.set(s, []).get(s)).push(o);
    }
    for (const c of o.children) visiter(c);
  };
  visiter(racine);
  let economie = 0;
  for (const liste of parSig.values()) {
    // textures distinctes de ce lot
    const tex = [...new Set(liste.map((o) => o.material.map))];
    if (tex.length < 2) continue;
    // rangement en étagères, des plus hautes aux plus basses
    tex.sort((a, b) => b.image.height - a.image.height);
    const pages = [];
    let page = null;
    const place = new Map();
    for (const t of tex) {
      const w = t.image.width, h = t.image.height;
      if (h + 2 * MARGE > PAGE_H_MAX) continue;
      if (!page || (page.x + w + 2 * MARGE > PAGE_L && page.y + page.hEtagere + h + 2 * MARGE > PAGE_H_MAX)) {
        page = { x: 0, y: 0, hEtagere: 0, items: [] };
        pages.push(page);
      }
      if (page.x + w + 2 * MARGE > PAGE_L) { page.y += page.hEtagere; page.x = 0; page.hEtagere = 0; }
      const x = page.x + MARGE, y = page.y + MARGE;
      place.set(t, { page, x, y, w, h });
      page.items.push(t);
      page.x += w + 2 * MARGE;
      page.hEtagere = Math.max(page.hEtagere, h + 2 * MARGE);
    }
    // dessin des pages
    for (const p of pages) {
      const H = p.y + p.hEtagere;
      const c = document.createElement('canvas');
      c.width = PAGE_L; c.height = Math.max(4, H);
      const ctx = c.getContext('2d');
      for (const t of p.items) {
        const q = place.get(t);
        // marge : on étire le bord de l'image dans la marge (pas de liseré au filtrage)
        ctx.drawImage(t.image, q.x - MARGE, q.y - MARGE, q.w + 2 * MARGE, q.h + 2 * MARGE);
        ctx.clearRect(q.x, q.y, q.w, q.h);
        ctx.drawImage(t.image, q.x, q.y);
      }
      const at = new THREE.CanvasTexture(c);
      const t0 = p.items[0];
      at.colorSpace = t0.colorSpace;
      at.anisotropy = anisotropie;
      at.wrapS = at.wrapT = THREE.ClampToEdgeWrapping;
      p.texture = at;
      p.W = c.width; p.H = c.height;
    }
    // un matériau par page, partagé
    const mats = new Map();
    for (const o of liste) {
      const q = place.get(o.material.map);
      if (!q) continue;
      let m = mats.get(q.page);
      if (!m) { m = o.material.clone(); m.map = q.page.texture; m.name = 'atlas'; mats.set(q.page, m); }
      const g = o.geometry.clone();
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        uv.setXY(i, (q.x + u * q.w) / q.page.W, 1 - (q.y + (1 - v) * q.h) / q.page.H);
      }
      uv.needsUpdate = true;
      o.geometry = g;
      o.material = m;
      economie++;
    }
    economie -= mats.size;
  }
  return economie;
}
