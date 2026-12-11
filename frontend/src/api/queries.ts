import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ActivityEntry,
  ActivityInput,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealDetail,
  DealInput,
  DeleteImpact,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  Stage,
} from "../types";
import { applyMove } from "../lib/pipeline";
import { todayIso } from "../lib/status";
import { api } from "./client";

// One hook per query and mutation. Records link to each other (a deal shows
// on its organization, contact, the dashboard and later the pipeline), so a
// change refetches everything on screen. At MVP size that is cheap and never
// leaves a stale figure behind.

export type RecordKind = "organizations" | "contacts" | "deals";

export const useOrganizations = () =>
  useQuery({ queryKey: ["organizations"], queryFn: () => api.get<Organization[]>("/organizations") });

// A record's own query waits while its id is null (an address with no
// record id); the page shows "Not found" instead.

export const useOrganization = (id: number | null) =>
  useQuery({
    queryKey: ["organizations", id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    enabled: id !== null,
  });

export const useContacts = () =>
  useQuery({ queryKey: ["contacts"], queryFn: () => api.get<Contact[]>("/contacts") });

export const useContact = (id: number | null) =>
  useQuery({
    queryKey: ["contacts", id],
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled: id !== null,
  });

export const useDeals = () => useQuery({ queryKey: ["deals"], queryFn: () => api.get<Deal[]>("/deals") });

export const useDeal = (id: number | null) =>
  useQuery({
    queryKey: ["deals", id],
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    enabled: id !== null,
  });

export const useDashboard = () =>
  useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") });

export const useDeleteImpact = (kind: RecordKind, id: number) =>
  useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    gcTime: 0,
    staleTime: 0,
  });

function useSave<TInput, TResult>(save: (input: TInput) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: () => client.invalidateQueries(),
  });
}

/** Create when `id` is null, otherwise update. */
export const useSaveOrganization = (id: number | null) =>
  useSave((body: OrganizationInput) =>
    id === null
      ? api.post<Organization>("/organizations", body)
      : api.put<Organization>(`/organizations/${id}`, body),
  );

export const useSaveContact = (id: number | null) =>
  useSave((body: ContactInput) =>
    id === null ? api.post<Contact>("/contacts", body) : api.put<Contact>(`/contacts/${id}`, body),
  );

export const useSaveDeal = (id: number | null) =>
  useSave((body: DealInput) =>
    id === null ? api.post<Deal>("/deals", body) : api.put<Deal>(`/deals/${id}`, body),
  );

export const useSaveActivity = (id: number | null) =>
  useSave((body: ActivityInput) =>
    id === null
      ? api.post<ActivityEntry>("/activities", body)
      : api.put<ActivityEntry>(`/activities/${id}`, body),
  );

export function useDeleteRecord() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: RecordKind | "activities"; id: number }) =>
      api.delete(`/${kind}/${id}`),
    onSuccess: (_data, { kind, id }) =>
      // Refetch everything except the deleted record itself and the delete
      // dialog's counts, which would only answer "not found" now.
      client.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] !== "delete-impact" && !(queryKey[0] === kind && queryKey[1] === id),
      }),
  });
}

/** The body that saves an activity as it is, with some fields changed. */
export function activityInput(entry: ActivityEntry, changes: Partial<ActivityInput> = {}): ActivityInput {
  return {
    type: entry.type,
    contact_id: entry.contact_id,
    deal_id: entry.deal_id,
    description: entry.description,
    occurred_at: entry.at,
    follow_up_date: entry.follow_up_date,
    done: entry.done,
    ...changes,
  };
}

export interface Move {
  dealId: number;
  stage: Stage;
  position: number;
}

/**
 * Move a deal on the pipeline. The board changes the moment the card drops:
 * the cached deal list takes the move straight away, and goes back if saving
 * fails. Then everything refetches, so stage changes and totals elsewhere
 * catch up.
 */
export function useMoveDeal() {
  const client = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ dealId, stage, position }: Move & { previous?: Deal[] }) =>
      api.post<Deal>(`/deals/${dealId}/move`, { stage, position }),
    onError: (_error, { previous }) => {
      if (previous) client.setQueryData(["deals"], previous);
    },
    onSettled: () => client.invalidateQueries(),
  });

  /** Apply the move to the cache now (call it in the drop handler), then save. */
  const move = (next: Move) => {
    const previous = client.getQueryData<Deal[]>(["deals"]);
    void client.cancelQueries({ queryKey: ["deals"] });
    if (previous) {
      client.setQueryData(["deals"], applyMove(previous, next.dealId, next.stage, next.position, todayIso()));
    }
    mutation.mutate({ ...next, previous });
  };

  return { move, error: mutation.error, reset: mutation.reset };
}

/** Tick or untick a follow-up. */
export function useSetDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ entry, done }: { entry: ActivityEntry; done: boolean }) =>
      api.put<ActivityEntry>(`/activities/${entry.id}`, activityInput(entry, { done })),
    onSuccess: () => client.invalidateQueries(),
  });
}
