import type { ApiRequestLike, ApiResponseLike } from './_market.js';
import { sendJson } from './_market.js';

export default function handler(_req: ApiRequestLike, res: ApiResponseLike): void {
  sendJson(res, 404, { error: 'API endpoint not found' });
}
