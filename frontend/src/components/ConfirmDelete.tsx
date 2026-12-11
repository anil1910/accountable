import { useDeleteImpact, useDeleteRecord, type RecordKind } from "../api/queries";
import { deleteMessage } from "../lib/deleteMessage";
import { ErrorBox, Modal } from "./Modal";

/** Asks before deleting, and says what happens to the linked records. */
export function ConfirmDelete({
  kind,
  id,
  onClose,
  onDeleted,
}: {
  kind: RecordKind;
  id: number;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const impact = useDeleteImpact(kind, id);
  const name = impact.data?.name ?? "this record";
  return (
    <ConfirmDialog
      title={`Delete ${name}?`}
      message={impact.data ? deleteMessage(kind, impact.data) : impact.isError ? "" : "Checking what is linked to it..."}
      ready={impact.isSuccess}
      loadError={impact.error}
      kind={kind}
      id={id}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}

/** Asks before deleting an activity, which has nothing linked to it. */
export function ConfirmDeleteActivity({
  id,
  what,
  onClose,
}: {
  id: number;
  what: string;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      title={`Delete this ${what}?`}
      message="It will be removed from the timeline."
      ready
      kind="activities"
      id={id}
      onClose={onClose}
    />
  );
}

function ConfirmDialog({
  title,
  message,
  ready,
  loadError,
  kind,
  id,
  onClose,
  onDeleted,
}: {
  title: string;
  message: string;
  ready: boolean;
  loadError?: unknown;
  kind: RecordKind | "activities";
  id: number;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const remove = useDeleteRecord();
  return (
    <Modal title={title} onClose={onClose}>
      {message && <p>{message}</p>}
      <ErrorBox error={loadError ?? remove.error} />
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={!ready || remove.isPending}
          onClick={() =>
            remove.mutate(
              { kind, id },
              {
                onSuccess: () => {
                  onClose();
                  onDeleted?.();
                },
              },
            )
          }
        >
          {remove.isPending ? "Deleting..." : "Delete"}
        </button>
      </div>
    </Modal>
  );
}
