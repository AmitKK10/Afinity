import { ApiRequestLike, ApiResponseLike, getHealthPayload, sendJson } from './_market';

export default function handler(req: ApiRequestLike, res: ApiResponseLike): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  sendJson(res, 200, getHealthPayload());
}
