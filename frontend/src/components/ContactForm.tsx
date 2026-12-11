import { useState, type FormEvent } from "react";
import { useOrganizations, useSaveContact } from "../api/queries";
import { capitalize } from "../lib/format";
import { STATUSES, type Contact, type Status } from "../types";
import { DialogActions, ErrorBox, Field, Modal, orNull } from "./Modal";

/** Add a contact, or edit one when `contact` is given. */
export function ContactForm({
  contact,
  organizationId,
  onClose,
  onSaved,
}: {
  contact?: Contact;
  /** Preselects the organization for a new contact. */
  organizationId?: number;
  onClose: () => void;
  onSaved?: (saved: Contact) => void;
}) {
  const save = useSaveContact(contact?.id ?? null);
  const organizations = useOrganizations();
  const [name, setName] = useState(contact?.name ?? "");
  const [jobTitle, setJobTitle] = useState(contact?.job_title ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [orgId, setOrgId] = useState(String(contact?.organization_id ?? organizationId ?? ""));
  const [status, setStatus] = useState<Status>(contact?.status ?? "lead");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      {
        name: name.trim(),
        job_title: orNull(jobTitle),
        email: orNull(email),
        phone: orNull(phone),
        organization_id: orgId ? Number(orgId) : null,
        status,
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
    <Modal title={contact ? "Edit contact" : "Add contact"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Name" wide>
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        </Field>
        <Field label="Job title">
          <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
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
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Phone">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {capitalize(s)}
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
