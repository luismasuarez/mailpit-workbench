import { readFile } from 'node:fs/promises';
import path from 'node:path';
import middie from '@fastify/middie';
import type { FastifyInstance } from 'fastify';
import { isApiPath, requestIdFor, sendError } from './errors.js';

export async function registerDevVite(app: FastifyInstance): Promise<void> {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: path.resolve(process.cwd(), 'vite.config.ts'),
    server: { middlewareMode: true },
    appType: 'spa',
  });

  await app.register(middie);
  app.use((request, response, next) => {
    if (isApiPath(request.url ?? '')) {
      next();
      return;
    }
    vite.middlewares(request, response, next);
  });

  app.get('/*', async (request, reply) => {
    if (isApiPath(request.url)) {
      const requestId = requestIdFor(request);
      return sendError(reply, requestId, 404, 'NOT_FOUND', 'Route not found');
    }

    const template = await readFile(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const html = await vite.transformIndexHtml(request.url, template);
    return reply.type('text/html').send(html);
  });

  app.addHook('onClose', async () => {
    await vite.close();
  });
}
