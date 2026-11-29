import express from 'express';
import { randomBytes } from 'node:crypto';
import { getAddress, verifyMessage } from 'ethers';

const CHALLENGE_TTL = 5 * 60 * 1000;
const SESSION_TTL = 60 * 60 * 1000;

export function createApp({ origins, serveDirectory } = {}) {
  const allowedOrigins = origins ?? ['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:3001', 'http://localhost:3001'];
  const challenges = new Map();
  const sessions = new Map();
  const app = express();
  app.use(express.json({ limit: '4kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && !allowedOrigins.includes(req.get('Origin'))) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    next();
  });

  function cookie(req, name) {
    const pair = (req.get('Cookie') || '').split('; ').find(item => item.startsWith(`${name}=`));
    return pair ? pair.slice(name.length + 1) : '';
  }

  function options(req, maxAge) {
    return { httpOnly: true, sameSite: 'strict', secure: req.get('Origin')?.startsWith('https://') ?? false, path: '/api', maxAge };
  }

  function purge() {
    const now = Date.now();
    for (const [key, item] of challenges) if (item.expires <= now) challenges.delete(key);
    for (const [key, item] of sessions) if (item.expires <= now) sessions.delete(key);
  }

  app.post('/api/challenge', (req, res) => {
    purge();
    if (challenges.size >= 1000) return res.status(503).json({ error: 'Too many pending challenges' });
    let address;
    try {
      address = getAddress(req.body?.address);
    } catch {
      return res.status(400).json({ error: 'Invalid wallet address' });
    }
    const id = randomBytes(32).toString('hex');
    const nonce = randomBytes(32).toString('hex');
    const message = `SKB CAVERNS login - THE HOLLOW / MINING EXPEDITION\nOrigin: ${req.get('Origin')}\nAddress: ${address}\nNetwork: Hoodi (560048)\nNonce: ${nonce}`;
    challenges.set(id, { address, message, origin: req.get('Origin'), expires: Date.now() + CHALLENGE_TTL });
    res.cookie('skb_challenge', id, options(req, CHALLENGE_TTL));
    res.json({ message });
  });

  app.post('/api/verify', (req, res) => {
    purge();
    const id = cookie(req, 'skb_challenge');
    const challenge = challenges.get(id);
    challenges.delete(id);
    res.clearCookie('skb_challenge', options(req));
    if (!challenge || typeof req.body?.signature !== 'string') {
      return res.status(400).json({ error: 'Challenge missing or expired' });
    }
    if (challenge.origin !== req.get('Origin')) return res.status(403).json({ error: 'Challenge origin mismatch' });
    let signer;
    try {
      signer = verifyMessage(challenge.message, req.body.signature);
    } catch {
      return res.status(401).json({ error: 'Invalid signature' });
    }
    if (signer !== challenge.address) return res.status(401).json({ error: 'Signature does not match wallet' });
    sessions.delete(cookie(req, 'skb_session'));
    const sessionId = randomBytes(32).toString('hex');
    const expires = Date.now() + SESSION_TTL;
    sessions.set(sessionId, { address: challenge.address, expires });
    res.cookie('skb_session', sessionId, options(req, SESSION_TTL));
    res.json({ address: challenge.address, expiresAt: expires });
  });

  app.get('/api/session', (req, res) => {
    purge();
    const session = sessions.get(cookie(req, 'skb_session'));
    if (!session) return res.status(401).json({ error: 'No active session' });
    res.json({ address: session.address, expiresAt: session.expires });
  });

  app.post('/api/logout', (req, res) => {
    sessions.delete(cookie(req, 'skb_session'));
    challenges.delete(cookie(req, 'skb_challenge'));
    res.clearCookie('skb_session', options(req));
    res.clearCookie('skb_challenge', options(req));
    res.status(204).end();
  });

  if (serveDirectory) app.use(express.static(serveDirectory));
  return app;
}
