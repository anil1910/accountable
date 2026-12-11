import { useState } from "react";
import { useSetDone } from "../api/queries";
import type { ActivityEntry } from "../types";

/**
 * Ticks a follow-up done or not done. The tick shows the moment it is
 * clicked and stays until the saved data comes back, or reverts if saving
 * fails.
 */
export function DoneCheckbox({
  entry,
  className,
  label,
}: {
  entry: ActivityEntry;
  className?: string;
  label?: string;
}) {
  const setDone = useSetDone();
  const [shown, setShown] = useState<boolean | null>(null);
  return (
    <input
      type="checkbox"
      className={className}
      aria-label={label}
      checked={shown ?? entry.done}
      disabled={setDone.isPending}
      onChange={(event) => {
        const done = event.target.checked;
        setShown(done);
        setDone.mutate({ entry, done }, { onSettled: () => setShown(null) });
      }}
    />
  );
}
