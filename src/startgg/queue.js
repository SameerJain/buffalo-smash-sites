// every start.gg request goes through query() here, one at a time. it's the Sama-tracker bot's queue without the parts for
// discord commands and several servers

const API_URL = 'https://api.start.gg/gql/alpha';

export const ULTIMATE = 1386;
export const MELEE = 1;

export function chunk(list, size) {
  const groups = [];
  for (let i = 0; i < list.length; i += size) groups.push(list.slice(i, i + size));
  return groups;
}

// start.gg allows 80 requests a minute, and the live bot is on the same token. the scrapes set a slower gap than this
const waiting = [];
let requestGap = 800;
let nextSlot = 0;
let timer = null;

// tests set this to 0
export function setRequestGap(ms) {
  requestGap = ms;
}

function takeTurn() {
  return new Promise((resolve) => {
    waiting.push(resolve);
    sendNext();
  });
}

function sendNext() {
  if (timer || !waiting.length) return;
  timer = setTimeout(() => {
    timer = null;
    // a 429 pushed everything back since this was scheduled
    if (Date.now() < nextSlot) return sendNext();
    nextSlot = Date.now() + requestGap;
    waiting.shift()();
    sendNext();
  }, Math.max(0, nextSlot - Date.now()));
}

export async function query(text, variables, retries = 2) {
  await takeTurn();

  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.STARTGG_TOKEN}`,
      },
      body: JSON.stringify({ query: text, variables }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    // a slow request can time out even when start.gg is fine, so those retry within the same budget
    if (retries > 0) return query(text, variables, retries - 1);
    throw new Error(`start.gg didn't respond (${err.message})`);
  }
  // got limited, probably by the bot on the same token. everything waits
  if (res.status === 429 && retries > 0) {
    nextSlot = Date.now() + 15_000;
    return query(text, variables, retries - 1);
  }
  // start.gg's servers hiccup now and then, so a 502 gets the same retries as a timeout
  if (res.status >= 500 && retries > 0) return query(text, variables, retries - 1);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`start.gg: ${body.message ?? `HTTP ${res.status}`}`);
  if (body.errors) throw new Error(`start.gg: ${body.errors[0].message}`);
  // an answer with no data isn't "nothing found", and taking it as that could empty what's saved
  if (!body.data && retries > 0) return query(text, variables, retries - 1);
  if (!body.data) throw new Error('start.gg answered with no data');
  return body.data;
}

// getPage(n) resolves to { totalPages, ... }. page 1 says how many there are, then the rest get asked
// for at once. the rate limit spaces them out, so nothing waits on the response before it
export async function allPages(getPage) {
  const first = await getPage(1);
  const rest = [];
  for (let page = 2; page <= first.totalPages; page++) rest.push(getPage(page));
  return [first, ...await Promise.all(rest)];
}

// start.gg's 1000 object limit counts what comes back, so a size that fits most players can still go over
// for one with more on their sets. getPage(page, perPage) resolves to { totalPages, nodes, ... }. a page that
// goes over gets asked for again as smaller pages covering the same sets, 40 as two 20s, 30 as two 15s and
// 15 as three 5s, so callers keep the page numbers they asked for. anything else on the page comes from its
// first part, which is the same page 1 when it's page 1
export async function fitPage(getPage, page, perPage) {
  try {
    return await getPage(page, perPage);
  } catch (err) {
    if (perPage <= 5 || !err.message.includes('complexity')) throw err;
    let parts = 2;
    while (perPage % parts) parts++;
    const size = perPage / parts;
    const pieces = await Promise.all(Array.from({ length: parts }, (_, i) => fitPage(getPage, (page - 1) * parts + i + 1, size)));
    return {
      ...pieces[0],
      totalPages: Math.ceil(Math.max(...pieces.map((piece) => piece.totalPages)) / parts),
      nodes: pieces.flatMap((piece) => piece.nodes),
    };
  }
}

// ids go straight into the query text, so only numeric start.gg ids get through
function cleanId(id) {
  const text = String(id);
  if (!/^\d+$/.test(text)) throw new Error('bad start.gg id');
  return text;
}

// one field per id for a query that looks up several, named by prefix and id so the reply reads back by id,
// like p123: player(id: 123) { ... }
export function aliases(group, prefix, field, body) {
  return group.map((id) => `${prefix}${cleanId(id)}: ${field}(id: ${cleanId(id)}) { ${body} }`).join('\n');
}

// { totalPages, nodes } out of a paginated start.gg connection, which is null if what it's on is gone
function connectionPage(connection) {
  return { totalPages: connection?.pageInfo?.totalPages ?? 0, nodes: connection?.nodes ?? [] };
}

// a getPage for fitPage: the query with page and perPage added to its variables, and pick finding the
// connection in the reply
export function pagesOf(text, variables, pick) {
  return async (page, perPage) => connectionPage(pick(await query(text, { ...variables, page, perPage })));
}
