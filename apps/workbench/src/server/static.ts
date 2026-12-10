import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';
import type { AppConfig } from './config.js';
import { isApiPath, requestIdFor, sendError } from './errors.js';

export async function registerStatic(app: FastifyInstance, config: AppConfig): Promise<void> {
  await app.register(fastifyStatic, {
    root: config.webDistDir,
    wildcard: true,
    index: ['index.html'],
  });

  app.setNotFoundHandler((request, reply) => {
    if (isApiPath(request.url) || request.method !== 'GET') {
      const requestId = requestIdFor(request);
      return sendError(reply, requestId, 404, 'NOT_FOUND', 'Route not found');
    }

    return reply.sendFile('index.html');
  });
}
