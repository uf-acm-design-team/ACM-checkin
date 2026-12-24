"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import {
  clamp01,
  clockAt,
  spread,
  stepAt,
  swimBetween,
  swimsAt,
  type Spot,
} from "@/lib/landing-school";
import { cn } from "@/lib/utils";

import styles from "./landing.module.css";

const NAVY = "#0b1236";
const SCHOOL_COLOURS = ["#ffffff", "#ffffff", "#becffe", "#dbe5ff", "#f3c9a6"];

const STEPS = [
  {
    title: "Scan the code.",
    body: "It's on the slide. Your camera is all you need, so nobody has to download an app in a hallway.",
  },
  {
    title: "Type your email.",
    body: "First time here? Add your name and grad year. We won't ask again.",
  },
  {
    title: "You're in.",
    body: "Your name is already on the officer's screen. Go find a seat.",
  },
];

/** Points spread over whatever `paint` fills, in a unit square. */
function sample(
  paint: (ctx: CanvasRenderingContext2D, size: number) => void,
  count: number,
  angleAt: (x: number, y: number) => number,
): Spot[] {
  const size = 240;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  paint(ctx, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // Tighten a staggered grid until the shape holds at least one spot per fish.
  let spots: Spot[] = [];
  for (let gap = 20; gap > 3 && spots.length < count; gap -= 0.25) {
    spots = [];
    let row = 0;
    for (let y = gap / 2; y < size; y += gap * 0.62, row++) {
      for (let x = row % 2 ? gap : gap / 2; x < size; x += gap) {
        if (data[(Math.floor(y) * size + Math.floor(x)) * 4 + 3] > 128) {
          const [u, v] = [x / size, y / size];
          spots.push({ x: u, y: v, angle: angleAt(u, v) });
        }
      }
    }
  }
  return spread(spots, count);
}

function paintAt(ctx: CanvasRenderingContext2D, size: number) {
  ctx.font = `700 ${size * 1.02}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const box = ctx.measureText("@");
  const middle =
    (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  ctx.fillText("@", size / 2, size / 2 + middle);
}

function paintCheck(ctx: CanvasRenderingContext2D, size: number) {
  ctx.lineWidth = size * 0.27;
  ctx.beginPath();
  ctx.moveTo(size * 0.1, size * 0.47);
  ctx.lineTo(size * 0.37, size * 0.74);
  ctx.lineTo(size * 0.9, size * 0.21);
  ctx.stroke();
}

/** The logo file, tinted. Canvas can't recolour an image as it draws it. */
function tint(image: HTMLImageElement, colour: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 194;
  canvas.height = 83;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

/**
 * The hero: a working QR code that becomes the check-in it starts.
 *
 * Scrolling runs a fifteen second clock while the code's squares turn into
 * fish, swim into an @, then settle into the check mark. The server renders the
 * whole story as ordinary stacked content, and people who prefer reduced motion
 * keep that version with the finished check mark.
 */
export default function FifteenSeconds({
  size,
  modules,
}: {
  /** Modules along one side of the code. */
  size: number;
  /** Indexes of the dark modules, row by row. */
  modules: number[];
}) {
  const storyRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const codeRef = useRef<SVGSVGElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const story = storyRef.current;
    const canvas = canvasRef.current;
    const code = codeRef.current;
    const ctx = canvas?.getContext("2d");
    if (!story || !canvas || !code || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const count = modules.length;
    const centreAngle = (x: number, y: number) =>
      Math.atan2(y - 0.5, x - 0.5) + Math.PI / 2;
    const atSpots = sample(paintAt, count, centreAngle);
    const checkSpots = sample(paintCheck, count, (x) =>
      x > 0.37 ? -Math.PI / 4 : Math.PI / 4,
    );

    let sprites: HTMLCanvasElement[] = [];
    let codeSpots: Spot[] = [];
    let cell = 0;
    let area = { x: 0, y: 0, size: 0 };
    let frame = 0;
    let visible = true;
    let step = -1;

    const measure = () => {
      const box = canvas.getBoundingClientRect();
      const codeBox = code.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      // The white margin is a border, so the modules start inside it.
      const margin = parseFloat(getComputedStyle(code).borderLeftWidth);
      const left = codeBox.left - box.left + margin;
      const top = codeBox.top - box.top + margin;
      cell = (codeBox.width - margin * 2) / size;
      codeSpots = modules.map((index) => ({
        x: left + ((index % size) + 0.5) * cell,
        y: top + (Math.floor(index / size) + 0.5) * cell,
        angle: 0,
      }));

      if (!reduced.matches && window.innerWidth >= 900) {
        area = { x: left, y: top, size: cell * size };
      } else {
        // Stacked layout: centred, along the bottom under the words.
        const room = reduced.matches ? box.height : box.height * 0.5;
        const side = Math.min(box.width - 40, room);
        area = {
          x: (box.width - side) / 2,
          y: reduced.matches ? 0 : box.height - side - 24,
          size: side,
        };
      }
    };

    const place = (spot: Spot): Spot => ({
      x: area.x + spot.x * area.size,
      y: area.y + spot.y * area.size,
      angle: spot.angle,
    });

    const draw = (progress: number, time: number) => {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      if (!sprites.length || progress <= 0.08) return;

      for (let i = 0; i < count; i++) {
        // A fixed shuffle, so neighbours don't all leave together.
        const noise = ((i * 7919) % 101) / 100;
        const [toAt, toCheck] = swimsAt(progress, noise);
        const bend = (noise - 0.5) * 1.1;
        const spot =
          toCheck > 0
            ? swimBetween(
                place(atSpots[i]),
                place(checkSpots[i]),
                toCheck,
                bend,
              )
            : swimBetween(codeSpots[i], place(atSpots[i]), toAt, bend);

        const fish = clamp01(toAt * 5);
        const length = area.size * (0.054 - toCheck * 0.006);
        const sway = reduced.matches ? 0 : Math.sin(time / 420 + i) * fish;
        ctx.save();
        ctx.translate(spot.x, spot.y + sway * 1.6);
        if (fish < 1) {
          const side = cell * 1.04 * (1 - fish * 0.6);
          ctx.globalAlpha = 1 - fish;
          ctx.fillStyle = NAVY;
          ctx.fillRect(-side / 2, -side / 2, side, side);
        }
        if (fish > 0) {
          ctx.rotate(spot.angle + sway * 0.07);
          ctx.scale(-1, 1); // the logo faces left
          const height = length * (333 / 776);
          const paint = (sprite: HTMLCanvasElement, alpha: number) => {
            if (alpha <= 0) return;
            ctx.globalAlpha = alpha;
            ctx.drawImage(sprite, -length / 2, -height / 2, length, height);
          };
          paint(sprites[0], fish * (1 - toCheck));
          paint(sprites[1 + (i % SCHOOL_COLOURS.length)], toCheck);
        }
        ctx.restore();
      }
    };

    const tick = (time: number) => {
      const range = story.offsetHeight - window.innerHeight;
      const progress = clamp01(-story.getBoundingClientRect().top / range);
      const next = stepAt(progress);
      if (next !== step) {
        step = next;
        story.dataset.step = String(step);
      }
      story.toggleAttribute("data-swimming", progress > 0.08);
      if (clockRef.current) clockRef.current.textContent = clockAt(progress);
      draw(progress, time);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };

    const start = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      story.toggleAttribute("data-live", !reduced.matches);
      story.toggleAttribute("data-still", reduced.matches);
      if (reduced.matches) {
        story.removeAttribute("data-swimming");
        story.removeAttribute("data-step");
        step = -1;
      }
      measure();
      if (reduced.matches) draw(1, 0);
      else if (visible) frame = requestAnimationFrame(tick);
    };

    const logo = new Image();
    logo.onload = () => {
      sprites = [NAVY, ...SCHOOL_COLOURS].map((colour) => tint(logo, colour));
      start();
    };
    logo.src = "/acm-logo.png";

    const resized = new ResizeObserver(() => sprites.length && start());
    resized.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame && sprites.length) start();
    });
    seen.observe(story);
    reduced.addEventListener("change", start);

    return () => {
      logo.onload = null;
      cancelAnimationFrame(frame);
      resized.disconnect();
      seen.disconnect();
      reduced.removeEventListener("change", start);
    };
  }, [modules, size]);

  return (
    <section ref={storyRef} className={styles.story}>
      <div className={styles.stage}>
        <header className={styles.header}>
          <span className={styles.brand}>
            <span aria-hidden="true" className={styles.fish} />
            ACM Check-In
          </span>
          <Link href="/sign-in">Sign in</Link>
        </header>

        <div className={styles.words}>
          <div className={styles.opening}>
            <h1 className={styles.poster}>
              <span>Fifteen </span>
              <span>seconds </span>
              <span>at the door.</span>
            </h1>
            <p>
              Attendance for student clubs. People scan in as they walk in, and
              you get a real list of who came.
            </p>
            <Link href="/sign-up" className={styles.button}>
              Create an account
            </Link>
          </div>

          <ol className={styles.steps}>
            {STEPS.map((item) => (
              <li key={item.title}>
                <h2>{item.title}</h2>
                <p>{item.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <figure className={styles.code}>
          <svg
            ref={codeRef}
            role="img"
            aria-label="QR code that opens the sign-up page"
            viewBox={`0 0 ${size} ${size}`}
            shapeRendering="crispEdges"
          >
            <path
              fill={NAVY}
              d={modules
                .map((i) => `M${i % size} ${Math.floor(i / size)}h1v1h-1z`)
                .join("")}
            />
          </svg>
          <figcaption>
            Go on, scan it. It opens sign-up on your phone.
          </figcaption>
        </figure>

        <p aria-hidden="true" className={cn(styles.clock, "tabular-nums")}>
          <span ref={clockRef}>6:04:00</span>
        </p>

        <canvas ref={canvasRef} aria-hidden="true" className={styles.school} />
      </div>
    </section>
  );
}
