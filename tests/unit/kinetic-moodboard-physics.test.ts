import { describe, expect, it } from 'vitest';
import { advanceMoodboardMomentum, clampMoodboardPosition, parseMoodboardPosition, serializeMoodboardPosition } from '../../src/systems/homepage/discover/kinetic-moodboard-physics';

const frame = {
  bounds: { x: -1000, y: -1000 },
  elapsedMs: 16.67,
  momentumTimeConstantMs: 440,
  springTimeConstantMs: 70,
};

describe('Moodboard two-axis momentum', () => {
  it('advances both axes together during a diagonal flick', () => {
    const result = advanceMoodboardMomentum({
      ...frame,
      position: { x: -300, y: -400 },
      velocity: { x: -900, y: -1200 },
    });

    expect(result.position.x).toBeLessThan(-300);
    expect(result.position.y).toBeLessThan(-400);
    expect(result.velocity.x).toBeLessThan(0);
    expect(result.velocity.y).toBeLessThan(0);
    expect(result.active).toBe(true);
  });

  it('keeps vertical momentum when horizontal momentum reaches its edge', () => {
    const result = advanceMoodboardMomentum({
      ...frame,
      position: { x: -990, y: -300 },
      velocity: { x: -1800, y: -900 },
    });

    expect(result.position.x).toBe(-1000);
    expect(result.velocity.x).toBe(0);
    expect(result.position.y).toBeLessThan(-300);
    expect(result.velocity.y).toBeLessThan(0);
    expect(result.active).toBe(true);
  });

  it('springs an overscrolled horizontal axis while vertical momentum continues', () => {
    const result = advanceMoodboardMomentum({
      ...frame,
      position: { x: 42, y: -300 },
      velocity: { x: 1200, y: -900 },
    });

    expect(result.position.x).toBeLessThan(42);
    expect(result.velocity.x).toBe(0);
    expect(result.position.y).toBeLessThan(-300);
    expect(result.velocity.y).toBeLessThan(0);
    expect(result.active).toBe(true);
  });

  it('keeps horizontal momentum when vertical momentum reaches its edge', () => {
    const result = advanceMoodboardMomentum({
      ...frame,
      position: { x: -300, y: -990 },
      velocity: { x: -900, y: -1800 },
    });

    expect(result.position.x).toBeLessThan(-300);
    expect(result.velocity.x).toBeLessThan(0);
    expect(result.position.y).toBe(-1000);
    expect(result.velocity.y).toBe(0);
    expect(result.active).toBe(true);
  });
});


describe('Moodboard position restoration', () => {
  it('preserves a saved position inside the restored board bounds', () => {
    expect(clampMoodboardPosition(
      { x: -820, y: -960 },
      { width: 390, height: 844 },
      { width: 1920, height: 2400 },
    )).toEqual({ x: -820, y: -960 });
  });

  it('clamps a saved position only when it exceeds the restored board bounds', () => {
    expect(clampMoodboardPosition(
      { x: -2400, y: 120 },
      { width: 390, height: 844 },
      { width: 1920, height: 2400 },
    )).toEqual({ x: -1530, y: 0 });
  });
});


describe('Moodboard session position persistence', () => {
  it('round-trips a saved position', () => {
    const position = { x: -824.5, y: -1096 };
    expect(parseMoodboardPosition(serializeMoodboardPosition(position))).toEqual(position);
  });

  it('rejects missing, malformed and non-finite saved positions', () => {
    expect(parseMoodboardPosition(null)).toBeNull();
    expect(parseMoodboardPosition('{broken')).toBeNull();
    expect(parseMoodboardPosition('{"x":"-20","y":-30}')).toBeNull();
    expect(parseMoodboardPosition('{"x":null,"y":-30}')).toBeNull();
    expect(parseMoodboardPosition('{"x":1e400,"y":-30}')).toBeNull();
  });
});
