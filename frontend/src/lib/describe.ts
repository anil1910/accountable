import type { TimelineEntry } from "../types";
import { capitalize } from "./format";

/**
 * The two lines for an entry in recent activity, as mockup B writes them:
 * "Call with Dana Okafor" over what was said, "Note on Site tracking" over
 * the note, and "Moved from Proposal to Negotiation" over "Deal · Organization".
 */
export function describeEntry(entry: TimelineEntry): { title: string; sub: string } {
  if (entry.kind === "stage_change") {
    return { title: entry.text, sub: [entry.deal_name, entry.organization_name].filter(Boolean).join(" · ") };
  }
  const type = capitalize(entry.type);
  const title = entry.contact_name
    ? `${type} with ${entry.contact_name}`
    : entry.deal_name
      ? `${type} on ${entry.deal_name}`
      : type;
  return { title, sub: entry.description };
}
