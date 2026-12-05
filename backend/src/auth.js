import jwt from 'jsonwebtoken';
import { config } from './config.js';

// The Android admin app keeps its sign-in for 90 days (it runs in the background for notifications).
export function signAgentToken(agent, { app = false } = {}) {
  return jwt.sign({ sub: agent.id, name: agent.name, email: agent.email }, config.jwtSecret, {
    expiresIn: app ? '90d' : '12h',
  });
}

export function verifyAgentToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch {
    return null;
  }
}

export function requireAgent(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const agent = token && verifyAgentToken(token);
  if (!agent) return res.status(401).json({ error: 'Unauthorized' });
  req.agent = agent;
  next();
}
