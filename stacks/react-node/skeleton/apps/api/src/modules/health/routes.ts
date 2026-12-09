import type { components } from '@app/contract';
import type { OperationHandlers } from '../../shared/handlers.js';
import type { HealthService } from './service.js';

type Ping = components['schemas']['Ping'];

// Chaves = operationId em contract/openapi.yaml.
export function healthRoutes(service: HealthService) {
  return {
    async ping(): Promise<Ping> {
      return service.ping();
    },
  } satisfies OperationHandlers;
}
