import type { CSSProperties } from "react";
import { DM_Sans, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { cn } from "@/lib/utils";

import styles from "./landing.module.css";

const display = Space_Grotesk({
  variable: "--font-landing-display",
  subsets: ["latin"],
});

const body = DM_Sans({
  variable: "--font-landing-body",
  subsets: ["latin"],
});

/**
 * Landing (`/`) — a real entry page, not a redirector.
 *
 * Signed-in users still go straight to /dashboard. A signed-out visitor gets
 * this, and its job is to explain what the product does before asking for an
 * account. The route is public in proxy.ts, so this renders without a session.
 *
 * There is deliberately no club directory here. An attendee never needs one:
 * they arrive by scanning the QR on the slide or opening a link an officer sent,
 * both of which land directly on `/[orgSlug]/checkin`. A searchable list of every
 * org was answering a question nobody standing in a hallway actually has, and it
 * put a public roster of clubs on the front door for no one's benefit.
 *
 * The look follows ACM's public sites rather than the product console, so its
 * palette and type live in landing.module.css instead of the global tokens.
 *
 * No data is read, so this is a plain server component.
 */

const HOW_IT_WORKS = [
  {
    title: "An officer opens the meeting",
    body: "They set the time and place, and optionally a password, a location lock, and any questions they want answered at the door.",
  },
  {
    title: "You scan the QR on the slide",
    body: "Guests give an email, with no account and no app. Members who are signed in just tap once and they're in.",
  },
  {
    title: "Attendance counts toward membership",
    body: "Hit your club's threshold and you become a member automatically. Your progress lives on the Stats page.",
  },
];

const ATTENDEE_POINTS = [
  {
    title: "No account required",
    body: "An email is enough. First-timers add a name and grad year once, and never again.",
  },
  {
    title: "One tap once you're known",
    body: "Signed-in members see their name, the meeting, and a single button.",
  },
  {
    title: "Your record follows you",
    body: "Every club you check into shows up on one dashboard, with attendance and membership progress per term.",
  },
];

const OFFICER_POINTS = [
  {
    title: "Live roster as people arrive",
    body: "Check-ins stream in with names and timestamps. Export the whole thing to CSV before the meeting ends.",
  },
  {
    title: "Ask anything at the door",
    body: "Build a form from six question types: short and long text, multiple choice, checkboxes, dropdown, and a 1 to 5 scale.",
  },
  {
    title: "Keep it to the room",
    body: "Optional meeting password and a location lock with a radius you set. Officer-only meetings stay off the member list.",
  },
  {
    title: "Know who changed what",
    body: "An audit log records who opened a meeting, edited a geofence, or changed someone's role.",
  },
];

/** Sample roster for the preview panel. */
const SAMPLE_ROSTER = [
  { name: "Priya Raman", time: "6:04:12 PM" },
  { name: "Jordan Reyes", time: "6:04:09 PM" },
  { name: "Alex Ntim", time: "6:04:01 PM" },
];

type Point = [x: number, y: number];

/**
 * Lines fish up in three lanes along one stroke of the check mark, heading from
 * `from` to `to`. Coordinates are in a 100 x 74 box, matching `.school`.
 */
function stroke(from: Point, to: Point, perLane: number) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI;

  return [-5, 0, 5].flatMap((across) =>
    Array.from({ length: perLane }, (_, i) => {
      const along = (i + 0.5) / perLane;
      return {
        x: from[0] + dx * along - (dy / length) * across,
        y: from[1] + dy * along + (dx / length) * across,
        turn,
      };
    }),
  );
}

const SCHOOL = [
  // The short stroke stops before the corner, which the long one fills.
  ...stroke([13.4, 35.4], [30.7, 52.7], 3),
  ...stroke([32.5, 61.5], [84.1, 9.9], 9),
];

function Fish({ style }: { style?: CSSProperties }) {
  return <span aria-hidden="true" className={styles.fish} style={style} />;
}

/** A few loose fish drifting on the hero's current. */
function Shoal({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={cn(styles.shoal, className)}>
      <Fish style={{ left: 0, top: 0, rotate: "12deg" }} />
      <Fish style={{ left: 34, top: 12, rotate: "4deg" }} />
      <Fish style={{ left: 12, top: 30, rotate: "18deg" }} />
      <Fish style={{ left: 58, top: 34, rotate: "8deg" }} />
    </div>
  );
}

/** The blurred ribbon behind the hero. */
function Current() {
  return (
    <svg
      aria-hidden="true"
      className={styles.current}
      viewBox="0 0 1440 960"
      preserveAspectRatio="xMidYMin slice"
      fill="none"
    >
      <defs>
        <linearGradient
          id="current-ink"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="1440"
          y2="0"
        >
          <stop stopColor="var(--sky)" />
          <stop offset="0.4" stopColor="#a9b4fb" />
          <stop offset="0.72" stopColor="var(--lavender)" />
          <stop offset="1" stopColor="var(--orchid)" />
        </linearGradient>
        <filter
          id="current-blur"
          filterUnits="userSpaceOnUse"
          x="-400"
          y="-100"
          width="2240"
          height="1200"
        >
          <feGaussianBlur stdDeviation="38" />
        </filter>
      </defs>
      <path
        d="M-160 560C80 300 330 330 540 560S900 800 1120 620S1420 420 1620 400"
        stroke="url(#current-ink)"
        strokeWidth="250"
        filter="url(#current-blur)"
      />
    </svg>
  );
}

/**
 * The product in one picture: every check-in is a fish, and the school settles
 * into the check mark from the app icon as the panel scrolls into view.
 */
function Room() {
  return (
    <div className={styles.room}>
      <h2 className={styles.roomCopy}>Watch the room fill up.</h2>

      <div aria-hidden="true" className={styles.school}>
        {SCHOOL.map((fish, i) => (
          <span
            key={i}
            className={styles.swimmer}
            style={
              {
                left: `${fish.x.toFixed(2)}%`,
                top: `${((fish.y / 74) * 100).toFixed(2)}%`,
                "--turn": `${fish.turn.toFixed(1)}deg`,
                // Scattered but fixed, so every render matches.
                "--from-x": `${((i * 47) % 260) - 170}px`,
                "--from-y": `${((i * 83) % 240) - 90}px`,
                "--from-turn": `${((i * 31) % 90) - 45}deg`,
              } as CSSProperties
            }
          >
            <Fish />
          </span>
        ))}
      </div>

      <div className={styles.roster}>
        <div className={styles.rosterHead}>
          <span className={styles.rosterTitle}>General Body #4</span>
          <span className={styles.rosterMeta}>Example meeting</span>
        </div>
        <p className={styles.rosterMeta}>Thu 6:00 PM, CSE E220</p>
        <ul>
          {SAMPLE_ROSTER.map((person) => (
            <li key={person.name}>
              <Fish />
              <span>{person.name}</span>
              <span className={cn(styles.rosterMeta, "tabular-nums")}>
                {person.time}
              </span>
            </li>
          ))}
        </ul>
        <div className={styles.rosterTotal}>
          <span>Checked in tonight</span>
          <strong>{SCHOOL.length}</strong>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  return (
    <div
      className={cn(styles.page, display.variable, body.variable)}
      style={{ "--fish": "url(/acm-logo.png)" } as CSSProperties}
    >
      <header className={cn(styles.wrap, styles.header)}>
        <span className={styles.brand}>
          <Fish />
          ACM Check-In
        </span>
        <nav className={styles.nav} aria-label="Account">
          <Link href="/sign-in" className={styles.navLink}>
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className={cn(
              styles.button,
              styles.small,
              styles.light,
              styles.navButton,
            )}
          >
            Sign up
          </Link>
        </nav>
      </header>

      <main>
        <div className={styles.hero}>
          <Current />
          <Shoal className={styles.shoalA} />
          <Shoal className={styles.shoalB} />
          <Shoal className={styles.shoalC} />

          <div className={styles.wrap}>
            <section className={styles.pitch}>
              <h1>Fifteen seconds at the door.</h1>
              <p className={styles.lede}>
                Guests check in with an email and no account. Officers get the
                roster, the answers and the CSV before the meeting ends.
              </p>
              <div className={styles.actions}>
                <Link
                  href="/sign-up"
                  className={cn(styles.button, styles.dark)}
                >
                  Create an account
                </Link>
                <Link
                  href="/sign-in"
                  className={cn(styles.button, styles.light)}
                >
                  Sign in
                </Link>
              </div>
              <p className={styles.aside}>
                At a meeting right now? Just scan the QR on the slide.
              </p>
            </section>

            <Room />
          </div>
        </div>

        <section className={styles.steps}>
          <div className={styles.wrap}>
            <h2>How it works</h2>
            <svg
              aria-hidden="true"
              className={styles.wave}
              viewBox="0 0 1200 30"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d={`M0 15${"q16.67 -12 33.33 0t33.33 0".repeat(18)}`}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <ol>
              {HOW_IT_WORKS.map((step) => (
                <li key={step.title}>
                  <Fish />
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={cn(styles.wrap, styles.attendees)}>
          <h2>Check in and get on with the meeting</h2>
          <ul className={styles.rows}>
            {ATTENDEE_POINTS.map((point) => (
              <li key={point.title}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.wrap}>
          <div className={styles.officers}>
            <h2>Officers run the room and keep the record</h2>
            <ul>
              {OFFICER_POINTS.map((point) => (
                <li key={point.title}>
                  <h3>{point.title}</h3>
                  <p>{point.body}</p>
                </li>
              ))}
            </ul>
            <div className={styles.start}>
              <p>
                <strong>Run a club?</strong>
                Create an account, and an admin will set your org up with your
                own check-in link, branding and officer roles.
              </p>
              <Link href="/sign-up" className={cn(styles.button, styles.light)}>
                Create an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={cn(styles.wrap, styles.footer)}>
        <span>Built by the ACM at UF design team</span>
        <nav aria-label="Footer">
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create an account</Link>
        </nav>
      </footer>
    </div>
  );
}
