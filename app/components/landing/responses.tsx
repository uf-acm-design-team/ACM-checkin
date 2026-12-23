import styles from "./landing.module.css";

/** What a sign-in form leaves you with, next to the roster for the same night. */
const RESPONSES = [
  ["6:04:01 PM", "Alex Ntim", "alex.n@ufl.edu", false],
  ["6:04:09 PM", "jordan", "Jordan.R@ufl.edu", false],
  ["6:04:31 PM", "Jordan Reyes", "jordan.r@ufl.edu", true],
  ["6:05:02 PM", "priya r.", "", true],
  ["6:05:20 PM", "asdf", "asdf", true],
  ["6:06:47 PM", "Priya Raman", "priya.r@ufl.edu", false],
  ["11:52:10 PM", "Sam O", "sam.o@ufl.edu", true],
] as const;

const ROSTER = [
  ["Priya Raman", "Member, 6:04:12 PM"],
  ["Jordan Reyes", "Guest, 6:04:09 PM"],
  ["Alex Ntim", "Member, 6:04:01 PM"],
];

export default function Responses() {
  return (
    <section className={styles.responses}>
      <h2>Seven responses. Three people.</h2>
      <p className={styles.intro}>
        You know this spreadsheet. Someone submitted the form twice, someone
        skipped the email, and someone filled it out at 11:52 from home. Now you
        get to sort it out.
      </p>
      <div className={styles.compare}>
        <figure className={styles.grid}>
          <figcaption>Meeting 4 sign-in (Responses)</figcaption>
          <table>
            <thead>
              <tr aria-hidden="true">
                <td />
                <td>A</td>
                <td>B</td>
                <td>C</td>
              </tr>
              <tr>
                <td aria-hidden="true">1</td>
                <th scope="col">Timestamp</th>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
              </tr>
            </thead>
            <tbody>
              {RESPONSES.map(([time, name, email, junk], i) => (
                <tr key={time} data-junk={junk}>
                  <td aria-hidden="true">{i + 2}</td>
                  <td>
                    {time.slice(0, -3)}
                    <span className={styles.pm}> PM</span>
                  </td>
                  <td>{name}</td>
                  <td>{email}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div aria-hidden="true" className={styles.tabs}>
            <span>Form Responses 1</span>
            <span>Copy of Sheet1</span>
            <span>FINAL</span>
          </div>
        </figure>
        <div className={styles.roster}>
          <h3>Same meeting, checked in here</h3>
          <ul>
            {ROSTER.map(([name, detail]) => (
              <li key={name}>
                <strong>{name}</strong>
                {detail}
              </li>
            ))}
          </ul>
          <p>
            Everyone counts once, and check-in stops when you close the meeting.
          </p>
        </div>
      </div>
      <p className={styles.fine}>
        Made-up names, familiar mess. If you still want a spreadsheet, download
        the list as a CSV.
      </p>
    </section>
  );
}
