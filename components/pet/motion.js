// Exact critically damped spring. Velocity uses units per 60 Hz tick.
export function furSpring(dt) {
  const ticks = dt * 60;
  const rate = .21;
  const decay = Math.exp(-rate * ticks);
  return [(1 + rate*ticks)*decay, ticks*decay,
    -rate*rate*ticks*decay, (1 - rate*ticks)*decay];
}

export function followTarget(position, velocity, goal, dt, rate) {
  const offset = position - goal;
  const drift = velocity + rate * offset;
  const decay = Math.exp(-rate * dt);
  return [goal + (offset + drift * dt) * decay, (velocity - rate * drift * dt) * decay];
}
