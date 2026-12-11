import type { DeleteImpact } from "../types";

type Kind = "organizations" | "contacts" | "deals";

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function both(a: string | null, b: string | null): string {
  return [a, b].filter(Boolean).join(" and ");
}

/**
 * What the delete dialog says, so nobody is surprised by what goes with a
 * record. For example: "Its 4 contacts and 2 deals will be kept and unlinked."
 */
export function deleteMessage(kind: Kind, impact: DeleteImpact): string {
  if (kind === "organizations") {
    const contacts = impact.contacts ?? 0;
    const deals = impact.deals ?? 0;
    if (contacts + deals === 0) return "Nothing else is linked to it.";
    const kept = both(
      contacts ? count(contacts, "contact", "contacts") : null,
      deals ? count(deals, "deal", "deals") : null,
    );
    return `Its ${kept} will be kept and unlinked.`;
  }

  if (kind === "contacts") {
    const deals = impact.deals ?? 0;
    const activities = impact.activities ?? 0;
    const parts: string[] = [];
    if (deals) {
      parts.push(
        `Its ${count(deals, "deal", "deals")} will be kept without a main contact.`,
      );
    }
    if (activities) {
      parts.push(`Its ${count(activities, "activity", "activities")} will be deleted.`);
    }
    return parts.length ? parts.join(" ") : "Nothing else is linked to it.";
  }

  const activities = impact.activities ?? 0;
  const changes = impact.stage_changes ?? 0;
  if (activities + changes === 0) return "Nothing else is linked to it.";
  const gone = both(
    activities ? count(activities, "activity", "activities") : null,
    changes ? count(changes, "stage change", "stage changes") : null,
  );
  return `Its ${gone} will be deleted.`;
}
