import { describe, it, expect } from "vitest";
import {
  buildAttendanceCsv,
  attendanceFilename,
  buildAnalyticsCsv,
  analyticsFilename,
  type AttendanceRow,
} from "./attendance-csv";
import type { FormSchema } from "./form-schema";
import type { AttendanceRecord, RetentionRecord } from "./analytics-data";

const row = (over: Partial<AttendanceRow> = {}): AttendanceRow => ({
  first_name: "Alice",
  last_name: "Nguyen",
  email: "alice@ufl.edu",
  grad_year: "2027",
  checked_in_at: "2026-08-15T18:00:00.000Z",
  answers: {},
  ...over,
});

const schema: FormSchema = [
  { id: "q_a", type: "short_text", label: "Source", required: false },
  { id: "q_b", type: "checkboxes", label: "Goals", required: false, options: ["X", "Y"] },
];

describe("buildAttendanceCsv", () => {
  it("appends one column per question, in schema order", () => {
    const [header] = buildAttendanceCsv([], schema).split("\n");
    expect(header).toBe('"Name","Email","Grad Year","Checked In At","Source","Goals"');
  });

  it("looks answers up by question id, not position", () => {
    const csv = buildAttendanceCsv(
      [row({ answers: { q_b: ["X", "Y"], q_a: "Instagram" } })],
      schema,
    );
    expect(csv).toContain('"Instagram","X; Y"');
  });

  it("leaves an unanswered question blank", () => {
    const csv = buildAttendanceCsv([row({ answers: { q_a: "Only this" } })], schema);
    expect(csv.split("\n")[1]).toContain('"Only this",""');
  });

  it("labels an untitled question rather than emitting an empty header", () => {
    const csv = buildAttendanceCsv([], [
      { id: "q_x", type: "short_text", label: "  ", required: false },
    ]);
    expect(csv).toContain('"Untitled question"');
  });

  it("escapes embedded quotes by doubling them", () => {
    const csv = buildAttendanceCsv([row({ answers: { q_a: 'He said "hi"' } })], schema);
    expect(csv).toContain('"He said ""hi"""');
  });

  it("keeps a comma-containing answer inside one field", () => {
    const csv = buildAttendanceCsv([row({ answers: { q_a: "a,b" } })], schema);
    expect(csv.split("\n")[1]).toContain('"a,b"');
  });

  it("defuses formula injection in attacker-supplied answers", () => {
    // Guest check-in is public, so answers are untrusted by design: a leading
    // =, +, - or @ would otherwise execute when an officer opens the export.
    for (const payload of ["=HYPERLINK(1)", "+1+1", "-1", "@SUM(A1)"]) {
      const csv = buildAttendanceCsv([row({ answers: { q_a: payload } })], schema);
      expect(csv).toContain(`"'${payload}"`);
    }
  });

  it("leaves ordinary text unprefixed", () => {
    const csv = buildAttendanceCsv([row({ answers: { q_a: "Instagram" } })], schema);
    expect(csv).toContain('"Instagram"');
    expect(csv).not.toContain(`"'Instagram"`);
  });

  it("emits a header even with no rows", () => {
    expect(buildAttendanceCsv([], schema).split("\n")).toHaveLength(1);
  });
});

describe("attendanceFilename", () => {
  it("replaces spaces and strips punctuation", () => {
    expect(attendanceFilename("ACM Workshop #2")).toBe("ACM_Workshop_2_attendance.csv");
  });

  it("falls back when the title has nothing usable", () => {
    expect(attendanceFilename("///")).toBe("meeting_attendance.csv");
  });
});

const analyticsRow = (
  over: Partial<AttendanceRecord> = {},
): AttendanceRecord => ({
  meeting_id: "meeting-1",
  title: "ACM Workshop",
  start_time: "2026-11-10T18:00:00.000Z",
  total: 20,
  members: 15,
  guests: 5,
  ...over,
});

const retentionRow = (
  over: Partial<RetentionRecord> = {},
): RetentionRecord => ({
  meeting_id: "meeting-1",
  meeting_title: "ACM Workshop",
  meeting_start_time: "2026-11-10T18:00:00.000Z",
  first_time: 8,
  returning: 12,
  total: 20,
  ...over,
});

describe("buildAnalyticsCsv", () => {
  it("includes all analytics column headers", () => {
    expect(buildAnalyticsCsv([], [])).toBe(
      '"Meeting","Date","Total","Members","Guests","New","Returning"',
    );
  });

  it("exports attendance and retention metrics", () => {
    const csv = buildAnalyticsCsv(
      [analyticsRow()],
      [retentionRow()],
    );

    expect(csv.split("\n")[1]).toBe(
      '"ACM Workshop","2026-11-10","20","15","5","8","12"',
    );
  });

  it("matches retention records by meeting ID", () => {
    const csv = buildAnalyticsCsv(
      [analyticsRow()],
      [
        retentionRow({
          meeting_id: "meeting-2",
          first_time: 3,
          returning: 17,
        }),
        retentionRow(),
      ],
    );

    expect(csv.split("\n")[1]).toContain('"8","12"');
  });

  it("sorts meetings chronologically", () => {
    const csv = buildAnalyticsCsv(
      [
        analyticsRow({
          meeting_id: "meeting-2",
          title: "Later Meeting",
          start_time: "2026-11-20T18:00:00.000Z",
        }),
        analyticsRow(),
      ],
      [],
    );

    const lines = csv.split("\n");
    expect(lines[1]).toContain('"ACM Workshop"');
    expect(lines[2]).toContain('"Later Meeting"');
  });

  it("leaves missing retention metrics blank", () => {
    const csv = buildAnalyticsCsv([analyticsRow()], []);

    expect(csv.split("\n")[1]).toBe(
      '"ACM Workshop","2026-11-10","20","15","5","",""',
    );
  });

  it("preserves zero retention counts", () => {
    const csv = buildAnalyticsCsv(
      [analyticsRow()],
      [retentionRow({ first_time: 0, returning: 20 })],
    );

    expect(csv.split("\n")[1]).toContain('"0","20"');
  });

  it("uses the organization timezone for meeting dates", () => {
    const csv = buildAnalyticsCsv(
      [
        analyticsRow({
          start_time: "2026-11-11T02:00:00.000Z",
        }),
      ],
      [],
    );

    expect(csv.split("\n")[1]).toContain('"2026-11-10"');
  });

  it("escapes commas and quotes in meeting titles", () => {
    const csv = buildAnalyticsCsv(
      [analyticsRow({ title: 'Workshop, "Python"' })],
      [],
    );

    expect(csv).toContain('"Workshop, ""Python"""');
  });

  it("guards against formula injection in meeting titles", () => {
    const csv = buildAnalyticsCsv(
      [analyticsRow({ title: "=1+1" })],
      [],
    );

    expect(csv).toContain(`"'=1+1"`);
  });
});

describe("analyticsFilename", () => {
  it("includes the selected date range", () => {
    expect(analyticsFilename("2026-11-01", "2026-11-30")).toBe(
      "analytics_attendance_2026-11-01_to_2026-11-30.csv",
    );
  });
});
