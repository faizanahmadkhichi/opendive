"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The name, played out: the pointer from the logo leaps out of the water three times, dives back
 * in with a splash each time, and goes down and away. It plays while it is in view, and stands
 * still for reduced motion. Press the water and something lands there too.
 */

/** The picture's own measure. Everything below is in these units. */
const WIDTH = 1200;
const HEIGHT = 260;
const WATER = 170;

/**
 * The way it goes: three leaps with a short dip between them, then down and away. The slope is
 * the same on both sides of every crossing of the water, so it never turns a corner.
 */
const WAY = "M70 170Q190 10 310 170Q355 230 400 170Q505 30 610 170Q655 230 700 170Q820 10 940 170Q985 230 1075 236";

/** The pointer of the logo, in its own 32 by 32 box. Its tip points up and a little to the left. */
const POINTER = "M9.5 23 12.6 9.4a.8.8 0 0 1 1.4-.33l9.1 10.2a.8.8 0 0 1-.5 1.33l-5 .52-2.4 4.4a.8.8 0 0 1-1.47-.2Z";
/** The turn that makes its tip point the way it is going. */
const TIP_TURN = 110;

/** Units a second, at its slowest: over the top of a leap. It is faster the steeper it goes. */
const SPEED = 330;
/** Seconds of still water between two goes. */
const REST_S = 1.1;
/** The line it leaves behind, as three lengths laid over each other: the longest is the faintest. */
const WAKE = [
  { length: 190, opacity: 0.14 },
  { length: 110, opacity: 0.3 },
  { length: 50, opacity: 0.6 },
];
/** How far under the water it shows, and over how many units it fades at the surface and at the end. */
const UNDER = 0.32;
const FADE = 14;
const LEAVE = 90;
/** How far past the edge of what is seen it starts and ends, so it is never cut off while it shows. */
const MARGIN = 60;
/** The directions the drops fly in, in degrees up from the water. */
const SPRAY = [28, 59, 90, 121, 152];

type Splash = { id: number; x: number; big: boolean };

export function Dive() {
  const [splashes, setSplashes] = useState<Splash[]>([]);
  const way = useRef<SVGPathElement>(null);
  const diver = useRef<SVGGElement>(null);
  const wake = useRef<SVGGElement>(null);
  const nextId = useRef(1);

  const splash = useCallback((x: number, big: boolean) => {
    const id = nextId.current++;
    // The few newest are kept: an older one has finished and shows nothing.
    setSplashes((splashes) => [...splashes.slice(-7), { id, x, big }]);
  }, []);

  useEffect(() => {
    const path = way.current;
    const body = diver.current;
    const lines = wake.current;
    if (!path || !body || !lines) return;
    const total = path.getTotalLength();

    /** Puts the pointer, and the line behind it, where it is after `pos` units of the way. */
    const place = (pos: number) => {
      const at = path.getPointAtLength(pos);
      const ahead = path.getPointAtLength(Math.min(pos + 1, total));
      const before = path.getPointAtLength(Math.max(pos - 1, 0));
      const turn = (Math.atan2(ahead.y - before.y, ahead.x - before.x) * 180) / Math.PI;
      body.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${turn})`);
      // Under the water it is seen through it, and at the end of the way it is gone.
      const depth = Math.min(Math.max((at.y - WATER + FADE / 2) / FADE, 0), 1);
      const left = Math.min((total - pos) / LEAVE, 1);
      body.setAttribute("opacity", String((1 - depth * (1 - UNDER)) * left));
      lines.setAttribute("opacity", String(left));
      WAKE.forEach(({ length }, n) => {
        const line = lines.children[n];
        line.setAttribute("stroke-dasharray", `${length} ${total + length}`);
        line.setAttribute("stroke-dashoffset", String(length - pos));
      });
      return { at, steep: Math.abs(ahead.y - before.y) / 2 };
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Still: over the top of the second leap.
      place(total * 0.47);
      return;
    }

    /** How far along the way it is when it is `x` across. It only ever goes to the right. */
    const lengthAt = (x: number) => {
      let [near, far] = [0, total];
      for (let step = 0; step < 20; step++) {
        const middle = (near + far) / 2;
        if (path.getPointAtLength(middle).x < x) near = middle;
        else far = middle;
      }
      return near;
    };

    /**
     * The part of the way that can be seen. A narrow page shows only the middle of the picture,
     * and going the whole way there would leave the water empty most of the time.
     */
    const seen = () => {
      const picture = path.ownerSVGElement;
      const onPage = picture?.getScreenCTM();
      if (!picture || !onPage) return [0, total];
      const box = picture.getBoundingClientRect();
      const across = (pagePixel: number) => (pagePixel - onPage.e) / onPage.a;
      return [lengthAt(across(box.left) - MARGIN), lengthAt(across(box.right) + MARGIN)];
    };

    let frame = 0;
    let last = 0;
    let [pos, end] = seen();
    let rest = 0;
    // At the start of the whole way it is just under the water, so coming out of it is the first splash.
    let wasUnder = pos === 0 || path.getPointAtLength(pos).y > WATER;

    const tick = (now: number) => {
      // A tab that was away comes back with one long frame: it is cut short.
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      if (rest > 0) {
        rest -= dt;
        if (rest <= 0) {
          [pos, end] = seen();
          wasUnder = pos === 0 || path.getPointAtLength(pos).y > WATER;
        }
      } else {
        const { at, steep } = place(pos);
        const under = at.y > WATER;
        if (under !== wasUnder) splash(at.x, under);
        wasUnder = under;
        pos += SPEED * (0.75 + 0.75 * steep) * dt;
        if (pos >= end) {
          rest = REST_S;
          body.setAttribute("opacity", "0");
          lines.setAttribute("opacity", "0");
        }
      }
      frame = requestAnimationFrame(tick);
    };

    // It only moves while it can be seen.
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
    watch.observe(path);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [splash]);

  /** Something lands in the water where the visitor pressed. */
  const throwIn = (event: React.PointerEvent<SVGSVGElement>) => {
    const toPicture = event.currentTarget.getScreenCTM()?.inverse();
    if (toPicture) splash(new DOMPoint(event.clientX, event.clientY).matrixTransform(toPicture).x, true);
  };

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" onPointerDown={throwIn} className="block h-48 w-full touch-manipulation sm:h-64">
      <defs>
        <linearGradient id="dive-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0.13" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
        <clipPath id="dive-above">
          <rect x={-WIDTH} y={-HEIGHT} width={WIDTH * 3} height={HEIGHT + WATER} />
        </clipPath>
        <clipPath id="dive-below">
          <rect x={-WIDTH} y={WATER} width={WIDTH * 3} height={HEIGHT} />
        </clipPath>
      </defs>

      {/* The water, and its surface. Both go on past the picture's edges, for a wide page. */}
      <rect x={-WIDTH} y={WATER} width={WIDTH * 3} height={HEIGHT} fill="url(#dive-water)" />
      <line x1={-WIDTH} y1={WATER} x2={WIDTH * 2} y2={WATER} stroke="var(--primary)" strokeOpacity="0.28" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />

      {/* The way is never drawn whole: it is only measured. */}
      <path ref={way} d={WAY} fill="none" />

      {/* The line behind the pointer: clear in the air, faint in the water. */}
      <g ref={wake} fill="none" stroke="var(--primary)" strokeWidth="3.5" strokeLinecap="round" opacity="0">
        {WAKE.map(({ length, opacity }) => (
          <g key={length} opacity={opacity}>
            <path d={WAY} clipPath="url(#dive-above)" />
            <path d={WAY} clipPath="url(#dive-below)" opacity={UNDER} />
          </g>
        ))}
      </g>

      {splashes.map(({ id, x, big }) => (
        <g key={id} fill="none" stroke="var(--primary)" strokeLinecap="round">
          {SPRAY.map((degrees) => {
            const turn = (degrees * Math.PI) / 180;
            const [near, far] = big ? [13, 38] : [9, 22];
            const point = (reach: number) => `${x + Math.cos(turn) * reach} ${WATER - Math.sin(turn) * reach}`;
            return <path key={degrees} d={`M${point(near)}L${point(far)}`} pathLength={1} strokeWidth={big ? 3.5 : 2.5} className="dive-spray" />;
          })}
          {[0, 1].map((ring) => (
            <ellipse key={ring} cx={x} cy={WATER} rx={big ? 16 : 10} ry={big ? 3.5 : 2.2} strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="dive-ring" style={{ animationDelay: `${ring * 190}ms` }} />
          ))}
        </g>
      ))}

      <g ref={diver} opacity="0">
        <path d={POINTER} fill="var(--primary)" stroke="var(--sheet)" strokeWidth="1.2" strokeLinejoin="round" transform={`scale(2) rotate(${TIP_TURN}) translate(-15.5 -15.6)`} />
      </g>
    </svg>
  );
}
