import { getRequestListener } from '@hono/node-server';
import { createApp } from '../src/app.js';

const app = createApp();
const handler = getRequestListener(app.fetch);

export default handler;
