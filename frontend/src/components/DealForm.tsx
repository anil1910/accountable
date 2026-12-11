import { useState, type FormEvent } from "react";
import { useContacts, useOrganizations, useSaveDeal } from "../api/queries";
import { todayIso } from "../lib/status";
import { CLOSED_STAGES, PROBABILITY, STAGES, type Deal, type Stage } from "../types";
import { DialogActions, ErrorBox, Field, Modal } from "./Modal";

export interface DealDefaults {
  stage?: Stage;
  organizationId?: number | null;
  contactId?: number | null;
}

/**
 * The close date the form shows after a stage change, matching what saving
 * does: Won or Lost bring today's date, and reopening a Won or Lost deal
 * clears the date it closed on. Going back to the deal's own stage restores
 * its own date.
 */
function closeDateFor(next: Stage, deal: Deal | undefined, backToOwn: boolean): string {
  if (backToOwn) return deal?.close_date ?? "";
  if (CLOSED_STAGES.includes(next)) return todayIso();
  if (deal && CLOSED_STAGES.includes(deal.stage)) return "";
  return deal?.close_date ?? "";
}

/** Add a deal, or edit one when `deal` is given. */
export function DealForm({
  deal,
  defaults = {},
  onClose,
  onSaved,
}: {
  deal?: Deal;
  defaults?: DealDefaults;
  onClose: () => void;
  onSaved?: (saved: Deal) => void;
}) {
  const save = useSaveDeal(deal?.id ?? null);
  const organizations = useOrganizations();
  const contacts = useContacts();

  const [name, setName] = useState(deal?.name ?? "");
  const [value, setValue] = useState(deal ? String(deal.value) : "");
  const [stage, setStage] = useState<Stage>(deal?.stage ?? defaults.stage ?? "New");
  // Blank on a new deal means "the stage's probability".
  const [probability, setProbability] = useState(deal ? String(deal.probability) : "");
  const [probabilityTouched, setProbabilityTouched] = useState(false);
  const [closeDate, setCloseDate] = useState(deal?.close_date ?? "");
  const [closeDateTouched, setCloseDateTouched] = useState(false);
  const [orgId, setOrgId] = useState(String(deal?.organization_id ?? defaults.organizationId ?? ""));
  const [contactId, setContactId] = useState(String(deal?.contact_id ?? defaults.contactId ?? ""));

  const closed = CLOSED_STAGES.includes(stage);

  const changeStage = (next: Stage) => {
    setStage(next);
    // Show what saving will do: a new stage brings its own probability, and
    // Won or Lost bring today's close date, unless typed in this same edit.
    // Going back to the deal's own stage restores its own values.
    const backToOwn = deal !== undefined && next === deal.stage;
    if (!probabilityTouched) {
      if (backToOwn) setProbability(String(deal.probability));
      else if (deal || CLOSED_STAGES.includes(next)) setProbability(String(PROBABILITY[next]));
      else setProbability("");
    }
    if (!closeDateTouched) {
      setCloseDate(closeDateFor(next, deal, backToOwn));
    }
  };

  // Contacts at the chosen organization come first in the list.
  const contactOptions = [...(contacts.data ?? [])].sort((a, b) => {
    const rank = (c: typeof a) => (orgId && String(c.organization_id) === orgId ? 0 : 1);
    return rank(a) - rank(b) || a.name.localeCompare(b.name);
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      {
        name: name.trim(),
        value: Number(value),
        stage,
        // Blank means the stage's probability, as the placeholder shows.
        probability: closed ? null : probability === "" ? PROBABILITY[stage] : Number(probability),
        close_date: closeDate || null,
        organization_id: orgId ? Number(orgId) : null,
        contact_id: contactId ? Number(contactId) : null,
      },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
      },
    );
  };

  return (
    <Modal title={deal ? "Edit deal" : "New deal"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Name" wide>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        </Field>
        <Field label="Value (USD)">
          <input
            type="number"
            min={0}
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
        </Field>
        <Field label="Stage">
          <select value={stage} onChange={(e) => changeStage(e.target.value as Stage)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Probability (%)"
          hint={closed ? `${stage} deals are always ${PROBABILITY[stage]}%.` : undefined}
        >
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={closed ? String(PROBABILITY[stage]) : probability}
            placeholder={`${PROBABILITY[stage]}`}
            disabled={closed}
            onChange={(e) => {
              setProbability(e.target.value);
              setProbabilityTouched(true);
            }}
          />
        </Field>
        <Field label="Close date">
          <input
            type="date"
            // A Won or Lost deal always has a close date. A new one can leave
            // it blank to take today's.
            required={closed && deal !== undefined}
            value={closeDate}
            onChange={(e) => {
              setCloseDate(e.target.value);
              setCloseDateTouched(true);
            }}
          />
        </Field>
        <Field label="Organization">
          <select value={orgId} onChange={(e) => setOrgId(e.target.value)}>
            <option value="">None</option>
            {organizations.data?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Main contact">
          <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
            <option value="">None</option>
            {contactOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.organization_name ? `${c.name} (${c.organization_name})` : c.name}
              </option>
            ))}
          </select>
        </Field>
        <ErrorBox error={save.error} />
        <div className="field wide">
          <DialogActions onCancel={onClose} saving={save.isPending} />
        </div>
      </form>
    </Modal>
  );
}
