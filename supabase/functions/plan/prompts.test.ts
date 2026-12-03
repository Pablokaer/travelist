import { assert, assertStringIncludes } from 'jsr:@std/assert@1';

import { questionMessages, rankMessages } from './prompts.ts';
import { lisbon } from './test-fakes.ts';

// The app's Portuguese is Brazilian (D-087), so the planner must not answer in European Portuguese.
Deno.test('Portuguese prompts ask for Brazilian Portuguese', () => {
  const prompts = [...questionMessages('pt', []), ...rankMessages('pt', 6, [], [lisbon])];
  for (const message of prompts) {
    assertStringIncludes(message.content, 'Brazilian Portuguese');
    assert(!message.content.includes('European Portuguese'), message.content);
  }
});
