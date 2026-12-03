// The trip planner is in development (D-087): its tabs show a badge to everyone, and users
// outside the server's allow list see a locked screen instead of the planner.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/card';
import { EmptyState, LoadingState } from '@/components/states';

import { usePlannerAccess } from './access';

/** @example <PageHeader title={...} eyebrow={<InDevelopmentBadge />} /> */
export function InDevelopmentBadge() {
  const { t } = useTranslation();
  return <Badge label={t('preview.badge')} icon="lock" tone="accent" testID="in-development" />;
}

/**
 * The children for users the planner lets in; a locked message for everyone else.
 * @example <PlannerGate><Interview /></PlannerGate>
 */
export function PlannerGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const access = usePlannerAccess();
  if (access.isPending) return <LoadingState />;
  if (access.data) return <>{children}</>;
  return <EmptyState icon="lock" title={t('preview.title')} body={t('preview.body')} />;
}
