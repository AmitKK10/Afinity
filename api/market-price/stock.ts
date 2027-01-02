import type { ApiRequestLike, ApiResponseLike } from '../_market.js';
import {
  getQueryParam,
  resolveStockQuote,
  sendJson,
} from '../_market.js';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const symbol = getQueryParam(req, 'symbol');
  const name = getQueryParam(req, 'name');
  const exchange = getQueryParam(req, 'exchange');
  const bseCode = getQueryParam(req, 'bseCode');
  const isin = getQueryParam(req, 'isin');
  const providerSymbol = getQueryParam(req, 'providerSymbol');
  const result = await resolveStockQuote(symbol, name, {
    exchange: exchange || undefined,
    bseCode: bseCode || undefined,
    isin: isin || undefined,
    providerSymbol: providerSymbol || undefined,
  });
  sendJson(res, result.status, result.payload);
}
