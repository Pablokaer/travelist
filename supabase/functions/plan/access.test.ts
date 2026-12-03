import { assertEquals } from 'jsr:@std/assert@1';

import { canUsePlanner, parseAllowedEmails } from './access.ts';

Deno.test('the allow list reads emails separated by commas, spaces or new lines, in lower case', () => {
  assertEquals(
    [...parseAllowedEmails(' Ana@Example.com,bo@example.org\n cy@example.net ')],
    ['ana@example.com', 'bo@example.org', 'cy@example.net'],
  );
});

Deno.test('an unset or blank allow list lets nobody in', () => {
  assertEquals(parseAllowedEmails(undefined).size, 0);
  assertEquals(parseAllowedEmails('  ,  ').size, 0);
});

Deno.test('a user is let in by email, whatever its case; without an email never', () => {
  const allowed = parseAllowedEmails('ana@example.com');
  assertEquals(canUsePlanner(allowed, { id: 'u1', email: 'ANA@example.com' }), true);
  assertEquals(canUsePlanner(allowed, { id: 'u2', email: 'bo@example.org' }), false);
  assertEquals(canUsePlanner(allowed, { id: 'u3' }), false);
});
