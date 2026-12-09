import { queryOptions } from "@tanstack/react-query";
import { getProfilesContent } from "./api/admin.functions";
export const profilesQuery = () =>
  queryOptions({ queryKey: ["profiles-content"], queryFn: () => getProfilesContent(), staleTime: 30_000 });
