import {
  ApiRequestLike,
  ApiResponseLike,
  readJsonBodyWithLimit,
  resolveBatchQuotes,
  sendJson,
} from '../_market';

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const body = await readJsonBodyWithLimit(req);
  if (body.ok === false) {
    sendJson(res, body.status, { error: body.error });
    return;
  }
  const result = await resolveBatchQuotes(body.data.items);
  sendJson(res, result.status, result.payload);
}
