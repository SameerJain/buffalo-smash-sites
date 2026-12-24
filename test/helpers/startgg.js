// a fake start.gg with no wait between requests
import { after } from 'node:test';
import { setRequestGap } from '../../src/startgg/queue.js';

// whatever the shell has, no test can use the real one
process.env.STARTGG_TOKEN = 'test-token';
setRequestGap(0);

const realFetch = globalThis.fetch;
after(() => { globalThis.fetch = realFetch; });

// respond gets { query, variables } and gives back the reply's data. one that throws reads as start.gg turning the request down
export function mockApi(respond) {
  globalThis.fetch = async (_url, options) => {
    try {
      const data = await respond(JSON.parse(options.body));
      return { ok: true, status: 200, json: async () => ({ data }) };
    } catch (err) {
      return { ok: true, status: 200, json: async () => ({ errors: [{ message: err.message }] }) };
    }
  };
}
