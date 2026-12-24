import { Anybody, DM_Sans } from "next/font/google";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import QRCode from "qrcode";

import DoorRules from "@/app/components/landing/door-rules";
import FifteenSeconds from "@/app/components/landing/fifteen-seconds";
import styles from "@/app/components/landing/landing.module.css";
import Responses from "@/app/components/landing/responses";
import { cn } from "@/lib/utils";

const display = Anybody({
  variable: "--font-landing-display",
  subsets: ["latin"],
  axes: ["wdth"],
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
 * The look is its own thing rather than the product console's, so its palette
 * and type live in components/landing instead of the global tokens.
 */

/** A real code for this deployment's sign-up page, as its dark modules. */
async function signUpCode() {
  const requested = await headers();
  const host = requested.get("host") ?? "localhost:3000";
  const protocol = requested.get("x-forwarded-proto") ?? "https";
  const { modules } = QRCode.create(`${protocol}://${host}/sign-up`, {
    errorCorrectionLevel: "M",
  });
  const dark: number[] = [];
  modules.data.forEach((on, i) => {
    if (on) dark.push(i);
  });
  return { size: modules.size, modules: dark };
}

export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  const code = await signUpCode();

  return (
    <main className={cn(styles.page, display.variable, body.variable)}>
      <FifteenSeconds {...code} />

      <Responses />

      <section className={styles.rulesBand}>
        <h2>You decide who gets in.</h2>
        <p className={styles.intro}>
          Every meeting has its own door. Flip a rule and see what happens to
          three people with the same link.
        </p>
        <DoorRules />
      </section>

      <section className={styles.membership}>
        <h2>Show up enough and you&apos;re a member.</h2>
        <div aria-hidden="true" className={styles.tally}>
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className={styles.fish} />
          ))}
        </div>
        <p className={styles.intro}>
          Your club picks the number. We do the counting, so nobody has to email
          an officer to ask how many they&apos;re missing.
        </p>
        <ul className={styles.facts}>
          <li>
            Members can see every club they&apos;ve checked into in one place.
          </li>
          <li>
            Officers can ask questions at check-in, from T-shirt size to
            feedback.
          </li>
          <li>
            An audit log keeps track of who opened, edited or changed what.
          </li>
        </ul>
      </section>

      <section className={styles.closing}>
        <h2>Your next meeting has a door.</h2>
        <p className={styles.intro}>
          Create an account, and an admin will set your club up with its own
          check-in link, colors and officer roles.
        </p>
        <Link href="/sign-up" className={styles.button}>
          Create an account
        </Link>
        <footer className={styles.footer}>
          <span>Built by the ACM at UF design team</span>
          <Link href="/sign-in">Sign in</Link>
        </footer>
      </section>
    </main>
  );
}
