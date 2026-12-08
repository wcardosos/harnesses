// Violação proposital de no-cross-module-internals (usada pelo teste).
import { internal } from '../b/repository.js';

export const value = internal;
