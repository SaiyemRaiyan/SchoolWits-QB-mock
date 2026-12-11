/**
 * Public API for question editing.
 *
 * The API reaches it through src/server.ts. flattenQuestion is re-exported
 * here because every edit must rewrite q_text along with content.
 */

export { collectLeaves, applyEdits, addFigure, listFigureContainers, EditError } from './leaves.js';
export type { Leaf, Edit, FigureContainer, PathSegment } from './leaves.js';
export { flattenQuestion } from '../latex/flatten.js';
export { cleanHtml } from './clean-html.js';
