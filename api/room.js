// ============================================================
// Vercel serverless function — lightweight live multiplayer room
// relay (presence, character variant, scores, emotes).
// Mirrors the Vite dev/preview middleware in vite.config.js.
// ============================================================
const rooms = new Map();
const STALE_MS = 12000;
const MAX_ROOMS = 80;

function cleanRoom(code) {
  const key = String(code || 'DG88').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'DG88';
  if (!rooms.has(key)) {
    if (rooms.size >= MAX_ROOMS) rooms.delete(rooms.keys().next().value);
    rooms.set(key, { players: new Map(), events: [] });
  }
  const room = rooms.get(key);
  const now = Date.now();
  for (const [id, p] of room.players) {
    if (now - p.updatedAt > STALE_MS) room.players.delete(id);
  }
  room.events = room.events.filter(ev => now - ev.at < 15000).slice(-12);
  return { key, room, now };
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { return {}; }
  }
  return body;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method === 'GET') {
    const { key, room } = cleanRoom(req.query?.room);
    return res.status(200).json({ room: key, players: [...room.players.values()], events: room.events });
  }

  if (req.method === 'POST') {
    const body = parseBody(req.body);
    const { key, room, now } = cleanRoom(body.room);
    if (body.leave && body.id) {
      room.players.delete(String(body.id).slice(0, 32));
    } else if (body.player?.id) {
      const p = body.player;
      const id = String(p.id).slice(0, 32);
      room.players.set(id, {
        id,
        name: String(p.name || 'Classmate').replace(/[<>]/g, '').slice(0, 16),
        variant: String(p.variant || 'classic').slice(0, 16),
        x: Number(p.x) || 0,
        z: Number(p.z) || 0,
        ry: Number(p.ry) || 0,
        score: Math.max(0, Math.round(Number(p.score) || 0)),
        chests: Math.max(0, Math.round(Number(p.chests) || 0)),
        moving: Boolean(p.moving),
        emote: p.emote ? String(p.emote).slice(0, 8) : '',
        emoteAt: Number(p.emoteAt) || 0,
        updatedAt: now,
      });
    }
    if (body.event?.text) {
      room.events.push({
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        text: String(body.event.text).replace(/[<>]/g, '').slice(0, 80),
        at: now,
      });
    }
    return res.status(200).json({ room: key, players: [...room.players.values()], events: room.events });
  }

  return res.status(405).json({ error: 'method not allowed' });
}
