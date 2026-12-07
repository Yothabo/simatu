export type MoodboardMomentumFrame = {
  position: { x: number; y: number };
  velocity: { x: number; y: number };
  bounds: { x: number; y: number };
  elapsedMs: number;
  momentumTimeConstantMs: number;
  springTimeConstantMs: number;
};

export type MoodboardMomentumResult = {
  position: { x: number; y: number };
  velocity: { x: number; y: number };
  active: boolean;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const advanceAxis = (
  position: number,
  velocity: number,
  minimum: number,
  integratedTime: number,
  decay: number,
  springProgress: number,
) => {
  if (position > 0 || position < minimum) {
    const target = clamp(position, minimum, 0);
    return {
      position: position + (target - position) * springProgress,
      velocity: 0,
    };
  }

  const candidate = position + velocity * integratedTime;
  if (candidate > 0 || candidate < minimum) {
    return { position: clamp(candidate, minimum, 0), velocity: 0 };
  }

  return { position: candidate, velocity: velocity * decay };
};

/** Advance the 2D board with independent edge springs and momentum per axis. */
export const advanceMoodboardMomentum = ({
  position,
  velocity,
  bounds,
  elapsedMs,
  momentumTimeConstantMs,
  springTimeConstantMs,
}: MoodboardMomentumFrame): MoodboardMomentumResult => {
  const elapsed = clamp(elapsedMs, 1, 32);
  const decay = Math.exp(-elapsed / momentumTimeConstantMs);
  const integratedTime = (momentumTimeConstantMs * (1 - decay)) / 1000;
  const springProgress = 1 - Math.exp(-elapsed / springTimeConstantMs);

  const horizontal = advanceAxis(
    position.x, velocity.x, bounds.x, integratedTime, decay, springProgress,
  );
  const vertical = advanceAxis(
    position.y, velocity.y, bounds.y, integratedTime, decay, springProgress,
  );

  const remainingX = Math.abs(clamp(horizontal.position, bounds.x, 0) - horizontal.position);
  const remainingY = Math.abs(clamp(vertical.position, bounds.y, 0) - vertical.position);

  return {
    position: { x: horizontal.position, y: vertical.position },
    velocity: { x: horizontal.velocity, y: vertical.velocity },
    active: Math.abs(horizontal.velocity) > 12
      || Math.abs(vertical.velocity) > 12
      || remainingX > 0.35
      || remainingY > 0.35,
  };
};


/** Clamp a saved board position using the dimensions of the board being restored. */
export const clampMoodboardPosition = (
  position: { x: number; y: number },
  viewport: { width: number; height: number },
  board: { width: number; height: number },
) => ({
  x: clamp(position.x, Math.min(0, viewport.width - board.width), 0),
  y: clamp(position.y, Math.min(0, viewport.height - board.height), 0),
});


export const serializeMoodboardPosition = (position: { x: number; y: number }) =>
  JSON.stringify({ x: position.x, y: position.y });

export const parseMoodboardPosition = (value: string | null): { x: number; y: number } | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as { x?: unknown; y?: unknown };
    if (typeof parsed.x !== 'number' || !Number.isFinite(parsed.x)
      || typeof parsed.y !== 'number' || !Number.isFinite(parsed.y)) return null;
    return { x: parsed.x, y: parsed.y };
  } catch {
    return null;
  }
};
