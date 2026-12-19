"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { flushSync } from "react-dom";

export function steps(values: Record<string, number | string>): CSSProperties {
  return values as CSSProperties;
}

export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    || document.querySelector(".v64")?.getAttribute("data-motion") === "reduced";
}

type Point = [number, number];

function closedCurve(points: Point[]) {
  const count = points.length;
  const pair = (x: number, y: number) => x.toFixed(1) + " " + y.toFixed(1);
  let path = "M " + pair(...points[0]);
  for (let index = 0; index < count; index += 1) {
    const before = points[(index - 1 + count) % count];
    const a = points[index];
    const b = points[(index + 1) % count];
    const after = points[(index + 2) % count];
    const first = pair(a[0] + (b[0] - before[0]) / 6, a[1] + (b[1] - before[1]) / 6);
    const second = pair(b[0] - (after[0] - a[0]) / 6, b[1] - (after[1] - a[1]) / 6);
    path += " C " + first + " " + second + " " + pair(...b);
  }
  return path + " Z";
}

function liquidFrames(x: number, y: number) {
  const right = innerWidth - x;
  const bottom = innerHeight - y;
  const radius = Math.max(Math.hypot(x, y), Math.hypot(right, y), Math.hypot(x, bottom), Math.hypot(right, bottom)) / .76 + 60;
  const phases = Array.from({ length: 10 }, () => Math.random() * Math.PI * 2);
  const start = Math.random() * Math.PI * 2;
  return Array.from({ length: 31 }, (_, frame) => {
    const t = frame / 30;
    const easing = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const distance = Math.max(2, radius * easing);
    const ripple = t * Math.PI * 2.2;
    const points = phases.map((phase, index): Point => {
      const angle = index / 10 * Math.PI * 2 + start + t * .9;
      const wave = 1 + .24 * (.55 * Math.sin(2 * angle + phase + ripple)
        + .3 * Math.sin(3 * angle - ripple * 1.4 + phases[(index + 3) % 10])
        + .15 * Math.sin(5 * angle + ripple * .7));
      return [x + Math.cos(angle) * distance * wave, y + Math.sin(angle) * distance * wave];
    });
    return { clipPath: 'path("' + closedCurve(points) + '")' };
  });
}

let pending: ViewTransition | undefined;
export function liquidSwitch(origin: Point, change: () => void) {
  const root = document.documentElement;
  if (reducedMotion()) {
    change();
    return;
  }
  if (!document.startViewTransition) {
    root.classList.add("spectra-fade");
    change();
    window.setTimeout(() => root.classList.remove("spectra-fade"), 600);
    return;
  }
  pending?.skipTransition();
  root.classList.add("spectra-liquid");
  const transition = document.startViewTransition(() => flushSync(change));
  pending = transition;
  void transition.ready.then(() => {
    root.animate(liquidFrames(...origin), { duration: 1150, easing: "linear", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {});
  void transition.finished.finally(() => {
    if (pending === transition) {
      pending = undefined;
      root.classList.remove("spectra-liquid");
    }
  }).catch(() => {});
}

export function AnimatedNumber({ value, format = (number: number) => Math.round(number).toLocaleString("en-US"), delay = 0 }: {
  value: number; format?: (value: number) => string; delay?: number;
}) {
  const target = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  const formatter = useRef(format);
  useLayoutEffect(() => { formatter.current = format; }, [format]);
  useLayoutEffect(() => {
    const element = target.current;
    if (!element) return;
    if (reducedMotion()) {
      last.current = value;
      element.textContent = formatter.current(value);
      return;
    }
    const before = last.current;
    let start: number | undefined;
    let frame: number;
    function tick(now: number) {
      start ??= now;
      const fraction = Math.max(0, Math.min(1, (now - start - delay) / 1400));
      last.current = before + (value - before) * (1 - (1 - fraction) ** 4);
      if (element) element.textContent = formatter.current(last.current);
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    element.textContent = formatter.current(before);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [delay, value]);
  return <><span className="sr-only">{format(value)}</span><span ref={target} aria-hidden="true">{format(value)}</span></>;
}
