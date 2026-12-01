import { Hono } from 'hono';
import { db } from '../db.js';
import { reallyReallySecureHash } from '../lib/security.js';

const PASSWORD_MIN_LENGTH = 8;
const app = new Hono();

app.post('/signup', async function (c) {
    const { email, password } = await c.req.json();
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

export default app;