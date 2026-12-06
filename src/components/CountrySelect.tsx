import type { Messages } from "@/lib/i18n";
import { COUNTRIES } from "@/lib/dialects";

/** Country of the person; Arabic translations use its dialect. */
export function CountrySelect({ t, value }: { t: Messages; value?: string }) {
  return (
    <div>
      <label htmlFor="country" className="label">{t.profile.country}</label>
      <select id="country" name="country" defaultValue={value ?? ""} className="field">
        <option value="">{t.profile.noCountry}</option>
        {Object.entries(COUNTRIES).map(([code, c]) => (
          <option key={code} value={code}>{c.ar} · {c.en}</option>
        ))}
      </select>
    </div>
  );
}
