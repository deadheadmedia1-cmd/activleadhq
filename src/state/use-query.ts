"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { readQuery, writeQuery } from "@/state/query";
import type { WorkspaceQuery } from "@/state/query";

export function useWorkspaceQuery() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const query = useMemo(() => readQuery(params), [params]);
  const update = useCallback(
    (patch: Partial<Record<keyof WorkspaceQuery, string | null>>) => {
      const next = writeQuery(params, patch);
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  return { query, update, search: params.toString() };
}
