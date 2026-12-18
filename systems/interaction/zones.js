const FACE_PARTS = [
  ["nose", 8, 45], ["head", 18, 44], ["cheeks", 13, 50], ["cheeks", 16, 39],
  ["ears", 13, 29], ["ears", 12, 59],
];
const BODY_ANCHORS = [
  ["back", 43, 47], ["back", 51, 48],
  ["frontPaws", 29, 59], ["frontPaws", 29, 34], ["back", 37, 44], ["back", 52, 41],
  ["belly", 43, 57], ["belly", 43, 34], ["hindPaws", 59, 56], ["hindPaws", 59, 32],
];
export const SPINE = [[65,43],[70,45],[74,47],[77,51],[79,56],[79.5,62],[79,67],[77.5,70],[75,72],[73,73]];
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const sstep = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// The curled tips on the other eight cats sit below the hips. Taper the
// width adjustment before the returning tail, even at the slider extremes.
export function bodyOffset(breed, x, y) {
  if (!breed.spine) {
    return (y - 47) * .38 * sstep(14, 27, x) * (1 - sstep(59, 68, x));
  }
  const { shoulder, rear, fullness } = breed;
  const torso = sstep(shoulder - 5, shoulder + 10, x) * (1 - sstep(rear - 12, rear, x));
  return (y - 43) * fullness * torso * (1 - sstep(55, 67, y));
}

export function furY(breed, x, y, fat) {
  if (!fat) return y;
  // Invert the same smooth displacement used by the WebGL mesh.
  let source = y;
  for (let i = 0; i < 10; i++) {
    const next = y - fat * bodyOffset(breed, x, source);
    if (Math.abs(next - source) < .001) return next;
    source = next;
  }
  return source;
}

export function hitPart(breed, x, screenY, fat = 0) {
  const y = furY(breed, x, screenY, fat);
  const spine = breed.spine || SPINE;
  const [rootX] = spine[0];
  if ((x > rootX - 2 || y > 65) && spine.slice(1).some(([cx, cy]) =>
    Math.hypot((x-cx)*1.88,y-cy) <= (breed.tailRadius || 8))) return "tail";

  const faceOffset = breed.id === "persian" || breed.id === "maine-coon" ? 12 : breed.spine ? 9 : 0;
  let closest = "back";
  let distance = Infinity;
  for (const [id, cx, cy] of FACE_PARTS) {
    const next = Math.hypot((x-cx-faceOffset)*1.88,y-cy);
    if (next < distance) {
      closest = id;
      distance = next;
    }
  }
  for (const [id, cx, cy] of BODY_ANCHORS) {
    const next = Math.hypot((x-cx)*1.65,y-cy);
    if (next < distance) {
      closest = id;
      distance = next;
    }
  }
  return closest;
}

export function keyboardStroke(breed, tail) {
  const [x, y] = tail ? (breed.spine || SPINE)[4] : [37, 47];
  return { x, y, dx: tail ? 5 : 15, dy: tail ? 17 : 0, part: tail ? "tail" : "back" };
}

export function canComfort(pointer, now) {
  return !pointer.keyboard && pointer.onFur && pointer.reaction === "comfort" &&
    pointer.currentPart === pointer.part && now - pointer.lastMoodAt >= 630;
}

export function shouldReactToMove(pointer, now, travel) {
  if (pointer.keyboard || !pointer.onFur || travel < 2 || now - pointer.lastMoodAt < 440) return false;
  // Let the comfort timer advance while the player strokes the same spot.
  return pointer.reaction !== "comfort" || pointer.currentPart !== pointer.part;
}

// Invert the rendered triangle, including the breathing scale in the shader.
// Last triangle wins when a deformation causes a small overlap.
export function meshSource(mesh, x, y) {
  const { positions: p, indices, uv, breath } = mesh;
  const sx = x / 50 - 1, sy = 1 - y / 50;
  for (let i = indices.length - 3; i >= 0; i -= 3) {
    const a = indices[i] * 2, b = indices[i + 1] * 2, c = indices[i + 2] * 2;
    if (sy < Math.min(p[a+1], p[b+1], p[c+1]) || sy > Math.max(p[a+1], p[b+1], p[c+1])) continue;
    const bx = p[b]-p[a], by = p[b+1]-p[a+1], cx = p[c]-p[a], cy = p[c+1]-p[a+1];
    const det = bx*cy - by*cx;
    if (Math.abs(det) < 1e-10) continue;
    const u = ((sx-p[a])*cy - (sy-p[a+1])*cx) / det;
    const v = ((sy-p[a+1])*bx - (sx-p[a])*by) / det;
    if (u < -1e-6 || v < -1e-6 || u+v > 1.000001) continue;
    const sample = k => (uv[a+k]*(1-u-v) + uv[b+k]*u + uv[c+k]*v - .5) * breath;
    return { x: 50 + 100*sample(0), y: 50 - 100*sample(1) };
  }
  return null;
}

// Ear tips in source-photo coordinates, before framing or head rotation.
export const earTips = {
  orange: [12, 31, 10, 57],
  "british-longhair": [22, 24, 23, 44],
  "british-shorthair": [21, 23, 23, 49],
  ragdoll: [26, 25, 26, 48],
  siamese: [22, 23, 23, 55],
  "maine-coon": [22, 26, 25, 47],
  persian: [25, 26, 28, 44],
  bengal: [21, 23, 22, 49],
  "scottish-fold": [21, 29, 27, 49],
};

export function earWeight(breed,x,y) {
  const [ax,ay,bx,by] = earTips[breed.id] || earTips.orange;
  const influence = (cx,cy) => 1 - sstep(2, 10, Math.hypot((x-cx)*1.88, y-cy));
  const strength = breed.id === "scottish-fold" ? .35 : 1;
  return strength * (influence(ax,ay) - influence(bx,by));
}

export function headWeight(breed,x) {
  const neck = breed.shoulder ?? 20;
  return 1 - sstep(neck-5,Math.min(37,neck+9),x);
}

export function chase(pointer) {
  if (!pointer || !pointer.laser) return [0,0];
  return [clamp((pointer.x-32)*.21,-5,9),clamp((pointer.y-44)*.25,-7,6)];
}
