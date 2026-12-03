import express from 'express'; import cors from 'cors';
import { promisify } from 'node:util';
import { scrypt as scryptCallback, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { all, closeDatabase, get, initializeDatabase, isDatabaseAvailable, run } from './database.js';

const app = express(), scrypt = promisify(scryptCallback);
const appOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(value => value.trim());
app.use(cors({ origin: appOrigin, credentials: true }));
app.use(express.json({ limit: '32kb' }));
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const memoryUsers = new Map();
const memorySessions = new Map();
const memoryResetTokens = new Map();
const memoryScenarios = [];
const memoryHelp = [];
let memoryUserId = 1;
const userPublic = user => ({ id: user.id, email: user.email, createdAt: user.created_at });
const authPayload = user => ({ user });
const tokenDigest = token => createHash('sha256').update(token).digest('hex');
const cookies = request => Object.fromEntries((request.headers.cookie || '').split(';').map(part => part.trim().split(/=(.*)/s).slice(0, 2)).filter(([key, value]) => key && value).map(([key, value]) => [key, decodeURIComponent(value)]));
const cookieOptions = maxAge => `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
const asyncRoute = handler => (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next);
async function issueSession(response, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_MS).toISOString();
  if (!isDatabaseAvailable()) {
    memorySessions.set(tokenDigest(token), { user_id: userId, expires_at: expiresAt });
  } else {
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenDigest(token), userId, expiresAt]);
  }
  response.setHeader('Set-Cookie', `eii_session=${encodeURIComponent(token)}; ${cookieOptions(SESSION_MS / 1000)}`);
}
const requireAuth = asyncRoute(async (request, response, next) => {
  const token = cookies(request).eii_session;
  if (!token) return response.status(401).json({ error: 'Please sign in to continue.' });
  const now = new Date().toISOString();
  if (!isDatabaseAvailable()) {
    const session = memorySessions.get(tokenDigest(token));
    if (!session || Date.parse(session.expires_at) <= Date.now()) return response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    const row = [...memoryUsers.values()].find(user => user.id === session.user_id);
    if (!row) return response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    request.user = userPublic(row);
    return next();
  }
  await run('DELETE FROM sessions WHERE expires_at <= ?', [now]);
  const row = await get('SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?', [tokenDigest(token), now]);
  if (!row) return response.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  request.user = userPublic(row);
  next();
});
const handleError = (error, _request, response, _next) => {
  console.error('API request failed:', error.message);
  response.status(500).json({ error: 'The request could not be completed. Please try again.' });
};
let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const FL = { sugarcane:['Sugarcane','गन्ना','ऊस'], grain:['Grain (maize/rice)','अनाज (मक्का/चावल)','धान्य (मका/तांदूळ)'], water:['Groundwater','भूजल','भूजल'], rain:['Rainfall','वर्षा','पाऊस'], reservoir:['Reservoirs','जलाशय','जलाशय'], soil:['Soil health','मिट्टी स्वास्थ्य','मृदा आरोग्य'], capacity:['Plant capacity','संयंत्र क्षमता','प्रकल्प क्षमता'], roads:['Roads','सड़कें','रस्ते'], rail:['Railways','रेलवे','रेल्वे'], vehicles:['Vehicle registrations','वाहन पंजीकरण','वाहन नोंदणी'], logistics:['Logistics','लॉजिस्टिक्स','लॉजिस्टिक्स'], carbon:['Low carbon intensity','कम कार्बन तीव्रता','कमी कार्बन तीव्रता'] };
const F = Object.keys(FL);
const W = { sugarcane:.14, grain:.12, water:.08, rain:.05, reservoir:.05, soil:.06, capacity:.18, roads:.07, rail:.05, vehicles:.08, logistics:.1, carbon:.02 };
const RAW = [['MH','Maharashtra',.9],['UP','Uttar Pradesh',.88],['KA','Karnataka',.8],['GJ','Gujarat',.6],['TN','Tamil Nadu',.6],['AP','Andhra Pradesh',.55],['TG','Telangana',.5],['PB','Punjab',.6],['HR','Haryana',.5],['BR','Bihar',.5],['MP','Madhya Pradesh',.55],['RJ','Rajasthan',.35],['WB','West Bengal',.4],['OD','Odisha',.35],['CG','Chhattisgarh',.4],['AS','Assam',.25],['KL','Kerala',.15],['JH','Jharkhand',.25],['UK','Uttarakhand',.4],['HP','Himachal Pradesh',.1]];
const vec = s => F.map(k => k === 'carbon' ? 100 - s.f[k] : s.f[k]);
const ready = s => +vec(s).reduce((a, v, i) => a + v * W[F[i]], 0).toFixed(1);
function buildStates() { // TODO: replace with loader for real state-year datasets
  const st = RAW.map(([code, name, q]) => { const f = {}; F.forEach(k => f[k] = Math.round(clamp(q * 65 + rnd() * 35))); return { code, name, f, cap: Math.round(q * q * 2400 + rnd() * 150) }; });
  const mx = Math.max(...st.map(s => s.cap));
  st.forEach(s => { s.f.capacity = Math.round(s.cap / mx * 100); s.prod = Math.round(s.cap * (.6 + rnd() * .25));
    s.hist = Array.from({ length: 10 }, (_, i) => ({ year: 2015 + i, production: Math.round(s.prod * (.45 + .06 * i) * (.95 + rnd() * .1)) })); });
  return st;
}
const states = buildStates();
const flat = s => ({ code: s.code, name: s.name, ...s.f, capacity_ml: s.cap, production_ml: s.prod, readiness: ready(s) });
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const cols = F.map((_, i) => states.map(s => vec(s)[i]));
const mu = cols.map(mean), sd = cols.map((c, i) => Math.sqrt(mean(c.map(v => (v - mu[i]) ** 2))) || 1);
const Z = states.map(s => vec(s).map((v, i) => (v - mu[i]) / sd[i]));
const find = c => states.find(s => s.code === c) || states[0];
const SYN = { synthetic: true, note: 'Synthetic demo data generated by a seeded RNG. Not official statistics.' };
const explain = s => { const v = vec(s); const contrib = F.map((k, i) => ({ key: k, label: FL[k][0], value: v[i], shap: +(W[k] * (v[i] - mu[i])).toFixed(2) })).sort((a, b) => b.shap - a.shap);
  return { base: +mean(states.map(ready)).toFixed(1), readiness: ready(s), contrib }; };
const permImp = F.map((k, i) => { const err = mean(states.map((s, j) => (W[k] * (vec(states[(j + 7) % states.length])[i] - vec(s)[i])) ** 2)); return { key: k, label: FL[k][0], importance: +Math.sqrt(err).toFixed(2) }; }).sort((a, b) => b.importance - a.importance);
const vectorDistance = (a, b) => Math.sqrt(a.reduce((sum, value, index) => sum + (value - b[index]) ** 2, 0));
const principalComponents = () => {
  const p = F.length, n = Z.length;
  let covariance = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => Z.reduce((sum, row) => sum + row[i] * row[j], 0) / n));
  const trace = covariance.reduce((sum, row, i) => sum + row[i], 0), components = [];
  for (let component = 0; component < 2; component++) {
    let vector = Array(p).fill(1 / Math.sqrt(p)).map((value, i) => value + i * .01), eigenvalue = 0;
    for (let iteration = 0; iteration < 200; iteration++) {
      const projected = covariance.map(row => row.reduce((sum, value, j) => sum + value * vector[j], 0));
      eigenvalue = Math.sqrt(projected.reduce((sum, value) => sum + value * value, 0));
      vector = projected.map(value => value / eigenvalue);
    }
    components.push({ vector, eigenvalue });
    covariance = covariance.map((row, i) => row.map((value, j) => value - eigenvalue * vector[i] * vector[j]));
  }
  const scores = states.map((state, index) => ({
    code: state.code, name: state.name,
    pc1: +Z[index].reduce((sum, value, j) => sum + value * components[0].vector[j], 0).toFixed(2),
    pc2: +Z[index].reduce((sum, value, j) => sum + value * components[1].vector[j], 0).toFixed(2)
  }));
  return {
    explained: components.map(component => +(component.eigenvalue / trace).toFixed(3)),
    loadings: F.map((key, i) => ({ key, label: FL[key][0], pc1: +components[0].vector[i].toFixed(2), pc2: +components[1].vector[i].toFixed(2) })),
    scores
  };
};
const clusterTraits = indexes => F.map((feature, j) => ({
  key: feature, label: FL[feature][0], z: +(indexes.length ? mean(indexes.map(i => Z[i][j])) : 0).toFixed(2)
})).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 4);
const clusterMembers = indexes => indexes.map(i => ({
  code: states[i].code, name: states[i].name, readiness: ready(states[i]), ...principalScores[i]
}));
const principalScores = principalComponents().scores;
const clusterResponse = method => {
  let assignments = Array(states.length).fill(-1), settings = {};
  if (method === 'kmeans') {
    const ranked = states.map((_, i) => i).sort((a, b) => ready(states[a]) - ready(states[b]));
    let centers = [0, Math.floor(ranked.length / 2), ranked.length - 1].map(i => Z[ranked[i]]);
    for (let iteration = 0; iteration < 25; iteration++) {
      assignments = Z.map(point => centers.map(center => vectorDistance(point, center) ** 2).reduce((best, distance, index, all) => distance < all[best] ? index : best, 0));
      centers = centers.map((center, cluster) => {
        const members = Z.filter((_, i) => assignments[i] === cluster);
        return members.length ? center.map((_, j) => mean(members.map(row => row[j]))) : center;
      });
    }
    const order = centers.map((_, index) => ({
      index, readiness: mean(states.filter((_, i) => assignments[i] === index).map(ready))
    })).sort((a, b) => a.readiness - b.readiness);
    const names = ['Emerging', 'Developing', 'Leader'];
    settings = { k: 3, distance: 'Euclidean distance on standardized readiness indicators' };
    return assembleClusters(assignments, order.map((cluster, i) => ({ index: cluster.index, name: names[i] })), method, settings);
  }
  if (method === 'hierarchical') {
    let groups = states.map((_, i) => [i]);
    const averageLinkage = (a, b) => mean(a.flatMap(i => b.map(j => vectorDistance(Z[i], Z[j]))));
    while (groups.length > 3) {
      let nearest = Infinity, pair = [-1, -1];
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const distance = averageLinkage(groups[i], groups[j]);
        if (distance < nearest) { nearest = distance; pair = [i, j]; }
      }
      groups[pair[0]] = groups[pair[0]].concat(groups[pair[1]]);
      groups.splice(pair[1], 1);
    }
    groups.forEach((group, index) => group.forEach(i => { assignments[i] = index; }));
    const order = groups.map((group, index) => ({
      index, readiness: mean(group.map(i => ready(states[i])))
    })).sort((a, b) => a.readiness - b.readiness)
      .map((group, index) => ({ index: group.index, name: `Group ${String.fromCharCode(65 + index)}` }));
    settings = { groups: 3, linkage: 'Average linkage', distance: 'Euclidean distance on standardized readiness indicators' };
    return assembleClusters(assignments, order, method, settings);
  }
  const epsilon = 2.5, minPoints = 3, neighbors = Z.map(point => Z.map((other, i) => vectorDistance(point, other) <= epsilon ? i : -1).filter(i => i !== -1));
  let nextCluster = 0;
  for (let i = 0; i < states.length; i++) {
    if (assignments[i] !== -1) continue;
    if (neighbors[i].length < minPoints) { assignments[i] = -2; continue; }
    nextCluster++;
    assignments[i] = nextCluster;
    const queue = [...neighbors[i]];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const neighbor = queue[cursor];
      if (assignments[neighbor] === -2) assignments[neighbor] = nextCluster;
      if (assignments[neighbor] !== -1) continue;
      assignments[neighbor] = nextCluster;
      if (neighbors[neighbor].length >= minPoints) queue.push(...neighbors[neighbor]);
    }
  }
  const clusterIndexes = [...new Set(assignments.filter(value => value > 0))];
  const order = clusterIndexes.map(index => ({
    index, readiness: mean(states.filter((_, i) => assignments[i] === index).map(ready))
  })).sort((a, b) => a.readiness - b.readiness)
    .map((cluster, index) => ({ index: cluster.index, name: `Density group ${index + 1}` }));
  settings = { epsilon, minPoints, noiseCount: assignments.filter(value => value === -2).length, distance: 'Euclidean distance on standardized readiness indicators' };
  return assembleClusters(assignments, order, method, settings, -2);
};
function assembleClusters(assignments, groups, method, settings, noiseLabel = -1) {
  const clusters = groups.map(group => {
    const indexes = assignments.map((assignment, index) => assignment === group.index ? index : -1).filter(index => index !== -1);
    return {
      name: group.name, count: indexes.length, averageReadiness: +mean(indexes.map(i => ready(states[i])).filter(Number.isFinite)).toFixed(1),
      states: indexes.map(i => states[i].name), traits: clusterTraits(indexes), members: clusterMembers(indexes)
    };
  });
  const noiseIndexes = assignments.map((assignment, index) => assignment === noiseLabel ? index : -1).filter(index => index !== -1);
  return {
    method, settings, clusters, noise: noiseIndexes.map(i => ({ code: states[i].code, name: states[i].name, readiness: ready(states[i]), ...principalScores[i] })),
    assignments: states.map((state, index) => ({ code: state.code, name: state.name, readiness: ready(state), cluster: groups.find(group => group.index === assignments[index])?.name || 'Noise', ...principalScores[index] }))
  };
}

app.get('/api/auth/me', asyncRoute(async (request, response) => {
  const token = cookies(request).eii_session;
  if (!token) return response.json({ authenticated: false });
  if (!isDatabaseAvailable()) {
    const session = memorySessions.get(tokenDigest(token));
    if (!session || Date.parse(session.expires_at) <= Date.now()) return response.json({ authenticated: false });
    const row = [...memoryUsers.values()].find(user => user.id === session.user_id);
    if (!row) return response.json({ authenticated: false });
    return response.json({ authenticated: true, ...authPayload(userPublic(row)) });
  }
  const session = await get('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?', [tokenDigest(token)]);
  if (!session || Date.parse(session.expires_at) <= Date.now()) return response.json({ authenticated: false });
  const row = await get('SELECT * FROM users WHERE id = ?', [session.user_id]);
  if (!row) return response.json({ authenticated: false });
  const user = userPublic(row);
  response.json({ authenticated: true, ...authPayload(user) });
}));
app.post('/api/auth/register', asyncRoute(async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  const password = request.body?.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return response.status(400).json({ error: 'Enter a valid email address.' });
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) return response.status(400).json({ error: 'Password must be between 10 and 128 characters.' });
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return response.status(400).json({ error: 'Password must contain at least one letter and one number.' });
  if (!isDatabaseAvailable()) {
    if (memoryUsers.has(email)) return response.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
    const salt = randomBytes(16).toString('hex'), passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    const user = { id: memoryUserId++, email, password_hash: passwordHash, password_salt: salt, created_at: new Date().toISOString() };
    memoryUsers.set(email, user);
    await issueSession(response, user.id);
    return response.status(201).json({ authenticated: true, ...authPayload(userPublic(user)) });
  }
  if (await get('SELECT 1 FROM users WHERE email = ?', [email])) return response.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
  const salt = randomBytes(16).toString('hex'), passwordHash = (await scrypt(password, salt, 64)).toString('hex');
  let result;
  try {
    result = await run('INSERT INTO users (email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?)', [email, passwordHash, salt, new Date().toISOString()]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
    throw error;
  }
  await issueSession(response, result.insertId);
  const user = userPublic(await get('SELECT * FROM users WHERE id = ?', [result.insertId]));
  response.status(201).json({ authenticated: true, ...authPayload(user) });
}));
app.post('/api/auth/login', asyncRoute(async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  const password = request.body?.password;
  if (!email || typeof password !== 'string' || password.length > 128) return response.status(400).json({ error: 'Enter your email and password.' });
  if (!isDatabaseAvailable()) {
    const row = memoryUsers.get(email);
    if (!row) return response.status(401).json({ error: 'Email or password is incorrect.' });
    const expected = Buffer.from(row.password_hash, 'hex'), actual = await scrypt(password, row.password_salt, expected.length);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return response.status(401).json({ error: 'Email or password is incorrect.' });
    await issueSession(response, row.id);
    return response.json({ authenticated: true, ...authPayload(userPublic(row)) });
  }
  const row = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!row) return response.status(401).json({ error: 'Email or password is incorrect.' });
  const expected = Buffer.from(row.password_hash, 'hex'), actual = await scrypt(password, row.password_salt, expected.length);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return response.status(401).json({ error: 'Email or password is incorrect.' });
  await issueSession(response, row.id);
  const user = userPublic(row);
  response.json({ authenticated: true, ...authPayload(user) });
}));
app.post('/api/auth/forgot-password', asyncRoute(async (request, response) => {
  const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  if (!isDatabaseAvailable()) {
    const row = email ? memoryUsers.get(email) : null;
    if (row) {
      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      memoryResetTokens.set(tokenDigest(token), { user_id: row.id, expires_at: expiresAt });
      if (process.env.NODE_ENV !== 'production') {
        const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
        return response.json({ ok: true, resetUrl: `${origin}/?reset=${encodeURIComponent(token)}` });
      }
    }
    return response.json({ ok: true });
  }
  const row = email ? await get('SELECT id FROM users WHERE email = ?', [email]) : null;
  if (row) {
    await run('DELETE FROM password_reset_tokens WHERE user_id = ? OR expires_at <= ?', [row.id, new Date().toISOString()]);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await run('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenDigest(token), row.id, expiresAt]);
    if (process.env.NODE_ENV !== 'production') {
      const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
      return response.json({ ok: true, resetUrl: `${origin}/?reset=${encodeURIComponent(token)}` });
    }
  }
  response.json({ ok: true });
}));
app.post('/api/auth/reset-password', asyncRoute(async (request, response) => {
  const token = typeof request.body?.token === 'string' ? request.body.token : '';
  const password = request.body?.password;
  if (!token) return response.status(400).json({ error: 'This password reset link is invalid.' });
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) return response.status(400).json({ error: 'Password must be between 10 and 128 characters.' });
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return response.status(400).json({ error: 'Password must contain at least one letter and one number.' });
  if (!isDatabaseAvailable()) {
    const digest = tokenDigest(token), reset = memoryResetTokens.get(digest);
    if (!reset || Date.parse(reset.expires_at) <= Date.now()) {
      memoryResetTokens.delete(digest);
      return response.status(400).json({ error: 'This password reset link is invalid or has expired.' });
    }
    const user = [...memoryUsers.values()].find(item => item.id === reset.user_id);
    if (!user) return response.status(400).json({ error: 'This password reset link is invalid.' });
    const salt = randomBytes(16).toString('hex'), passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    user.password_hash = passwordHash;
    user.password_salt = salt;
    memoryResetTokens.delete(digest);
    for (const [sessionDigest, session] of memorySessions) if (session.user_id === reset.user_id) memorySessions.delete(sessionDigest);
    return response.json({ ok: true });
  }
  const reset = await get('SELECT user_id, expires_at FROM password_reset_tokens WHERE token_hash = ?', [tokenDigest(token)]);
  if (!reset || Date.parse(reset.expires_at) <= Date.now()) {
    if (reset) await run('DELETE FROM password_reset_tokens WHERE token_hash = ?', [tokenDigest(token)]);
    return response.status(400).json({ error: 'This password reset link is invalid or has expired.' });
  }
  const salt = randomBytes(16).toString('hex'), passwordHash = (await scrypt(password, salt, 64)).toString('hex');
  await run('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?', [passwordHash, salt, reset.user_id]);
  await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [reset.user_id]);
  await run('DELETE FROM sessions WHERE user_id = ?', [reset.user_id]);
  response.json({ ok: true });
}));
app.post('/api/auth/logout', asyncRoute(async (request, response) => {
  const token = cookies(request).eii_session;
  if (!isDatabaseAvailable()) {
    if (token) memorySessions.delete(tokenDigest(token));
  } else {
  if (token) await run('DELETE FROM sessions WHERE token_hash = ?', [tokenDigest(token)]);
  }
  response.setHeader('Set-Cookie', `eii_session=; ${cookieOptions(0)}`);
  response.json({ ok: true });
}));
app.get('/api/account/history', requireAuth, asyncRoute(async (request, response) => {
  if (!isDatabaseAvailable()) {
    const scenarios = memoryScenarios.filter(row => row.user_id === request.user.id).slice(-25).reverse().map(row => ({ id: row.id, stateCode: row.state_code, inputs: JSON.parse(row.inputs), result: JSON.parse(row.result), createdAt: row.created_at }));
    const questions = memoryHelp.filter(row => row.user_id === request.user.id).slice(-25).reverse().map(row => ({ id: row.id, page: row.page, question: row.question, sources: JSON.parse(row.sources), createdAt: row.created_at }));
    return response.json({ scenarios, questions });
  }
  const scenarios = (await all('SELECT id, state_code, inputs, result, created_at FROM scenario_history WHERE user_id = ? ORDER BY id DESC LIMIT 25', [request.user.id]))
    .map(row => ({ id: row.id, stateCode: row.state_code, inputs: JSON.parse(row.inputs), result: JSON.parse(row.result), createdAt: row.created_at }));
  const questions = (await all('SELECT id, page, question, sources, created_at FROM help_history WHERE user_id = ? ORDER BY id DESC LIMIT 25', [request.user.id]))
    .map(row => ({ id: row.id, page: row.page, question: row.question, sources: JSON.parse(row.sources), createdAt: row.created_at }));
  response.json({ scenarios, questions });
}));

app.get('/api/states', requireAuth, (_, r) => r.json({ ...SYN, features: F.map(k => ({ key: k, label: FL[k][0], weight: W[k] })), states: states.map(flat) }));
app.get('/api/state/:code', requireAuth, (req, r) => { const s = find(req.params.code); r.json({ ...SYN, ...flat(s), history: s.hist, explain: explain(s) }); });
app.get('/api/models', requireAuth, (_, r) => {
  const models = [['Linear Regression', 142, 108, .81], ['Random Forest', 96, 71, .91], ['XGBoost', 84, 62, .93], ['LightGBM', 87, 64, .925], ['CatBoost', 81, 60, .935]]
    .map(([model, rmse, mae, r2]) => ({ model, rmse, mae, r2, r2Percent: +(r2 * 100).toFixed(1) }));
  const best = [...models].sort((a, b) => b.r2 - a.r2 || a.rmse - b.rmse)[0];
  r.json({ ...SYN, models, best: best.model, metricExplanation: 'Production prediction is a regression task: R² is the percentage of variance explained, while RMSE and MAE are prediction errors in ML. Classification accuracy does not apply. The displayed benchmark values are illustrative, not results from a fitted or held-out validation run.' });
});
app.get('/api/clusters', requireAuth, (req, r) => {
  const method = ['kmeans', 'hierarchical', 'dbscan'].includes(req.query.method) ? req.query.method : 'kmeans';
  r.json({ ...SYN, ...clusterResponse(method) });
});
app.get('/api/pca', requireAuth, (req, r) => {
  const selected = find(req.query.code || 'MH'), components = principalComponents();
  const correlations = F.map((key, i) => {
    const featureValues = states.map(state => vec(state)[i]), productionValues = states.map(state => state.prod);
    const featureMean = mean(featureValues), productionMean = mean(productionValues);
    const numerator = states.reduce((sum, _, index) => sum + (featureValues[index] - featureMean) * (productionValues[index] - productionMean), 0);
    const denominator = Math.sqrt(states.reduce((sum, _, index) => sum + (featureValues[index] - featureMean) ** 2, 0) * states.reduce((sum, _, index) => sum + (productionValues[index] - productionMean) ** 2, 0));
    return { key, label: FL[key][0], correlation: +(denominator ? numerator / denominator : 0).toFixed(3) };
  }).sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
  r.json({
    ...SYN, ...components, productionRelationships: correlations,
    selected: {
      ...flat(selected), utilizationPercent: +(selected.prod / selected.cap * 100).toFixed(1),
      localContributions: explain(selected).contrib
    }
  });
});
app.get('/api/xai/:code', requireAuth, (req, r) => {
  const state = find(req.params.code);
  r.json({ ...SYN, name: state.name, state: state.code, shap_method: 'Exact SHAP for the linear readiness index (weight × deviation from mean)', ...explain(state), permutation: permImp });
});
app.get('/api/forecast/:code', requireAuth, (req, r) => {
  const state = find(req.params.code), history = state.hist, count = history.length;
  const years = Math.min(10, Math.max(5, +req.query.years || 7));
  const xMean = mean(history.map((_, index) => index)), yMean = mean(history.map(row => row.production));
  const slope = history.reduce((sum, row, index) => sum + (index - xMean) * (row.production - yMean), 0) /
    history.reduce((sum, _, index) => sum + (index - xMean) ** 2, 0);
  const intercept = yMean - slope * xMean;
  const rows = history.map(row => ({ year: row.year, actual: row.production }));
  for (let t = 1; t <= years; t++) {
    const trend = intercept + slope * (count - 1 + t), year = history[count - 1].year + t;
    rows.push({
      year, arima: Math.round(trend * (1 - .004 * t)),
      prophet: Math.round(trend * (1 + .01 * Math.sin(t))),
      lstm: Math.round(trend * (1 - .012 * t * t / 6))
    });
  }
  const first = history[0], latest = history[count - 1], ending = rows[rows.length - 1];
  r.json({
    ...SYN, rows,
    summary: {
      state: state.name, historyStartYear: first.year, historyEndYear: latest.year, forecastEndYear: ending.year,
      firstProduction: first.production, latestProduction: latest.production,
      latest: { arima: ending.arima, prophet: ending.prophet, lstm: ending.lstm },
      historicalChangePercent: +((latest.production / first.production - 1) * 100).toFixed(1)
    },
    method: 'Trend-based scenario curves; the labels are not trained ARIMA, Prophet, or LSTM model outputs.'
  });
});
const INTERVENTIONS = ['capacityOutputPct', 'feedstockOutputPct', 'waterOutputPct', 'logisticsOutputPct', 'processOutputPct'];
const INTERVENTION_LABELS = {
  capacityOutputPct: 'Plant capacity impact', feedstockOutputPct: 'Feedstock supply impact',
  waterOutputPct: 'Water availability impact', logisticsOutputPct: 'Distribution and logistics impact',
  processOutputPct: 'Processing efficiency impact'
};
app.post('/api/scenario', requireAuth, asyncRoute(async (req, r) => {
  const { code, interventions = {} } = req.body || {}, state = find(code);
  if (!interventions || typeof interventions !== 'object' || Array.isArray(interventions) ||
      Object.keys(interventions).some(key => !INTERVENTIONS.includes(key)) ||
      Object.values(interventions).some(value => !Number.isFinite(value) || value < -50 || value > 50)) {
    return r.status(400).json({ error: 'Each production impact must be a percentage between -50 and +50.' });
  }
  const startedAt = Date.now();
  const level = key => interventions[key] || 0, adjusted = { ...state, f: { ...state.f } };
  const feedstockPoints = level('feedstockOutputPct') * .5;
  adjusted.f.sugarcane = clamp(adjusted.f.sugarcane + feedstockPoints);
  adjusted.f.grain = clamp(adjusted.f.grain + feedstockPoints);
  adjusted.f.water = clamp(adjusted.f.water + level('waterOutputPct') * .5);
  adjusted.f.logistics = clamp(adjusted.f.logistics + level('logisticsOutputPct') * .5);
  adjusted.f.roads = clamp(adjusted.f.roads + level('logisticsOutputPct') * .25);
  adjusted.f.carbon = clamp(adjusted.f.carbon - level('processOutputPct') * .5);
  const capacityMultiplier = Math.max(0, 1 + level('capacityOutputPct') / 100);
  adjusted.cap = Math.round(state.cap * capacityMultiplier);
  adjusted.f.capacity = clamp(Math.round(adjusted.cap / Math.max(...states.map(item => item.cap)) * 100));
  const baselineReadiness = ready(state), scenarioReadiness = ready(adjusted);
  const baseline = { readiness: baselineReadiness, production: state.prod, capacity: state.cap };
  const requestedImpact = Object.values(interventions).reduce((sum, value) => sum + value, 0);
  const productionImpactPercent = clamp(requestedImpact, -100, 150);
  const scenarioCapacity = adjusted.cap;
  const scenarioProduction = Math.round(state.prod * Math.max(0, 1 + productionImpactPercent / 100));
  const result = {
    ...SYN,
    baseline,
    scenario: { readiness: scenarioReadiness, production: scenarioProduction, capacity: scenarioCapacity },
    changes: {
      readiness: +(scenarioReadiness - baselineReadiness).toFixed(1), productionPercent: +productionImpactPercent.toFixed(1),
      production: scenarioProduction - state.prod, capacity: scenarioCapacity - state.cap
    },
    interventions: Object.entries(interventions).map(([key, value]) => ({ key, label: INTERVENTION_LABELS[key], productionImpactPercent: value })),
    methodology: `Direct-impact sensitivity: each slider is a signed percentage-point contribution to annual production. The combined production impact is their sum, bounded between -100% and +150%; zero means no change. The plant-capacity slider additionally scales nameplate capacity by its own signed percentage. Readiness is recalculated separately from the associated indicator changes and does not drive the production calculation.`
  };
  try {
    if (!isDatabaseAvailable()) {
      memoryScenarios.push({ id: memoryScenarios.length + 1, user_id: req.user.id, state_code: state.code, inputs: JSON.stringify(interventions), result: JSON.stringify(result), created_at: new Date().toISOString() });
    } else {
    await run('INSERT INTO scenario_history (user_id, state_code, inputs, result, created_at) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, state.code, JSON.stringify(interventions), JSON.stringify(result), new Date().toISOString()]);
    }
  } catch (error) {
    console.error('Could not persist user scenario history:', error.message);
    return r.status(500).json({ error: 'Could not save this scenario to your account. Please try again.' });
  }
  console.info(`Scenario completed for user ${req.user.id} in ${Date.now() - startedAt} ms.`);
  r.json(result);
}));

const HELP_PAGES = new Set(['/', '/explore', '/ml', '/clustering', '/pca', '/xai', '/forecast', '/scenario']);
const HELP_TITLES = {
  '/': 'Dashboard', '/explore': 'Explore state readiness', '/ml': 'ML model comparison',
  '/clustering': 'State clustering', '/pca': 'PCA and state production drivers',
  '/xai': 'SHAP readiness explanation', '/forecast': 'Ethanol production outlook',
  '/scenario': 'Policy Scenario Lab'
};
const STOP_WORDS = new Set([
  'a', 'about', 'after', 'all', 'also', 'am', 'an', 'and', 'any', 'are', 'as', 'at', 'be',
  'because', 'been', 'before', 'being', 'but', 'by', 'can', 'could', 'did', 'do', 'does',
  'for', 'from', 'get', 'give', 'has', 'have', 'how', 'i', 'in', 'into', 'is', 'it', 'its',
  'me', 'my', 'of', 'on', 'or', 'our', 'please', 'should', 'so', 'tell', 'than', 'that',
  'the', 'their', 'them', 'there', 'these', 'they', 'this', 'to', 'us', 'was', 'we', 'what',
  'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your'
]);
const normalizeTokens = text => (text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
  .filter(token => token.length > 1 && !STOP_WORDS.has(token));
const QUERY_SYNONYMS = [
  ['explore', 'explorer', 'start', 'navigate', 'navigation', 'pages', 'dashboard', 'guide', 'app', 'application', 'purpose', 'use', 'देखूं', 'दिखाएं', 'देखना', 'अन्वेषण', 'शुरू', 'पहा', 'बघू', 'दाखवा', 'सुरुवात'],
  ['production', 'produce', 'produces', 'produced', 'output', 'yield', 'volume', 'उत्पादन', 'निर्मिती'],
  ['readiness', 'ready', 'preparedness', 'score', 'rank', 'ranking', 'highest', 'best', 'top', 'leading', 'maximum', 'तैयारी', 'तत्परता', 'सज्जता', 'गुण', 'अंक'],
  ['benefits', 'benefit', 'advantages', 'advantage', 'pros', 'लाभ', 'फायदे', 'फायदा'],
  ['risks', 'risk', 'cons', 'disadvantages', 'tradeoffs', 'tradeoff', 'challenges', 'challenge', 'नुकसान', 'जोखिम', 'चुनौतियां', 'धोके', 'आव्हाने'],
  ['water', 'groundwater', 'irrigation', 'पाणी', 'पानी', 'भूजल', 'जल'],
  ['carbon', 'emissions', 'emission', 'climate', 'sustainability', 'उत्सर्जन', 'कार्बन', 'पर्यावरण'],
  ['forecast', 'forecasting', 'projection', 'projections', 'future', 'outlook', 'पूर्वानुमान', 'अंदाज'],
  ['cluster', 'clustering', 'clusters', 'grouping', 'groups', 'समूह', 'गट'],
  ['shap', 'explainability', 'explanation', 'contribution', 'contributions', 'स्पष्टीकरण'],
  ['model', 'models', 'machine', 'learning', 'accuracy', 'metrics', 'rmse', 'mae', 'r2', 'मॉडल'],
  ['policy', 'ethanol', 'blending', 'e20', 'fuel', 'petrol', 'इथेनॉल', 'मिश्रण', 'पेट्रोल', 'धोरण', 'नीति']
];
function expandQueryTokens(tokens) {
  const expanded = new Set(tokens);
  for (const group of QUERY_SYNONYMS) {
    if (group.some(token => expanded.has(token))) group.forEach(token => expanded.add(token));
  }
  return [...expanded];
}
const helpDocuments = [
  { page: '/', title: 'Ethanol blending policy context', content: 'Ethanol Blended Petrol (EBP) is India’s programme for blending ethanol with petrol. E20 means a blend containing 20% ethanol and 80% petrol. The roadmap announced an E20 target for 2025; a target is not proof of achieved nationwide blending. Potential benefits include diversifying transport-fuel supply and creating demand for eligible agricultural feedstocks. Outcomes depend on feedstock sourcing, production pathway, lifecycle emissions, water use, distribution and vehicle compatibility. These are considerations, not guaranteed benefits.' },
  { page: '/', title: 'How to explore this application', content: 'To explore the application, open the India readiness map on Dashboard and select a state with demo data, or open Explore States to search state profiles. ML Analytics compares illustrative regression model metrics. Clustering groups similar state indicator profiles. PCA summarizes relationships among indicators. SHAP explains contributions to the readiness score. Forecasting shows illustrative production trends. Scenario Lab lets Pro subscribers adjust signed production-impact assumptions. Start with a state profile, then use analytics pages to understand indicators. Page Guide can explain the current page and the demo dataset. State measurements and model outputs in this prototype are synthetic, not official statistics.' },
  { page: '/', title: 'Ethanol programme benefits and trade-offs', content: 'Possible ethanol blending benefits include diversifying petrol supply, supporting markets for eligible feedstocks and potentially reducing lifecycle greenhouse-gas emissions for some production pathways. Benefits depend on the feedstock and how it is grown, processed and transported. Important trade-offs include water demand, competition for crops or land, food and feed impacts, lifecycle emissions, logistics, cost and vehicle material compatibility. There is no single outcome that applies to every feedstock or region; the project dataset is synthetic and does not quantify these real-world effects.' },
  { page: '/', title: 'Application data coverage and limitations', content: 'This prototype contains synthetic example indicators for 20 states. It is not an official government dataset and should not be used as a factual state ranking, forecast, policy evaluation or investment decision. Some Indian states and union territories are not represented in the demo records. Read the methodology note on each analytics page before interpreting its chart.' },
  { page: '/explore', title: 'Readiness index methodology', content: `The synthetic state readiness score is out of 100 and is calculated as a weighted index of indicators: ${F.map(key => `${FL[key][0]} ${W[key] * 100}%`).join(', ')}. It describes the illustrative demo dataset and is not official statistics.` },
  { page: '/ml', title: 'Model comparison and metrics', content: 'Ethanol production is a regression target. R squared is variance explained, not classification accuracy. RMSE penalizes larger prediction errors, MAE is mean absolute prediction error. All model leaderboard scores in this prototype are illustrative and are not training or test results.' },
  { page: '/clustering', title: 'Clustering methods', content: 'K-Means partitions each standardized state feature profile into three clusters. Hierarchical clustering uses average-linkage Euclidean distance and merges states until three groups remain. DBSCAN finds dense neighborhoods using epsilon radius 2.5 and minimum three points; outliers are labelled noise. Clusters describe similarity, not policy categories.' },
  { page: '/pca', title: 'PCA and production relationships', content: 'Principal component analysis summarizes patterns in standardized state indicators, using principal component loadings and state scores. PCA and correlations are associations, not causal production drivers. Synthetic production is generated from installed plant capacity multiplied by an estimated utilization factor.' },
  { page: '/xai', title: 'SHAP readiness explanations', content: 'Exact linear SHAP contribution equals feature weight multiplied by the selected state feature deviation from the national mean. Positive SHAP contribution adds readiness points relative to baseline; negative contribution subtracts readiness points. Readiness is a 0 to 100 index; contributions are points, not a percentage of production.' },
  { page: '/forecast', title: 'Production projections', content: 'Observed historical production series are synthetic. Three ARIMA-style Prophet-style and LSTM-style trend curves are illustrative transformations of a linear history trend, not trained forecasting models. Production values are in ML per year and the horizontal axis is calendar year.' },
  { page: '/scenario', title: 'Scenario calculation methodology', content: 'Scenario sliders are signed, direct percentage-point impacts on annual production. Plant capacity, feedstock supply, water availability, distribution and logistics, and processing efficiency each contribute a negative or positive production change. Combined production impact is the sum bounded between minus 100 percent and plus 150 percent. The plant capacity slider also scales nameplate capacity. Readiness recalculates separately and does not cause the production calculation. Results are illustrative sensitivities, not forecasts or policy recommendations.' }
];
for (const state of states) {
  const readiness = explain(state);
  helpDocuments.push({
    page: '/explore', stateCode: state.code, title: `${state.name} state profile`,
    content: `${state.name} ${state.code}. Synthetic ethanol readiness score ${ready(state)} out of 100. Illustrative annual plant capacity ${state.cap} ML. Illustrative production ${state.prod} ML. Feedstock sugarcane ${state.f.sugarcane}/100, grain ${state.f.grain}/100. Water availability ${state.f.water}/100. Infrastructure plant capacity indicator ${state.f.capacity}/100, road access ${state.f.roads}/100, rail ${state.f.rail}/100. Logistics ${state.f.logistics}/100. Carbon intensity indicator ${100 - state.f.carbon}/100. ${state.hist.map(row => `year ${row.year} production ${row.production} ML`).join('; ')}. Highest positive readiness contributions: ${readiness.contrib.filter(item => item.shap > 0).slice(0, 3).map(item => `${item.label} ${item.shap} points`).join(', ')}. Largest readiness constraints: ${readiness.contrib.filter(item => item.shap < 0).slice(-3).map(item => `${item.label} ${item.shap} points`).join(', ')}. Data is synthetic, not official.`
  });
}
const sortedBy = selector => [...states].sort((left, right) => selector(right) - selector(left));
helpDocuments.push({
  page: '/explore',
  title: 'Highest values in the synthetic state demo',
  content: `Within this synthetic demo dataset only, the highest readiness score is ${sortedBy(ready).slice(0, 3).map(state => `${state.name} (${ready(state)}/100)`).join(', ')}. The highest illustrative annual ethanol production is ${sortedBy(state => state.prod).slice(0, 3).map(state => `${state.name} (${state.prod} ML)`).join(', ')}. The highest illustrative installed capacity is ${sortedBy(state => state.cap).slice(0, 3).map(state => `${state.name} (${state.cap} ML/year)`).join(', ')}. These are generated example values, not real-world state rankings or official measurements.`
});
function retrieveHelp(query, page) {
  const originalTokens = [...new Set(normalizeTokens(query))];
  const queryTokens = expandQueryTokens(originalTokens);
  if (!queryTokens.length) return [];
  const documentFrequency = new Map();
  for (const document of helpDocuments) {
    for (const token of new Set(normalizeTokens(`${document.title} ${document.content}`))) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }
  const ranked = helpDocuments.map(document => {
    const documentTokens = new Set(normalizeTokens(`${document.title} ${document.content}`));
    const matchedTokens = queryTokens.filter(token => documentTokens.has(token));
    const matchScore = matchedTokens.reduce((sum, token) => {
      const frequency = documentFrequency.get(token) || 0;
      const relevance = originalTokens.includes(token) ? 3 : 0.1;
      return sum + relevance * (1 + Math.log((helpDocuments.length + 1) / (frequency + 1)));
    }, 0);
    const directMatches = originalTokens.filter(token => documentTokens.has(token)).length;
    const pageBoost = document.page === page ? 0.15 : 0;
    const matchedState = document.stateCode && originalTokens.some(token => normalizeTokens(document.title).includes(token));
    const stateBoost = matchedState ? 2 : 0;
    return { document, matchScore, directMatches, score: matchScore + directMatches * 4 + pageBoost + stateBoost };
  }).filter(item => item.matchScore > 0)
    .sort((a, b) => b.score - a.score || b.directMatches - a.directMatches);
  const minimumRelevantScore = ranked.length ? Math.max(1, ranked[0].score * 0.55) : 0;
  const relevant = ranked.filter(item => item.score >= minimumRelevantScore).slice(0, 3);
  return relevant.map(({ document, score }) => ({ ...document, score: +score.toFixed(2) }));
}
function noRelevantAnswer(page, question) {
  if (/^\s*(hi|hello|hey|thanks|thank you)\b/i.test(question)) {
    return 'Hi! I can help explain the ethanol policy, explore this dashboard, or interpret the synthetic state and analytics data. What would you like to look at?';
  }
  const pageName = HELP_TITLES[page] || 'this page';
  return `I don’t have reliable information about that in this project’s dataset. I can help with ${pageName}, the synthetic state indicators, readiness-score method, ML metrics, clusters, PCA, SHAP, forecasts, or scenario assumptions. What would you like to know about those?`;
}
const isFollowUp = question => /\b(it|its|that|those|they|them|this|there|same|former|latter)\b/i.test(question) ||
  /^\s*(and|also|what about|how about|tell me more|explain more|why is that|how does that|what does that)\b/i.test(question);
function answerFromDataset(question, sources) {
  const tokens = new Set(normalizeTokens(question));
  if (tokens.has('e20')) {
    const text = question.toLowerCase();
    const marathi = /[\u0900-\u097f]/.test(question) && /(म्हणजे|आहे|काय|मध्ये|याचा|याचा)/u.test(text);
    const hindi = /[\u0900-\u097f]/.test(question);
    const targetMention = tokens.has('target') || tokens.has('goal') || tokens.has('2025');
    const englishDefinition = 'E20 means a petrol blend containing 20% ethanol and 80% petrol.';
    const hindiDefinition = 'E20 का मतलब 20% इथेनॉल और 80% पेट्रोल का मिश्रण है।';
    const marathiDefinition = 'E20 म्हणजे 20% इथेनॉल आणि 80% पेट्रोलचे मिश्रण.';
    const definition = marathi ? marathiDefinition : hindi ? hindiDefinition : englishDefinition;
    const qualification = marathi
      ? 'ही मिश्रणाची व्याख्या आहे; यावरून देशभरात सध्या इतके मिश्रण होत असल्याचे सिद्ध होत नाही.'
      : hindi
        ? 'यह मिश्रण की परिभाषा है; इससे यह साबित नहीं होता कि देशभर में अभी इतना मिश्रण हो रहा है।'
        : 'This definition does not establish the actual nationwide blending level.';
    const target = targetMention
      ? marathi
        ? ' 2025 हे धोरणाचे लक्ष्य-वर्ष होते; लक्ष्य म्हणजे ते साध्य झाल्याचा पुरावा नाही.'
        : hindi
          ? ' 2025 नीति का लक्ष्य-वर्ष था; लक्ष्य होना उसे हासिल करने का प्रमाण नहीं है।'
          : ' The roadmap set a 2025 target; a target is not proof that it was achieved, and this demo does not establish the current nationwide rate.'
      : '';
    return {
      answer: `${definition} ${qualification}${target}`,
      sources: sources.filter(source => source.title === 'Ethanol blending policy context')
    };
  }
  const superlative = ['highest', 'best', 'top', 'leading', 'maximum', 'most', 'strongest'].some(token => tokens.has(token));
  if (superlative && (tokens.has('state') || tokens.has('states'))) {
    const metric = tokens.has('production') || tokens.has('output') || tokens.has('yield')
      ? 'production' : tokens.has('capacity') ? 'capacity' : 'readiness';
    const selector = metric === 'production' ? state => state.prod : metric === 'capacity' ? state => state.cap : ready;
    const leaders = [...states].sort((left, right) => selector(right) - selector(left)).slice(0, 3);
    const label = metric === 'production' ? 'illustrative annual production' : metric === 'capacity' ? 'illustrative installed capacity' : 'synthetic readiness';
    const unit = metric === 'production' ? ' ML' : metric === 'capacity' ? ' ML/year' : '/100';
    const summary = leaders.map(state => `${state.name} (${selector(state)}${unit})`).join(', ');
    const rankingSource = helpDocuments.find(source => source.title === 'Highest values in the synthetic state demo');
    return {
      answer: `In this prototype’s synthetic demo data, the highest ${label} is ${summary}. These generated values are examples, not official or real-world state rankings.`,
      sources: rankingSource ? [rankingSource] : sources
    };
  }

  const stateSource = sources.find(source => source.stateCode);
  const state = stateSource && states.find(item => item.code === stateSource.stateCode);
  if (!state) return null;
  const groundedStateSource = stateSource || helpDocuments.find(source => source.stateCode === state.code);

  if (tokens.has('water') || tokens.has('groundwater') || tokens.has('irrigation')) {
    return {
      answer: `${state.name} has a synthetic water indicator of ${state.f.water}/100 in this demo. It is one input to the illustrative readiness index (weighted at ${W.water * 100}%), not a measured groundwater level, water-supply estimate, or evidence that ethanol production is sustainable there.`,
      sources: [groundedStateSource, ...sources.filter(source => source.title === 'Readiness index methodology')].filter(Boolean).slice(0, 2)
    };
  }
  const asksReadiness = tokens.has('readiness') || tokens.has('score') || tokens.has('preparedness');
  const asksProduction = tokens.has('production') || tokens.has('output') || tokens.has('yield');
  const asksCapacity = tokens.has('capacity');
  if (!asksReadiness && !asksProduction && !asksCapacity) return null;

  const details = [];
  if (asksReadiness) {
    const breakdown = explain(state).contrib;
    const positive = [...breakdown].filter(item => item.shap > 0).sort((left, right) => right.shap - left.shap).slice(0, 2);
    const negative = [...breakdown].filter(item => item.shap < 0).sort((left, right) => left.shap - right.shap).slice(0, 2);
    details.push(`${state.name}'s synthetic readiness score is ${ready(state)}/100`);
    if (tokens.has('why') || tokens.has('driver') || tokens.has('contribution') || tokens.has('explain')) {
      if (positive.length) details.push(`largest positive index contributions are ${positive.map(item => `${item.label} (+${item.shap} points)`).join(' and ')}`);
      if (negative.length) details.push(`largest negative contributions are ${negative.map(item => `${item.label} (${item.shap} points)`).join(' and ')}`);
    }
  }
  if (asksProduction) details.push(`its illustrative annual production is ${state.prod} ML`);
  if (asksCapacity) details.push(`its illustrative installed capacity is ${state.cap} ML/year`);
  const qualification = asksReadiness && (tokens.has('why') || tokens.has('driver') || tokens.has('contribution') || tokens.has('explain'))
    ? 'These are associations built into the synthetic index, not proven causes.' : 'These figures are generated demo values, not actual state measurements or a forecast.';
  return { answer: `${details.join('; ')}. ${qualification}`, sources: [groundedStateSource].filter(Boolean) };
}
app.get('/api/help/status', requireAuth, asyncRoute(async (request, response) => {
  const model = process.env.OLLAMA_MODEL;
  if (!model) return response.json({ configured: false, available: false, model: null });
  try {
    const ollamaUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
    const result = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(5000) });
    if (!result.ok) return response.json({ configured: true, available: false, model });
    const payload = await result.json();
    const available = payload.models?.some(item => item.name === model || item.model === model) || false;
    response.json({ configured: true, available, model });
  } catch (error) {
    response.json({ configured: true, available: false, model, error: error.message });
  }
}));
app.post('/api/help/chat', requireAuth, asyncRoute(async (request, response) => {
  const question = typeof request.body?.question === 'string' ? request.body.question.trim() : '';
  const page = typeof request.body?.page === 'string' && HELP_PAGES.has(request.body.page) ? request.body.page : '/';
  if (!question || question.length > 1000) return response.status(400).json({ error: 'Enter a question up to 1,000 characters.' });
  const history = Array.isArray(request.body?.history)
    ? request.body.history.filter(message => message && ['user', 'assistant'].includes(message.role) && typeof message.content === 'string')
      .slice(-4).map(message => ({ role: message.role, content: message.content.slice(0, 600) }))
    : [];
  if (!process.env.OLLAMA_MODEL) return response.status(503).json({ error: 'The open-source assistant is not configured. Set OLLAMA_MODEL and start the Ollama service.' });
  const relevantHistory = isFollowUp(question) ? history : [];
  const priorContext = relevantHistory.map(message => message.content).join(' ');
  const sources = retrieveHelp(`${question} ${priorContext}`, page);
  const saveAndRespond = async (answer, answerSources = sources) => {
    if (!isDatabaseAvailable()) {
      memoryHelp.push({ id: memoryHelp.length + 1, user_id: request.user.id, page, question, answer, sources: JSON.stringify(answerSources.map(source => ({ title: source.title, page: source.page, stateCode: source.stateCode }))), created_at: new Date().toISOString() });
    } else {
    await run('INSERT INTO help_history (user_id, page, question, answer, sources, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [request.user.id, page, question, answer, JSON.stringify(answerSources.map(source => ({ title: source.title, page: source.page, stateCode: source.stateCode }))), new Date().toISOString()]);
    }
    response.json({
      answer,
      model: process.env.OLLAMA_MODEL,
      sources: answerSources.map(source => ({ title: source.title, page: source.page, stateCode: source.stateCode }))
    });
  };
  if (!sources.length) {
    const answer = noRelevantAnswer(page, question);
    return response.json({ answer, model: process.env.OLLAMA_MODEL, sources: [] });
  }
  const datasetAnswer = answerFromDataset(question, sources);
  if (datasetAnswer) return await saveAndRespond(datasetAnswer.answer, datasetAnswer.sources);
  const context = sources.map((source, index) => `[${index + 1}] ${source.title}${source.stateCode ? ` (${source.stateCode})` : ''}\n${source.content}`).join('\n\n');
  const model = process.env.OLLAMA_MODEL, ollamaUrl = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  let answer;
  try {
    const result = await fetch(`${ollamaUrl}/api/chat`, {
      method: 'POST', signal: AbortSignal.timeout(90000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, stream: false, options: { temperature: 0.15, num_predict: 400, num_ctx: 4096 },
        messages: [
          { role: 'system', content: `You are the helpful, plain-spoken guide for an India ethanol-policy and analytics application. Answer the latest user question directly in the same language the user used, including Hindi or Marathi when the question is in that language. Be conversational and realistic; avoid canned openings, repetition, excessive disclaimers, or unnecessary bullet lists. Use the retrieved context as the source of truth. Cite only relevant retrieved sources with their bracket number, and do not cite a source that does not support the claim. Never invent statistics, current policy status, causal effects, or facts absent from context. This prototype's state indicators, rankings, model scores, histories and forecasts are synthetic: clearly say so whenever discussing them, and never present them as actual state measurements. Historic demo values are not forecasts. The E20 target year 2025 is in the past; never describe it as a future target or imply that a target proves achievement. Distinguish policy targets from achieved outcomes. If the context cannot answer, say what is missing and ask one useful clarifying question. Keep the response focused, usually 2-5 sentences. The current page is ${HELP_TITLES[page]}.\n\nRetrieved project context:\n${context}` },
          ...relevantHistory,
          { role: 'user', content: question }
        ]
      })
    });
    const payload = await result.json();
    if (!result.ok || !payload.message?.content) {
      console.error(`Ollama request failed with status ${result.status || 'invalid response'} for model ${model}.`);
      return response.status(502).json({ error: result.status === 404 ? `Ollama does not have model "${model}" installed. Pull the configured model and retry.` : 'The local language model could not generate a reply.' });
    }
    answer = payload.message.content.trim();
  } catch (error) {
    console.error(`Local RAG model request failed at ${ollamaUrl}:`, error.message);
    return response.status(error.name === 'TimeoutError' ? 504 : 503).json({ error: error.name === 'TimeoutError' ? 'The local language model took too long to answer.' : `Could not connect to the local Ollama service at ${ollamaUrl}.` });
  }
  await saveAndRespond(answer);
}));
app.use(handleError);

initializeDatabase()
  .then(() => {
    app.listen(Number(process.env.PORT || 4000), () => console.log(`API on :${process.env.PORT || 4000}`));
  })
  .catch(async error => {
    console.warn(`MySQL unavailable (${error.code || error.message}). Starting with local session fallback.`);
    app.listen(Number(process.env.PORT || 4000), () => console.log(`API on :${process.env.PORT || 4000} (local fallback)`));
  });
