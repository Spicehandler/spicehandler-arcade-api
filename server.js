import { Hono } from 'hono';
import { serve } from '@hono/node-server'

const app = new Hono()

app.get('/', function (c) {
    return c.text('Hello');
});

serve({
    fetch: app.fetch,
    port: Number(process.env.PORT) || 3000
})