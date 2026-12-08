import { Hono } from 'hono';
import { db } from '../db.js';
import { reallyReallySecureHash, reallyReallySecureCompare } from '../lib/security.js';
import { randomBytes } from 'node:crypto';
import { getCurrentUser, getToken } from '../lib/auth.js';
import { readJson } from '../lib/http.js';

const PASSWORD_MIN_LENGTH = 8;
const app = new Hono();

app.post('/signup', async function (c) {
    const body = await readJson(c);
    if (!body) return c.json({ error: 'Request body must be valid JSON' }, 400);
    const { email, password } = body;
    if (typeof email !== 'string' || !email.includes('@')) {
        return c.json({ error: 'Valid email required' }, 400);
    }
    if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
        return c.json({ error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` }, 400);
    }
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await reallyReallySecureHash(password);
    try {
        const result = await db.collection('users').insertOne({ email: normalizedEmail, passwordHash})
        return c.json({ id: result.insertedId, email: normalizedEmail }, 201);
    } catch (err) {
        if (err.code === 11000) {
            return c.json({error: 'An account with that email already exists' }, 409);
        }
        throw err;
    }

});

app.post('/login', async function (c) {
    const body = await readJson(c);
    if (!body) return c.json({ error: 'Request body must be valid JSON' }, 400);
    const { email, password } = body;
    if (typeof email !== 'string' || !email.includes('@')) {
        return c.json({ error: 'Valid email required' }, 400);
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (typeof password !== 'string' || password.length === 0) {
        return c.json({ error: 'Password required' }, 400);
    }
    const user = await db.collection('users').findOne({email: normalizedEmail});
    
    if (!user || !(await reallyReallySecureCompare(password, user.passwordHash))) {
        return c.json({ error: 'Invalid email or password'}, 401);
    }
    const token = randomBytes(32).toString('hex');
    await db.collection('sessions').insertOne({_id: token, userId: user._id, createdAt:new Date()});
    return c.json({ token, user: { id: user._id, email: user.email}}, 200);
    });

app.get('/me', async function (c) {
    const user = await getCurrentUser(c);
    if (!user) {
        return c.json({ error: 'Not logged in' }, 401);
    }
    return c.json({id: user._id, email: user.email }, 200);
});

app.post('/logout', async function (c) {
    const token = getToken(c);
    if (!token) {
        return c.json({ error: 'Not logged in' }, 401);
    }
    await db.collection('sessions').deleteOne({_id: token});
    return c.json({ message: 'Logged out' }, 200);
});

export default app;

