import { assertEquals } from 'jsr:@std/assert@1';

import { questionMessages, rankMessages } from './prompts.ts';

const porto = { slug: 'porto', name: 'Porto', country: 'PT', distance_km: 300, facts: {} };

const everyPrompt = (language: 'en' | 'pt') =>
  [
    ...questionMessages(language, []),
    ...rankMessages(language, 3, [], [porto]),
  ].map((m) => m.content).join('\n');

Deno.test('Portuguese is asked for in Brazilian Portuguese, never European (D-087)', () => {
  const prompt = everyPrompt('pt');
  assertEquals(prompt.includes('Brazilian Portuguese'), true);
  assertEquals(prompt.includes('never European Portuguese'), true);
  assertEquals(prompt.includes('never Brazilian'), false);
});

Deno.test('English is asked for in English', () => {
  assertEquals(everyPrompt('en').includes('Reply in English.'), true);
});
