import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME } from '@kepi/shared';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BrigadeRoom } from './BrigadeRoom';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createServer() {
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ pingInterval: 4000, pingMaxRetries: 2, maxPayload: 4096 }),
    express: (app) => {
      app.get('/health', (_req, res) => { res.set('Access-Control-Allow-Origin', '*').json({ ok: true }); });
      // Pratique pour tout héberger à une seule adresse : le serveur sert aussi le client compilé.
      if (existsSync(clientDist)) app.use(express.static(clientDist));
    },
  });
  server.define(ROOM_NAME, BrigadeRoom);
  return server;
}
