import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { capitalize, dateTime, longDate } from "../lib/format";
import { followUpState } from "../lib/status";
import type { ActivityEntry, ActivityType, TimelineEntry } from "../types";
import { ActivityForm } from "./ActivityForm";
import { ConfirmDeleteActivity } from "./ConfirmDelete";
import { DoneCheckbox } from "./DoneCheckbox";
import { stageColors } from "./Tags";

const TYPE_COLOR: Record<ActivityType, string> = {
  call: "var(--cerulean)",
  email: "var(--marigold)",
  note: "var(--sea-mist)",
};

/**
 * Activities and stage changes, newest first. On a contact's page, entries
 * from its deals name the deal, so `pageDealId` is the deal whose own page
 * this is (its entries need no deal name).
 */
export function Timeline({
  entries,
  pageDealId,
  empty,
}: {
  entries: TimelineEntry[];
  pageDealId?: number;
  empty: string;
}) {
  const [editing, setEditing] = useState<ActivityEntry | null>(null);
  const [deleting, setDeleting] = useState<ActivityEntry | null>(null);

  if (entries.length === 0) return <p className="empty">{empty}</p>;

  return (
    <>
      <ol className="timeline" aria-label="Timeline">
        {entries.map((entry) =>
          entry.kind === "stage_change" ? (
            <li
              key={`s${entry.id}`}
              className="event"
              style={{ "--dot": stageColors(entry.to_stage).background } as CSSProperties}
            >
              <div className="event-head">
                <span className="event-title">{entry.text}</span>
                <span className="w">{dateTime(entry.at)}</span>
              </div>
              {entry.deal_id !== pageDealId && (
                <div className="m">
                  <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
                </div>
              )}
            </li>
          ) : (
            <ActivityItem
              key={`a${entry.id}`}
              entry={entry}
              showDeal={entry.deal_id !== null && entry.deal_id !== pageDealId}
              onEdit={() => setEditing(entry)}
              onDelete={() => setDeleting(entry)}
            />
          ),
        )}
      </ol>
      {editing && <ActivityForm entry={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDeleteActivity id={deleting.id} what={deleting.type} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}

function ActivityItem({
  entry,
  showDeal,
  onEdit,
  onDelete,
}: {
  entry: ActivityEntry;
  showDeal: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const state = followUpState(entry);
  return (
    <li className="event" style={{ "--dot": TYPE_COLOR[entry.type] } as CSSProperties}>
      <div className="event-head">
        <span className="event-title">{capitalize(entry.type)}</span>
        <span className="w">{dateTime(entry.at)}</span>
      </div>
      <div className="event-body">{entry.description}</div>
      {showDeal && (
        <div className="m">
          <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
        </div>
      )}
      <div className="event-foot">
        {entry.follow_up_date && (
          <>
            <span className={`follow-up ${entry.done ? "done" : state === "overdue" ? "overdue" : ""}`}>
              Follow up {longDate(entry.follow_up_date)}
              {state === "overdue" && " (overdue)"}
            </span>
            <label className="check">
              <DoneCheckbox entry={entry} />
              Done
            </label>
          </>
        )}
        <span className="event-buttons">
          <button type="button" className="link-btn" onClick={onEdit} aria-label={`Edit this ${entry.type}`}>
            Edit
          </button>
          <button
            type="button"
            className="link-btn danger"
            onClick={onDelete}
            aria-label={`Delete this ${entry.type}`}
          >
            Delete
          </button>
        </span>
      </div>
    </li>
  );
}
