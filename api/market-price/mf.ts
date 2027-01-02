import type { ApiRequestLike, ApiResponseLike } from '../_market.js';
import {
  getQueryParam,
  resolveMutualFundNav,
  sendJson,
} from '../_market.js';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const schemeCode = getQueryParam(req, 'schemeCode');
  const result = await resolveMutualFundNav(schemeCode);
  sendJson(res, result.status, result.payload);
}
