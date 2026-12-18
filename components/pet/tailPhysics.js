import { clamp, sstep } from "../../systems/interaction/zones.js";

// Use a single rotation across the whole width of the tail. Blend only near
// the attachment and outside the silhouette, never at individual joints.
// Outer limits of the torso in the source masks, including one mesh cell
// of clearance. The returning tip can move below the lower limit.
export const hipBounds = {
  orange: [68, 70],
  "british-longhair": [63, 66],
  "british-shorthair": [68, 70],
  ragdoll: [65, 67],
  siamese: [71, 65],
  "maine-coon": [62, 63],
  persian: [60, 65],
  bengal: [70, 66],
  "scottish-fold": [67, 67],
};

export function createTail(spine, radius, aspect, breedId) {
  const [right, bottom] = hipBounds[breedId];
  const [px, py] = spine[2];
  const segments = spine.slice(1).map(([x, y], i) => {
    const [ax, ay] = spine[i];
    const dx = (x - ax) * aspect, dy = y - ay;
    return { ax, ay, dx, dy, length2: dx * dx + dy * dy };
  });

  function weight(x, y) {
    let distance = Infinity;
    for (const { ax, ay, dx, dy, length2 } of segments) {
      const u = (x - ax) * aspect, v = y - ay;
      const t = clamp((u * dx + v * dy) / length2, 0, 1);
      distance = Math.min(distance, Math.hypot(u - t * dx, v - t * dy));
    }
    const blendStart = Math.max(spine[0][1], py - 6);
    // Keep the haunch still where the tail curls back beside the body.
    const outsideHip = Math.max(sstep(right, right + 4, x),
      sstep(bottom, Math.min(bottom + 6, spine.at(-1)[1]), y));
    return outsideHip * sstep(blendStart, py + 11, y) * (1 - sstep(radius, radius + 14, distance));
  }

  let time = 0, phase = 0, angle = 0, tension = 0, lastAnger = 0;
  // Short, broad tails need a little less travel where they meet the hip.
  const maxSwing = .09 - .014 * sstep(7, 13, radius);
  const rotation = { sin: 0, cosDelta: 0 };
  function step(dt, mood, pointers, reducedMotion) {
    time += dt;
    const happy = sstep(45, 95, mood.happiness);
    const anger = sstep(5, 85, mood.anger);
    tension += (anger - tension) * (1 - Math.exp(-dt * (anger > tension ? 9 : 4)));

    // Slow sweeps with a changing cadence, then a quick flick and a longer return.
    const gentle = (.018 + .014 * happy) * Math.sin(time * 1.65 + .45 * Math.sin(time * .83))
      * (.78 + .22 * Math.cos(time * 1.13));
    if (mood.anger > lastAnger && mood.anger >= 40) phase = 0;
    lastAnger = mood.anger;
    phase = (phase + dt * (.57 + .49 * tension + .06 * Math.sin(time * 1.9))) % 1;
    const flick = sstep(0, .18, phase) - 1.72 * sstep(.18, .43, phase)
      + .72 * sstep(.43, .81, phase);
    const swing = gentle * (1 - tension) + maxSwing * tension * flick;
    const drag = pointers.find(p => p.tail);
    const pull = drag ? clamp((drag.startX - drag.x) * .009, -.045, .045) : 0;
    const target = reducedMotion ? 0 : clamp(swing + pull, -maxSwing, maxSwing);
    angle += (target - angle) * (1 - Math.exp(-dt * (10 + 12 * tension)));
    rotation.sin = Math.sin(angle);
    rotation.cosDelta = Math.cos(angle) - 1;
    return rotation;
  }

  return { px, py, weight, step };
}
