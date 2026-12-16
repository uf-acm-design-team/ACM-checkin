import {
  RADIUS_MAX_METERS,
  RADIUS_MIN_METERS,
  type MeetingDraft,
} from "@/lib/meeting-validation";
import { Field } from "./Field";

type GeolockFieldsProps = {
  isGeoLocked: boolean;
  latitude: string;
  longitude: string;
  radiusMeters: string;
  locating: boolean;
  onUseCurrentLocation: () => void;
  onChange: (patch: Partial<MeetingDraft>) => void;
};

export function GeolockFields({
  isGeoLocked,
  latitude,
  longitude,
  radiusMeters,
  locating,
  onUseCurrentLocation,
  onChange,
}: GeolockFieldsProps) {
  return (
    <div className="rounded-lg border border-line p-3">
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={isGeoLocked}
          onChange={(e) => onChange({ is_geo_locked: e.target.checked })}
          className="mt-0.5"
        />
        <span className="text-sm">
          <span className="font-bold">Require being on location</span>
          <span className="block text-xs text-ink-muted">
            Check-in is refused beyond the radius below.
          </span>
        </span>
      </label>

      {isGeoLocked && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-line-soft pt-3">
          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={locating}
            className="cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-bold text-ink-strong hover:bg-canvas disabled:opacity-50"
          >
            {locating ? "Getting location..." : "📍 Use current location"}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Latitude" small>
              <input
                type="text"
                inputMode="decimal"
                value={latitude}
                onChange={(e) => onChange({ latitude: e.target.value })}
                placeholder="29.648"
                className="w-full rounded-lg border border-line px-2.5 py-2 text-sm"
              />
            </Field>
            <Field label="Longitude" small>
              <input
                type="text"
                inputMode="decimal"
                value={longitude}
                onChange={(e) => onChange({ longitude: e.target.value })}
                placeholder="-82.344"
                className="w-full rounded-lg border border-line px-2.5 py-2 text-sm"
              />
            </Field>
          </div>
          <Field label="Radius (meters)" small>
            <input
              type="number"
              min={RADIUS_MIN_METERS}
              max={RADIUS_MAX_METERS}
              step={10}
              value={radiusMeters}
              onChange={(e) => onChange({ radius_meters: e.target.value })}
              className="w-full rounded-lg border border-line px-2.5 py-2 text-sm"
            />
          </Field>
          <p className="text-[11px] text-ink-muted">
            200m suits a lecture hall. Phone GPS is only accurate to roughly
            10–50m indoors, so avoid going much tighter.
          </p>
        </div>
      )}
    </div>
  );
}