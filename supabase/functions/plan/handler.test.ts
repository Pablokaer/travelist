import { assertEquals } from 'jsr:@std/assert@1';

import { PlanAssistant } from './assistant.ts';
import { parseAllowedEmails } from './access.ts';
import { createHandler, routeOf } from './handler.ts';
import { FakeChatModel, goodQuestion } from './test-fakes.ts';

const user = { id: 'user-1', email: 'tester@example.com' };
// The planner is in development (D-087): only the emails of PLAN_ALLOWED_EMAILS may use it.
const allowed = parseAllowedEmails('tester@example.com');
const createAllowedHandler = (planner: PlanAssistant) => createHandler(planner, allowed);
const post = (path: string, body: unknown) =>
  new Request(`http://localhost/functions/v1/plan/${path}`, {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

Deno.test('the route is the last segment of the path', () => {
  assertEquals(routeOf('http://x/functions/v1/plan/question'), 'question');
  assertEquals(routeOf('http://x/plan/rank/'), 'rank');
  assertEquals(routeOf('http://x/plan/access'), 'access');
  assertEquals(routeOf('http://x/plan'), null);
});

Deno.test('a question is answered as { question }', async () => {
  const handler = createAllowedHandler(new PlanAssistant(new FakeChatModel([goodQuestion])));
  const response = await handler(post('question', { language: 'en', answers: [] }), user);
  assertEquals(response.status, 200);
  assertEquals((await response.json()).question.kind, 'single');
});

Deno.test('a malformed body is a 400 that names the problem', async () => {
  const handler = createAllowedHandler(new PlanAssistant(new FakeChatModel([goodQuestion])));
  const response = await handler(post('question', { language: 'fr', answers: [] }), user);
  assertEquals(response.status, 400);
  assertEquals((await response.json()).message.includes('"fr"'), true);
  assertEquals((await handler(post('question', 'not json'), user)).status, 400);
});

Deno.test('without a model the planner answers 503 plan_unavailable', async () => {
  const response = await createAllowedHandler(new PlanAssistant(null))(
    post('question', { language: 'en', answers: [] }),
    user,
  );
  assertEquals([response.status, (await response.json()).error], [503, 'plan_unavailable']);
});

Deno.test('an unknown route is 404 and a GET is 405', async () => {
  const handler = createAllowedHandler(new PlanAssistant(null));
  assertEquals((await handler(post('other', {}), user)).status, 404);
  const get = new Request('http://localhost/plan/question');
  assertEquals((await handler(get, user)).status, 405);
});

Deno.test('access says whether the signed-in user may use the planner', async () => {
  const handler = createAllowedHandler(new PlanAssistant(null));
  const mine = await handler(post('access', {}), user);
  assertEquals([mine.status, await mine.json()], [200, { allowed: true }]);
  const other = await handler(post('access', {}), { id: 'user-2', email: 'other@example.com' });
  assertEquals([other.status, await other.json()], [200, { allowed: false }]);
});

Deno.test('a user outside the allow list gets 403 plan_in_development, and the model is not called', async () => {
  const model = new FakeChatModel([goodQuestion]);
  const handler = createAllowedHandler(new PlanAssistant(model));
  const outsider = { id: 'user-2', email: 'other@example.com' };
  const response = await handler(post('question', { language: 'en', answers: [] }), outsider);
  assertEquals([response.status, (await response.json()).error], [403, 'plan_in_development']);
  assertEquals(model.calls.length, 0);
});
