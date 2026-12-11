import { useState, type FormEvent } from "react";
import { useSaveOrganization } from "../api/queries";
import type { Organization } from "../types";
import { DialogActions, ErrorBox, Field, Modal, orNull } from "./Modal";

/** Add an organization, or edit one when `organization` is given. */
export function OrganizationForm({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (saved: Organization) => void;
}) {
  const save = useSaveOrganization(organization?.id ?? null);
  const [name, setName] = useState(organization?.name ?? "");
  const [website, setWebsite] = useState(organization?.website ?? "");
  const [industry, setIndustry] = useState(organization?.industry ?? "");
  const [notes, setNotes] = useState(organization?.notes ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: name.trim(), website: orNull(website), industry: orNull(industry), notes: orNull(notes) },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
      },
    );
  };

  return (
    <Modal title={organization ? "Edit organization" : "Add organization"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Name" wide>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        </Field>
        <Field label="Industry">
          <input value={industry} onChange={(e) => setIndustry(e.target.value)} />
        </Field>
        <Field label="Website">
          <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="example.com" />
        </Field>
        <Field label="Notes" wide>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <ErrorBox error={save.error} />
        <div className="field wide">
          <DialogActions onCancel={onClose} saving={save.isPending} />
        </div>
      </form>
    </Modal>
  );
}
