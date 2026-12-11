import { format } from "date-fns";
import { useState, type FormEvent } from "react";
import { activityInput, useSaveActivity } from "../api/queries";
import { capitalize } from "../lib/format";
import { ACTIVITY_TYPES, type ActivityEntry, type ActivityType } from "../types";
import { DialogActions, ErrorBox, Field, Modal } from "./Modal";

export type ActivityParent = { contactId: number } | { dealId: number };

/** Log an activity on a contact or a deal, or edit one when `entry` is given. */
export function ActivityForm({
  entry,
  parent,
  onClose,
}: {
  entry?: ActivityEntry;
  parent?: ActivityParent;
  onClose: () => void;
}) {
  const save = useSaveActivity(entry?.id ?? null);
  const [type, setType] = useState<ActivityType>(entry?.type ?? "call");
  const [description, setDescription] = useState(entry?.description ?? "");
  // datetime-local wants `2026-12-10T14:30`.
  const [occurredAt, setOccurredAt] = useState(
    (entry?.at ?? format(new Date(), "yyyy-MM-dd'T'HH:mm")).slice(0, 16),
  );
  const [followUp, setFollowUp] = useState(entry?.follow_up_date ?? "");
  const [done, setDone] = useState(entry?.done ?? false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const fields = {
      type,
      description: description.trim(),
      occurred_at: occurredAt || null,
      follow_up_date: followUp || null,
      done: followUp ? done : false,
    };
    const body = entry
      ? activityInput(entry, fields)
      : {
          ...fields,
          contact_id: parent && "contactId" in parent ? parent.contactId : null,
          deal_id: parent && "dealId" in parent ? parent.dealId : null,
        };
    save.mutate(body, { onSuccess: onClose });
  };

  return (
    <Modal title={entry ? "Edit activity" : "Log activity"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Type">
          <select value={type} onChange={(e) => setType(e.target.value as ActivityType)}>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {capitalize(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="When">
          <input
            type="datetime-local"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            required
          />
        </Field>
        <Field label="What happened" wide>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required />
        </Field>
        <Field label="Follow up on" hint="Leave blank if there is nothing to follow up.">
          <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
        </Field>
        {followUp && (
          <div className="field">
            <span className="label">Follow-up</span>
            <label className="check">
              <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />
              Done
            </label>
          </div>
        )}
        <ErrorBox error={save.error} />
        <div className="field wide">
          <DialogActions onCancel={onClose} saving={save.isPending} />
        </div>
      </form>
    </Modal>
  );
}
