import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { chat } from './routes/chat.js';
import { debug } from './routes/debug.js';
import { config } from './config.js';

const app = new Hono();

app.route('/', chat);
app.route('/', debug);

console.log(`Server running on port ${config.port}`);
console.log(`Llama server: ${config.llamaServerUrl}`);
console.log(`Max tool calls: ${config.maxToolCalls}`);

serve({ fetch: app.fetch, port: config.port });
