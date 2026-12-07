/**
 * What the School Wits API (api/) uses from this folder: the paper reader and
 * the edit rules. The API compiles this entry with this folder's own tsconfig
 * (tsconfig.server.json) into api/vendor/backend/, so the code is shared, not
 * copied, and checked by the settings it was written for.
 *
 * Everything reachable from here must stay dependency-free, with no node: imports.
 */
export { extractPaper } from './extract/index.js';
export type { ExtractedPaper, PaperSource } from './extract/types.js';
export { flattenQuestion } from './latex/flatten.js';
export { addFigure, applyEdits, collectLeaves, EditError, listFigureContainers } from './edit/index.js';
export type { Edit, FigureContainer, Leaf, PathSegment } from './edit/index.js';
