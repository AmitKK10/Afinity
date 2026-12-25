import { ApiRequestLike, ApiResponseLike, sendJson } from './_market';

export default function handler(_req: ApiRequestLike, res: ApiResponseLike): void {
  sendJson(res, 404, { error: 'API endpoint not found' });
}
