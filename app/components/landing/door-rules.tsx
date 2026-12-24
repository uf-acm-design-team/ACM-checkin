"use client";

import { useState } from "react";

import styles from "./landing.module.css";

type Rule = "password" | "location" | "officers";

const RULES: { key: Rule; label: string; hint: string }[] = [
  {
    key: "password",
    label: "Password",
    hint: "Say it out loud or put it on the slide.",
  },
  {
    key: "location",
    label: "Location lock",
    hint: "Drop a pin and pick a radius.",
  },
  {
    key: "officers",
    label: "Officers only",
    hint: "Keeps it off everyone else's list.",
  },
];

type Verdict = { allowed: boolean; text: string };

/** Three people try the same link. What happens depends on the rules. */
function verdicts(
  on: Record<Rule, boolean>,
): (Verdict & { who: string; where: string })[] {
  const hidden: Verdict = { allowed: false, text: "Doesn't see this meeting" };
  return [
    {
      who: "Priya, president",
      where: "Front row",
      allowed: true,
      text: "Checked in",
    },
    {
      who: "Jordan, first meeting",
      where: "By the pizza",
      ...(on.officers
        ? hidden
        : {
            allowed: true,
            text: on.password ? "Heard the password, checked in" : "Checked in",
          }),
    },
    {
      who: "Alex, has the link",
      where: "Still in bed",
      ...(on.officers
        ? hidden
        : on.location
          ? { allowed: false, text: "Too far away" }
          : {
              allowed: true,
              text: on.password
                ? "Got the password by text, checked in"
                : "Checked in. From bed.",
            }),
    },
  ];
}

export default function DoorRules() {
  const [on, setOn] = useState<Record<Rule, boolean>>({
    password: true,
    location: false,
    officers: false,
  });

  return (
    <div className={styles.door}>
      <fieldset className={styles.rules}>
        <legend>Try the rules</legend>
        {RULES.map((rule) => (
          <label key={rule.key}>
            <input
              type="checkbox"
              role="switch"
              checked={on[rule.key]}
              onChange={(e) => setOn({ ...on, [rule.key]: e.target.checked })}
            />
            <span>
              <strong>{rule.label}</strong>
              {rule.hint}
            </span>
          </label>
        ))}
      </fieldset>

      <ul className={styles.queue} aria-live="polite">
        {verdicts(on).map((person) => (
          <li key={person.who} data-allowed={person.allowed}>
            <span aria-hidden="true" className={styles.fish} />
            <span>
              <strong>{person.who}</strong>
              {person.where}
            </span>
            <em>{person.text}</em>
          </li>
        ))}
      </ul>
    </div>
  );
}
