import type { FastifyReply, FastifyRequest } from 'fastify';

// Handler de uma operação do contrato, indexado pelo `operationId`.
export type OperationHandler = (
  request: FastifyRequest,
  reply: FastifyReply,
) => unknown;

export type OperationHandlers = Record<string, OperationHandler>;
