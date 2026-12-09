import { type MeetingDraft } from "@/lib/meeting-validation";
import { Field } from "./Field";

type DateTimeFieldsProps = {
  startTime: string;
  endTime: string;
  onChange: (patch: Partial<MeetingDraft>) => void;
  required?: boolean;
  layout?: "stacked" | "grid";
};

export function DateTimeFields({
  startTime,
  endTime,
  onChange,
  required = false,
  layout = "stacked",
}: DateTimeFieldsProps) {
  return (
    <div
      className={
        layout === "grid"
          ? "grid gap-4 sm:grid-cols-2"
          : "flex flex-col gap-3.5"
      }
    >
      <Field label="Start Time">
        <input
          type="datetime-local"
          required={required}
          value={startTime}
          onChange={(e) => onChange({ start_time: e.target.value })}
          className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
        />
      </Field>
      <Field label="End Time">
        <input
          type="datetime-local"
          required={required}
          value={endTime}
          onChange={(e) => onChange({ end_time: e.target.value })}
          className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
        />
      </Field>
    </div>
  );
}