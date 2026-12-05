import { registerSpacetime, createSpacetimeRuntime } from '../index.js';
import { unwrap } from '../results.js';

const models = new Map();
export const registerModel = definition => unwrap(registerSpacetime(models, definition));
export const modelRuntime = (id, options) => createSpacetimeRuntime(models, id, options);
