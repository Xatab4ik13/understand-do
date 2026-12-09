import { queryOptions } from "@tanstack/react-query";
import { getPublicPricing } from "../api/admin.functions";
export const pricingQueryOptions = () =>
  queryOptions({
    queryKey: ["public-pricing"],
    queryFn: () => getPublicPricing(),
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
