import { createHash } from 'node:crypto';
import { MAILPIT_OPENAPI_SHA256, MAILPIT_TARGET_VERSION } from '../../src/constants.js';

export const CONTRACT_API = process.env.MAILPIT_CONTRACT_API ?? 'http://127.0.0.1:8125';
export const CONTRACT_SMTP_HOST = process.env.MAILPIT_CONTRACT_SMTP_HOST ?? '127.0.0.1';
export const CONTRACT_SMTP_PORT = Number(process.env.MAILPIT_CONTRACT_SMTP_PORT ?? '1125');

const START_COMMAND =
  'docker compose -p mpw-contract --profile contract up -d --wait mailpit-contract';

type ContractFetch = (input: string, init?: RequestInit) => Promise<Response>;

async function requestJson(
  fetchImpl: ContractFetch,
  path: string,
  unavailableMessage: string,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetchImpl(CONTRACT_API + path, {
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    throw new Error(unavailableMessage);
  }

  if (!response.ok) {
    throw new Error(path + ' respondió HTTP ' + response.status + '. ' + unavailableMessage);
  }

  return (await response.json()) as Record<string, unknown>;
}

export async function assertContractEnvironment(fetchImpl: ContractFetch = fetch): Promise<void> {
  const unavailableMessage =
    'Mailpit no disponible en ' +
    CONTRACT_API +
    '. Levanta la instancia dedicada con: ' +
    START_COMMAND;

  const info = await requestJson(fetchImpl, '/api/v1/info', unavailableMessage);
  if (info.Version !== MAILPIT_TARGET_VERSION) {
    throw new Error(
      'Se esperaba Mailpit ' +
        MAILPIT_TARGET_VERSION +
        ', se encontró ' +
        String(info.Version) +
        '. El contrato está pinneado; no ejecutes estos tests contra otra versión.',
    );
  }

  let openapi: Response;
  try {
    openapi = await fetchImpl(CONTRACT_API + '/api/v1/openapi.json', {
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    throw new Error('No se pudo leer /api/v1/openapi.json. ' + unavailableMessage);
  }
  if (!openapi.ok) {
    throw new Error(
      '/api/v1/openapi.json respondió HTTP ' + openapi.status + '. ' + unavailableMessage,
    );
  }

  const actualHash = createHash('sha256')
    .update(Buffer.from(await openapi.arrayBuffer()))
    .digest('hex');
  if (actualHash !== MAILPIT_OPENAPI_SHA256) {
    throw new Error(
      'OpenAPI drift: esperado ' +
        MAILPIT_OPENAPI_SHA256 +
        ', actual ' +
        actualHash +
        '. La instancia no coincide con el contrato vendorizado.',
    );
  }

  const webui = await requestJson(fetchImpl, '/api/v1/webui', unavailableMessage);
  if (webui.ChaosEnabled !== true) {
    throw new Error(
      'La instancia de contrato debe arrancar con MP_ENABLE_CHAOS=1. Comando: ' + START_COMMAND,
    );
  }
}

export { START_COMMAND };
