import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type React from 'react';
import { advanceMoodboardMomentum } from '../../kinetic-moodboard-physics';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const MOMENTUM_TIME_CONSTANT_MS = 440;
const MAX_FLING_VELOCITY = 3600;
const SETTLE_TIME_CONSTANT_MS = 70;

interface UseMoodboardGesturesOptions {
  interactive: boolean;
  enableWheel: boolean;
  enableMomentum: boolean;
  viewportHeight: number;
  positionRef: MutableRefObject<{ x: number; y: number }>;
  boundsRef: MutableRefObject<{ x: number; y: number }>;
  applyPosition: (x: number, y: number) => void;
}

export function useMoodboardGestures({
  interactive,
  enableWheel,
  enableMomentum,
  viewportHeight,
  positionRef,
  boundsRef,
  applyPosition,
}: UseMoodboardGesturesOptions) {
  const frameRef = useRef<number | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const wheelFrameRef = useRef<number | null>(null);
  const pendingDragPositionRef = useRef<{ x: number; y: number } | null>(null);
  const wheelTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, lastX: 0, lastY: 0, lastTime: 0, velocityX: 0, velocityY: 0, moved: false });
  const [dragging, setDragging] = useState(false);

  const stopMotion = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
    wheelFrameRef.current = null;
    wheelTargetRef.current = null;
  }, []);

  const settlePosition = useCallback(() => {
    stopMotion();
    let previousTime = 0;
    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;
      const current = positionRef.current;
      const targetX = clamp(current.x, boundsRef.current.x, 0);
      const targetY = clamp(current.y, boundsRef.current.y, 0);
      const displacementX = targetX - current.x;
      const displacementY = targetY - current.y;
      const progress = 1 - Math.exp(-elapsed / SETTLE_TIME_CONSTANT_MS);
      const nextX = current.x + displacementX * progress;
      const nextY = current.y + displacementY * progress;
      if (Math.abs(displacementX) <= 0.35 && Math.abs(displacementY) <= 0.35) {
        applyPosition(targetX, targetY);
        frameRef.current = null;
        return;
      }
      applyPosition(nextX, nextY);
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  }, [applyPosition, boundsRef, positionRef, stopMotion]);

  const startMomentum = useCallback((vx: number, vy: number) => {
    if (!enableMomentum) {
      settlePosition();
      return;
    }
    let velocityX = clamp(vx, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let velocityY = clamp(vy, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    let previousTime = 0;
    const step = (timestamp: number) => {
      const elapsed = previousTime ? clamp(timestamp - previousTime, 1, 32) : 16.67;
      previousTime = timestamp;
      const current = positionRef.current;
      const next = advanceMoodboardMomentum({
        position: current,
        velocity: { x: velocityX, y: velocityY },
        bounds: boundsRef.current,
        elapsedMs: elapsed,
        momentumTimeConstantMs: MOMENTUM_TIME_CONSTANT_MS,
        springTimeConstantMs: SETTLE_TIME_CONSTANT_MS,
      });
      velocityX = next.velocity.x;
      velocityY = next.velocity.y;
      applyPosition(next.position.x, next.position.y);
      if (next.active) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        applyPosition(
          clamp(next.position.x, boundsRef.current.x, 0),
          clamp(next.position.y, boundsRef.current.y, 0)
        );
        frameRef.current = null;
      }
    };
    stopMotion();
    frameRef.current = requestAnimationFrame(step);
  }, [applyPosition, boundsRef, enableMomentum, positionRef, settlePosition, stopMotion]);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopMotion();
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    pendingDragPositionRef.current = null;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { active: true, startX: event.clientX, startY: event.clientY, originX: positionRef.current.x, originY: positionRef.current.y, lastX: event.clientX, lastY: event.clientY, lastTime: performance.now(), velocityX: 0, velocityY: 0, moved: false };
    setDragging(true);
  }, [interactive, positionRef, stopMotion]);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    const gestureDeltaY = event.clientY - drag.lastY;
    if (Math.abs(gestureDeltaY) >= 2) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: gestureDeltaY < 0 } }));
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastTime);
    const sampleVelocityX = ((event.clientX - drag.lastX) / elapsed) * 1000;
    const sampleVelocityY = (gestureDeltaY / elapsed) * 1000;
    drag.velocityX = clamp(drag.velocityX * 0.55 + sampleVelocityX * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.velocityY = clamp(drag.velocityY * 0.55 + sampleVelocityY * 0.45, -MAX_FLING_VELOCITY, MAX_FLING_VELOCITY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    pendingDragPositionRef.current = { x: drag.originX + dx, y: drag.originY + dy };
    if (dragFrameRef.current === null) {
      dragFrameRef.current = requestAnimationFrame(() => {
        dragFrameRef.current = null;
        const pending = pendingDragPositionRef.current;
        pendingDragPositionRef.current = null;
        if (pending && dragRef.current.active) applyPosition(pending.x, pending.y);
      });
    }
  }, [applyPosition]);

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    dragFrameRef.current = null;
    const pending = pendingDragPositionRef.current;
    pendingDragPositionRef.current = null;
    if (pending) applyPosition(pending.x, pending.y);
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (drag.moved) startMomentum(drag.velocityX, drag.velocityY);
    else settlePosition();
  }, [applyPosition, settlePosition, startMomentum]);

  const onWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (!enableWheel || !interactive) return;
    event.preventDefault();
    if (Math.abs(event.deltaY) >= 1) {
      window.dispatchEvent(new CustomEvent('simatu:content-scroll-direction', { detail: { hidden: event.deltaY > 0 } }));
    }
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewportHeight : 1;
    const deltaX = (event.deltaX + (event.shiftKey ? event.deltaY : 0)) * unit;
    const deltaY = (event.shiftKey ? 0 : event.deltaY) * unit;
    const base = wheelTargetRef.current || positionRef.current;
    wheelTargetRef.current = {
      x: clamp(base.x - deltaX, boundsRef.current.x, 0),
      y: clamp(base.y - deltaY, boundsRef.current.y, 0),
    };
    if (wheelFrameRef.current !== null) return;
    const step = () => {
      const target = wheelTargetRef.current;
      if (!target) {
        wheelFrameRef.current = null;
        return;
      }
      const current = positionRef.current;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      if (Math.abs(dx) < 0.45 && Math.abs(dy) < 0.45) {
        applyPosition(target.x, target.y);
        wheelTargetRef.current = null;
        wheelFrameRef.current = null;
        return;
      }
      applyPosition(current.x + dx * 0.32, current.y + dy * 0.32);
      wheelFrameRef.current = requestAnimationFrame(step);
    };
    wheelFrameRef.current = requestAnimationFrame(step);
  }, [applyPosition, boundsRef, enableWheel, interactive, positionRef, viewportHeight]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (dragFrameRef.current !== null) cancelAnimationFrame(dragFrameRef.current);
    if (wheelFrameRef.current !== null) cancelAnimationFrame(wheelFrameRef.current);
  }, []);

  return { dragging, dragRef, stopMotion, onPointerDown, onPointerMove, onPointerUp, onWheel };
}
