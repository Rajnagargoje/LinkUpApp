import { ENDPOINTS } from "../config/api.config";
import axiosClient from "./axiosClient";
import { Persons } from "../common/person.model";
import { cachedRequest, invalidateRequestCache } from "../utils/requestCache";

export async function getPersonProfile(username: string) {
  return axiosClient.get(ENDPOINTS.getPersonProfile(username));
}

/** Discovery page (backend caps at 50/page), cached 30s + deduped. */
export function discoverPeople(page = 0, force = false): Promise<Persons[]> {
  if (force) invalidateRequestCache("people:discover:");
  return cachedRequest(`people:discover:${page}`, 30_000, async () =>
    (await axiosClient.get<Persons[]>("/people/discover", { params: { page } })).data);
}
