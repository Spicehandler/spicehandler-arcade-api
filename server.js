import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import auth from './routes/auth.js';
import games from './routes/games.js';



const app = new Hono()

app.use(async function (c, next) {
    const start = Date.now();
    await next();
    console.log(c.req.method, c.req.path, Date.now() - start, 'ms');
});

app.route('/api/auth', auth);
app.route('/api/games', games);

app.onError(function (err, c) {
    console.error(err);
    return c.json({ error: 'Something went wrong'}, 500);
});

serve({
    fetch: app.fetch,
    port: Number(process.env.PORT) || 3000,
});



