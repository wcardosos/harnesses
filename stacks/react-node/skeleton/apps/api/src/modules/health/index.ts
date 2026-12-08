// API pública do módulo: outros módulos e o app só importam daqui.
import type { Db } from '../../db/client.js';
import { healthRepository } from './repository.js';
import { healthRoutes } from './routes.js';
import { healthService } from './service.js';

export function healthHandlers(db: Db) {
  return healthRoutes(healthService(healthRepository(db)));
}
