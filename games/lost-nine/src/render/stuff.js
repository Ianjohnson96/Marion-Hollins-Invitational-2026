/**
 * What a thing is made of, told by its colour, so that a tool is steel, ash and leather and not six colours of plastic.
 * Anything not named here is ordinary paint. The shader that draws each one is in shared.js.
 */
export const STUFF = { paint: 0, metal: 1, wood: 2, rubber: 3, gloss: 4, leather: 5, cloth: 6, /** and what people are made of, which has to be asked for by name */ skin: 7, knit: 8, argyle: 9, stripe: 10, hair: 11, eye: 12, plaid: 13 };
const MADE = {
  metal: '#aeb7ba #d3dbde #c3cbce #b9c1c4 #8c9498 #6d767a #aeb6ba #c3cacd #7d868a #565d60 #5d6266 #55595c #f4f9fa #4d5254 #f4cf5a #d99f1f #c9a24a #c9ced0',
  wood: '#b58a56 #8a6242 #77604a #7d5a38 #6b4a2c #5c4330 #6b4d36 #a8845c #8a6a48 #6d4c34 #9a744a',
  rubber: '#2c2a2a #232425 #1a1b1c #262728 #26282a #2a2d2e #1f2022 #33373a #2d2f31 #2c2e30 #1f2123 #3a3d3f #3b3f3d',
  gloss: '#c8402f #e8b22c #e0772c #3c8a4c #2c6638 #2f7d4a #d24a37 #3f8fc4 #d9a320 #a8322a #c08f1c #2f6b42 #8f2c20 #f2ead2 #5a86b8 #4fb3c8 #b8382c #f0e4c0 #f5a623',
  leather: '#d9a85c #e2b46c #a9793a #7a4a2c #8a5632',
  cloth: '#4f7a9c',
};
const by = new Map(Object.entries(MADE).flatMap(([k, list]) => list.split(' ').map((c) => [c, STUFF[k]])));
export const stuffOf = (colour) => by.get(colour) ?? STUFF.paint;
/** How far round and how far along each corner is, in metres: the way the grain, the weave and the scratches run. */
export function grain(geo, x, y, z, u, v) {
  const p = geo.parameters ?? {};
  if (geo.type === 'CylinderGeometry' || geo.type === 'ConeGeometry') return [u * 6.283 * Math.max(p.radiusTop ?? 0, p.radiusBottom ?? p.radius ?? 0), v * p.height];
  if (geo.type === 'CapsuleGeometry') return [u * 6.283 * p.radius, v * ((p.height ?? p.length) + 2 * p.radius)];
  if (geo.type === 'TorusGeometry') return [v * 6.283 * p.tube, u * p.arc * p.radius];
  if (geo.type === 'TubeGeometry') return [v * 6.283 * p.radius, u * p.path.getLength()];
  const b = geo.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
  return w >= h && w >= d ? [y + z, x] : h >= d ? [x + z, y] : [x + y, z];
}
