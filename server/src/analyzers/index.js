import { analyzeFeaturedSnippet } from './featuredSnippet.js';
import { analyzeAiReadability } from './aiReadability.js';
import { analyzeFaq } from './faq.js';
import { analyzeSchema } from './schema.js';
import { analyzeVoiceSearch } from './voiceSearch.js';
import { analyzeEeat } from './eeat.js';
import { analyzeSemantic } from './semantic.js';
import { analyzeInternalLinking } from './internalLinking.js';
import { analyzeAiVisibility } from './aiVisibility.js';

/**
 * Run every analyzer over a page model and return a keyed map of results.
 * aiVisibility runs last because it consumes the other module scores.
 */
export function runAnalyzers(page) {
  const modules = {};
  modules.featuredSnippet = analyzeFeaturedSnippet(page);
  modules.aiReadability = analyzeAiReadability(page);
  modules.faq = analyzeFaq(page);
  modules.schema = analyzeSchema(page);
  modules.voiceSearch = analyzeVoiceSearch(page);
  modules.eeat = analyzeEeat(page);
  modules.semantic = analyzeSemantic(page);
  modules.internalLinking = analyzeInternalLinking(page);
  modules.aiVisibility = analyzeAiVisibility(page, modules);
  return modules;
}
