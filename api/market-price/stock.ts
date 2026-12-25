import {
  ApiRequestLike,
  ApiResponseLike,
  getQueryParam,
  resolveStockQuote,
  sendJson,
} from '../_market';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const symbol = getQueryParam(req, 'symbol');
  const name = getQueryParam(req, 'name');
  const result = await resolveStockQuote(symbol, name);
  sendJson(res, result.status, result.payload);
}
