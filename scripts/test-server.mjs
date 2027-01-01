import path from 'node:path';
import { createGameServer } from '../server/app.js';

/**
 * Starts an embedded server on a port Chrome considers safe. Port 0 can pick
 * restricted ports such as 6665 (ERR_UNSAFE_PORT), so we retry random ports
 * from a safer range. E2E scripts run fully self-contained with this helper.
 */
export async function startTestServer({ port = null, ...options } = {}) {
  const buildOverride = process.env.E2E_STATIC_DIR ? path.resolve(process.env.E2E_STATIC_DIR) : null;
  const staticOption = buildOverride ? { staticDir: buildOverride } : {};
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = port ?? 17000 + Math.floor(Math.random() * 9000);
    const server = createGameServer({ port: candidate, host: '127.0.0.1', ...staticOption, ...options });
    try {
      const address = await server.start();
      return {
        server,
        port: address.port,
        base: `http://127.0.0.1:${address.port}`,
      };
    } catch (error) {
      await server.close().catch(() => {});
      if (error?.code === 'EADDRINUSE' || error?.code === 'EACCES') continue;
      throw error;
    }
  }
  throw new Error('Unable to find a free local test port');
}
