// Whether the signed-in user may use the trip planner while it is in development (D-087). The
// allow list lives on the server (PLAN_ALLOWED_EMAILS), which also refuses the model to anyone
// else; the app only asks, to show the Plan trip and Future trips tabs open or locked.
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import { supabase } from '@/lib/supabase';

import type { InvokeFn } from './plan-agent';

/**
 * True only when the plan function says so; an error, an odd answer or no network is false.
 * @example await fetchPlannerAccess((name, body) => supabase.functions.invoke(name, { body }))
 */
export async function fetchPlannerAccess(invoke: InvokeFn): Promise<boolean> {
  try {
    const { data, error } = await invoke('plan/access', {});
    return !error && (data as { allowed?: unknown } | null)?.allowed === true;
  } catch {
    return false;
  }
}

const invokePlan: InvokeFn = (name, body) =>
  supabase.functions.invoke(name, { body: body as Record<string, unknown> });

/** @example const access = usePlannerAccess(); if (access.data) showPlanner(); */
export function usePlannerAccess() {
  const { session } = useAuth();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['planner-access', userId ?? 'anonymous'],
    enabled: !!userId,
    queryFn: () => fetchPlannerAccess(invokePlan),
    // The list changes rarely and only on the server: once per session is enough.
    staleTime: Infinity,
  });
}
