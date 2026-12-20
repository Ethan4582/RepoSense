import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';
import { fetchPublicWiki } from '../src/lib/fetch-public-wiki';

afterEach(() => vi.restoreAllMocks());

for (const [name, statuses, expected] of [
  ['recovers after an edge error', [500, 200], 200],
  ['recovers after a network error', [null, 200], 200],
  ['respects missing or private wikis', [404], 404],
  ['respects rate limits', [429], 429],
  ['bounds retries during an outage', [500, 502, 503], 503],
] as const) {
  test(name, async () => {
    let attempt = 0;
    const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      const status = statuses[attempt++];
      if (status === null) throw new TypeError('Network unavailable');
      return new Response(null, { status: status ?? 500 });
    });
    const result = await fetchPublicWiki('/wiki', new AbortController().signal);
    assert.equal(result.status, expected);
    assert.equal(request.mock.calls.length, statuses.length);
  });
}

test('navigation cancels pending retries', async () => {
  const controller = new AbortController();
  const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    controller.abort();
    throw controller.signal.reason;
  });
  await assert.rejects(fetchPublicWiki('/wiki', controller.signal), { name: 'AbortError' });
  assert.equal(request.mock.calls.length, 1);
});
