import jwt from 'jsonwebtoken';
import { config } from './config.js';

export function signAgentToken(agent) {
  return jwt.sign({ sub: agent.id, name: agent.name, email: agent.email }, config.jwtSecret, {
    expiresIn: '12h',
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
