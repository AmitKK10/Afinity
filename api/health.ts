import type { ApiRequestLike, ApiResponseLike } from './_market.js';
import { getHealthPayload, sendJson } from './_market.js';

export default function handler(req: ApiRequestLike, res: ApiResponseLike): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  sendJson(res, 200, getHealthPayload());
}
