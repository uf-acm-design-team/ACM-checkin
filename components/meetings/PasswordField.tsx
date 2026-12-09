import { Field } from "./Field";

type PasswordFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

export function PasswordField({ value, onChange }: PasswordFieldProps) {
  return (
    <Field label="Password" optional>
      <input
        type="text"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Leave blank for no password"
        className="w-full rounded-lg border border-line px-3 py-2.5 text-sm"
      />
      <p className="mt-1 text-[11px] text-ink-muted">
        Required from everyone checking in, guest or member.
      </p>
    </Field>
  );
}