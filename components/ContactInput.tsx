"use client";

import { CONTACT_WAYS, contactLine, type Contact } from "@/lib/questions";

const KEYBOARD: Record<string, { type: string; inputMode: "text" | "tel" | "email"; autoComplete: string }> = {
  instagram: { type: "text", inputMode: "text", autoComplete: "off" },
  phone: { type: "tel", inputMode: "tel", autoComplete: "tel" },
  email: { type: "email", inputMode: "email", autoComplete: "email" },
  other: { type: "text", inputMode: "text", autoComplete: "off" },
};

/**
 * How a match reaches you: pick a way, then type the handle, number or address. It shows
 * the line a match will see, or what is missing, so nobody leaves just "instagram".
 */
export function ContactInput({ value, onChange }: { value: Contact; onChange: (c: Contact) => void }) {
  const way = CONTACT_WAYS.find((w) => w.id === value.way);
  const made = contactLine(value);
  return (
    <>
      <fieldset>
        <legend className="font-medium">How should a match reach you?</legend>
        <p className="mb-2 text-sm text-muted">Only shown if you BOTH say you want to meet.</p>
        <div className="flex flex-wrap gap-2">
          {CONTACT_WAYS.map((w) => {
            const on = value.way === w.id;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={on}
                className={`chip ${on ? "chip-on" : ""}`}
                // A handle isn't a phone number: changing the way starts the box again.
                onClick={() => onChange({ way: w.id, value: on ? value.value : "" })}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      {way && (
        <label className="block">
          <span className="font-medium">{way.ask}</span>
          <span className="mb-2 block text-sm text-muted">{way.hint}</span>
          <input
            className="field"
            {...KEYBOARD[way.id]}
            value={value.value}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => onChange({ ...value, value: e.target.value })}
          />
          {"line" in made ? (
            <span className="mt-2 block text-sm text-muted">
              A match who says yes too will see: <span className="text-fg">{made.line}</span>
            </span>
          ) : value.value.trim() ? (
            <span role="alert" className="mt-2 block text-sm text-warn">
              {made.error}
            </span>
          ) : null}
        </label>
      )}
    </>
  );
}
