// End-to-end check of the room against `npm run dev` (http://localhost:8788). Run: node test/room-live.mjs
const BASE = process.env.ROOMS_URL ?? 'http://localhost:8788';
const WS = BASE.replace(/^http/, 'ws');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = (code, name, rid) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS}/rooms/${code}/ws?name=${encodeURIComponent(name)}${rid ? `&rid=${rid}` : ''}`);
    const c = { ws, inbox: [], closedWith: null };
    ws.onmessage = (e) => c.inbox.push(e.data === 'pong' ? 'pong' : JSON.parse(e.data));
    ws.onopen = () => resolve(c);
    ws.onerror = () => reject(new Error(`could not join as ${name}`));
    ws.onclose = (e) => { c.closedWith = e.code; };
  });
const welcome = (c) => c.inbox.find((m) => m.t === 'welcome');
const results = [];
const check = (label, ok) => { results.push(`${ok ? 'PASS' : 'FAIL'} ${label}`); };

const { code } = await (await fetch(`${BASE}/rooms`, { method: 'POST' })).json();
check(`room code ${code}`, /^[A-Z]{4}$/.test(code));
let host = await open(code, 'Ayşe');
let guest = await open(code, 'Mert');
await wait(300);
check('host is seat 0', welcome(host)?.seat === 0);
check('guest is seat 1 and gets a rejoin key', welcome(guest)?.seat === 1 && typeof welcome(guest)?.rid === 'string');
check('roster lists both', host.inbox.filter((m) => m.t === 'roster').at(-1)?.players.length === 2);
host.ws.send('ping');
await wait(200);
check('ping is answered with pong', host.inbox.includes('pong'));

guest.ws.send(JSON.stringify({ t: 'intent', station: 'grill-1' }));
host.ws.send(JSON.stringify({ t: 'state', s: { coins: 14 } }));
await wait(300);
check('guest intent reaches the host with its seat', host.inbox.some((m) => m.t === 'intent' && m.station === 'grill-1' && m.from === 1));
check('host state reaches the guest', guest.inbox.some((m) => m.t === 'state' && m.s.coins === 14));

// A weak connection: the guest drops (no clean close) and comes back with its key.
const gRid = welcome(guest).rid;
guest.ws.close(4001, 'silent');
await wait(300);
const p3 = await open(code, 'C');
await wait(200);
check('a dropped guest’s seat is held (newcomer gets seat 2)', welcome(p3)?.seat === 2);
guest = await open(code, 'Mert', gRid);
await wait(200);
check('the guest rejoins its own seat', welcome(guest)?.seat === 1);

// The host drops: guests are told to wait, not that the room ended; the host comes back.
const hRid = welcome(host).rid;
host.ws.close(4001, 'silent');
await wait(400);
check('guests hear the host is away', guest.inbox.some((m) => m.t === 'away' && m.seat === 0));
check('…and the room is still open', guest.closedWith === null);
host = await open(code, 'Ayşe', hRid);
await wait(300);
check('the host rejoins seat 0 and guests hear it is back', welcome(host)?.seat === 0 && guest.inbox.some((m) => m.t === 'back'));

const p4 = await open(code, 'D');
const x = await open(code, 'X');
await wait(300);
check('a fifth player is told the room is full (4409)', x.closedWith === 4409 && x.inbox.some((m) => m.t === 'end' && m.why === 'full'));
const z = await open('ZZZZ', 'X');
await wait(300);
check('an unknown room says so (4404)', z.closedWith === 4404);

for (let i = 0; i < 30; i++) p4.ws.send(JSON.stringify({ t: 'intent', seat: 0 }));
await wait(500);
check('a flooding client is cut off (4429)', p4.closedWith === 4429);

host.ws.send('{"t":"leave"}');
await wait(2000);
check('guests are told the room ended when the host leaves on purpose', [guest, p3].every((c) => c.inbox.some((m) => m.t === 'end' && m.why === 'host-left')));
check('…and their sockets are closing or closed (local workerd leaves them CLOSING)', [guest, p3].every((c) => c.closedWith === 4410 || [2, 3].includes(c.ws.readyState)));
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
