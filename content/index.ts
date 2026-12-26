import { rawContent } from './data.ts';
import { contentSchema } from './schema.ts';

export type { Content, Project } from './schema.ts';

/**
 * The single source of truth. Parsing at import time means any page that imports this
 * fails the build loudly when a field is missing or malformed.
 */
export const content = contentSchema.parse(rawContent);
