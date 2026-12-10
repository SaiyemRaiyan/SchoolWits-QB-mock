/**
 * What the School Wits API (apps/api) uses from this package: the paper reader
 * and the edit rules. `npm run build` compiles this entry with this package's
 * tsconfig.server.json into dist/, which the API imports as @schoolwits/parser.
 *
 * Everything reachable from here must stay dependency-free, with no node: imports.
 */
export { extractPaper } from './extract/index.js';
export type { ExtractedPaper, PaperSource } from './extract/types.js';
export { flattenQuestion } from './latex/flatten.js';
export { diagramFile, findDiagrams } from './latex/diagrams.js';
export { isSerious } from './latex/guard.js';
export { addFigure, applyEdits, collectLeaves, EditError, listFigureContainers } from './edit/index.js';
export type { Edit, FigureContainer, Leaf, PathSegment } from './edit/index.js';
