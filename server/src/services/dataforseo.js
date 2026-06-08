import axios from 'axios';
import { config, hasDataForSEO } from '../config.js';
import { bareHost, parse } from '../utils/url.js';

const BASE = 'https://api.dataforseo.com/v3';

function client() {
  return axios.create({
    baseURL: BASE,
    timeout: 30000,
    auth: { username: config.dataforseo.login, password: config.dataforseo.password },
    headers: { 'Content-Type': 'application/json' },
  });
}

export function dataForSEOStatus() {
  return { enabled: hasDataForSEO(), login: config.dataforseo.login || null };
}

/**
 * Enrich a report with real domain data from DataForSEO Labs (live endpoints).
 * Pulls: domain rank overview (organic traffic/keywords) + top ranked keywords.
 * Always resolves — never throws — so the audit succeeds even if DataForSEO fails.
 *
 * @param {string} url  the page/site URL being audited
 * @returns {Promise<object|null>}
 */
export async function enrichWithDataForSEO(url, opts = {}) {
  if (!hasDataForSEO()) return null;
  const u = parse(url);
  const target = u ? bareHost(u.hostname) : null;
  if (!target) return null;

  const api = client();
  const locParams = {
    location_code: Number(opts.locationCode) || config.dataforseo.locationCode,
    language_code: opts.languageCode || config.dataforseo.languageCode,
  };

  const result = {
    enabled: true,
    target,
    location: locParams,
    fetchedAt: new Date().toISOString(),
    organicTraffic: null,
    organicKeywords: null,
    paidKeywords: null,
    topKeywords: [],
    errors: [],
  };

  // Run both live calls in parallel; tolerate individual failures.
  const [overview, ranked] = await Promise.allSettled([
    api.post('/dataforseo_labs/google/domain_rank_overview/live', [{ target, ...locParams }]),
    api.post('/dataforseo_labs/google/ranked_keywords/live', [
      { target, ...locParams, limit: 10, order_by: ['ranked_serp_element.serp_item.etv,desc'] },
    ]),
  ]);

  // --- Domain rank overview ---
  if (overview.status === 'fulfilled') {
    try {
      const item = overview.value.data?.tasks?.[0]?.result?.[0]?.items?.[0];
      const taskMsg = overview.value.data?.tasks?.[0]?.status_message;
      if (item?.metrics) {
        const org = item.metrics.organic || {};
        result.organicTraffic = Math.round(org.etv || 0);
        result.organicKeywords = org.count || 0;
        result.paidKeywords = item.metrics.paid?.count || 0;
        result.rankPositions = {
          pos_1: org.pos_1 || 0,
          pos_2_3: org.pos_2_3 || 0,
          pos_4_10: org.pos_4_10 || 0,
          pos_11_20: org.pos_11_20 || 0,
        };
      } else if (taskMsg && taskMsg !== 'Ok.') {
        result.errors.push(`overview: ${taskMsg}`);
      }
    } catch (e) {
      result.errors.push(`overview parse: ${e.message}`);
    }
  } else {
    result.errors.push(`overview: ${apiError(overview.reason)}`);
  }

  // --- Ranked keywords ---
  if (ranked.status === 'fulfilled') {
    try {
      const items = ranked.value.data?.tasks?.[0]?.result?.[0]?.items || [];
      result.topKeywords = items.slice(0, 10).map((it) => {
        const kw = it.keyword_data?.keyword_info || {};
        const serp = it.ranked_serp_element?.serp_item || {};
        return {
          keyword: it.keyword_data?.keyword || '',
          volume: kw.search_volume ?? null,
          cpc: kw.cpc ?? null,
          position: serp.rank_absolute ?? null,
          etv: serp.etv != null ? Math.round(serp.etv) : null,
          url: serp.url || null,
        };
      });
    } catch (e) {
      result.errors.push(`ranked parse: ${e.message}`);
    }
  } else {
    result.errors.push(`ranked: ${apiError(ranked.reason)}`);
  }

  return result;
}

function apiError(err) {
  if (err?.response) {
    return `HTTP ${err.response.status} ${err.response.data?.status_message || ''}`.trim();
  }
  return err?.message || 'request failed';
}
