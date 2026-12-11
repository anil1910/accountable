import { ApiError } from "../api/client";

/**
 * The record id in a page's address, such as the 12 in `/deals/12`, or null
 * when it isn't a record id at all (`/deals/abc`). A page with no id shows
 * "Not found" without asking the API.
 */
export function recordId(param: string | undefined): number | null {
  return param !== undefined && /^[1-9]\d*$/.test(param) ? Number(param) : null;
}

/** The error a page shows for an address that names no record. */
export const NOT_FOUND = new ApiError(404, "Not found");
