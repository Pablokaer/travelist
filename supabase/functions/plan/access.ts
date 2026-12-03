// Who may use the trip planner while it is in development (D-087): the emails listed in
// PLAN_ALLOWED_EMAILS on the server. Kept out of the code because the repository is public, and
// checked here, not only in the app, because hiding a screen does not protect the OpenAI key.
import type { AuthUser } from '../_shared/auth.ts';

/**
 * The allow list from the variable: emails separated by commas, spaces or new lines, in lower
 * case. Unset or blank lets nobody in.
 * @example parseAllowedEmails('ana@example.com, bo@example.org').size // 2
 */
export function parseAllowedEmails(raw: string | undefined): ReadonlySet<string> {
  const emails = (raw ?? '').split(/[\s,]+/).map((e) => e.trim().toLowerCase());
  return new Set(emails.filter(Boolean));
}

/** @example canUsePlanner(parseAllowedEmails('ana@example.com'), { id, email: 'Ana@example.com' }) // true */
export function canUsePlanner(allowed: ReadonlySet<string>, user: AuthUser): boolean {
  return !!user.email && allowed.has(user.email.toLowerCase());
}
