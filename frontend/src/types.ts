// Records as the API returns them. Dates are ISO strings: "2026-12-10" for
// dates and "2026-12-10T14:30:00" (local time) for moments.

export const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES: readonly Stage[] = ["New", "Qualified", "Proposal", "Negotiation"];
export const CLOSED_STAGES: readonly Stage[] = ["Won", "Lost"];

/** Must match PROBABILITY in backend/app/stages.py. */
export const PROBABILITY: Record<Stage, number> = {
  New: 5,
  Qualified: 20,
  Proposal: 40,
  Negotiation: 70,
  Won: 100,
  Lost: 0,
};

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type Status = (typeof STATUSES)[number];

export const ACTIVITY_TYPES = ["call", "email", "note"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  contact_count?: number;
  deal_count?: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name?: string | null;
  status: Status;
  created_at: string;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name?: string | null;
  contact_id: number | null;
  contact_name?: string | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  created_at: string;
}

export interface ActivityEntry {
  kind: "activity";
  id: number;
  at: string;
  type: ActivityType;
  description: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_id: number | null;
  organization_name: string | null;
}

export interface StageChangeEntry {
  kind: "stage_change";
  id: number;
  at: string;
  deal_id: number;
  deal_name: string;
  organization_id: number | null;
  organization_name: string | null;
  from_stage: Stage;
  to_stage: Stage;
  text: string;
}

export type TimelineEntry = ActivityEntry | StageChangeEntry;

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: Organization | null;
  deals: Deal[];
  timeline: TimelineEntry[];
}

export interface DealDetail extends Deal {
  organization: Organization | null;
  contact: Contact | null;
  timeline: TimelineEntry[];
}

export interface StageFigures {
  stage: Stage;
  count: number;
  value: number;
  expected: number;
}

export interface Dashboard {
  today: string;
  expected_revenue: number;
  open_value: number;
  open_count: number;
  won_this_month: number;
  won_this_month_count: number;
  open_by_stage: StageFigures[];
  monthly: { month: string; revenue_won: number; deals_won: number }[];
  funnel: { stage: Stage; value: number; count: number }[];
  follow_ups: { overdue: ActivityEntry[]; upcoming: ActivityEntry[] };
  recent_activity: TimelineEntry[];
}

export interface DeleteImpact {
  name: string;
  contacts?: number;
  deals?: number;
  activities?: number;
  stage_changes?: number;
}

// Bodies the API accepts.
export type OrganizationInput = Pick<Organization, "name" | "website" | "industry" | "notes">;
export type ContactInput = Pick<
  Contact,
  "name" | "email" | "phone" | "job_title" | "organization_id" | "status"
>;
export interface DealInput {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number | null;
  close_date: string | null;
}
export interface ActivityInput {
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string | null;
  follow_up_date: string | null;
  done: boolean;
}
