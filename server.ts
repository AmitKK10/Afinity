import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  getHealthPayload,
  resolveBatchQuotes,
  resolveMutualFundNav,
  resolveStockQuote,
} from './api/_market';

const app = express();
const PORT = 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// 1. Health check
app.get('/api/health', (_req, res) => {
  res.json(getHealthPayload());
});

// 2. Single Stock/ETF Quote API
app.get('/api/market-price/stock', async (req, res) => {
  const symbol = typeof req.query.symbol === 'string' ? req.query.symbol : '';
  const name = typeof req.query.name === 'string' ? req.query.name : undefined;
  const exchange = typeof req.query.exchange === 'string' ? req.query.exchange : undefined;
  const bseCode = typeof req.query.bseCode === 'string' ? req.query.bseCode : undefined;
  const isin = typeof req.query.isin === 'string' ? req.query.isin : undefined;
  const providerSymbol = typeof req.query.providerSymbol === 'string' ? req.query.providerSymbol : undefined;
  const result = await resolveStockQuote(symbol, name, {
    exchange,
    bseCode,
    isin,
    providerSymbol,
  });
  res.status(result.status).json(result.payload);
});

// 3. Single Mutual Fund NAV API (via AMFI Open API)
app.get('/api/market-price/mf', async (req, res) => {
  const schemeCode = typeof req.query.schemeCode === 'string' ? req.query.schemeCode : '';
  const result = await resolveMutualFundNav(schemeCode);
  res.status(result.status).json(result.payload);
});

// 4. Batch Price Refresh API for concurrent resolution
app.post('/api/market-price/batch', async (req, res) => {
  const result = await resolveBatchQuotes(req.body?.items);
  res.status(result.status).json(result.payload);
});

// Handle malformed JSON bodies cleanly on API routes
app.use('/api', (err: { status?: number; type?: string } | null, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    res.status(413).json({ error: 'Request payload too large' });
    return;
  }
  next(err);
});

// Return JSON 404 for unknown /api routes instead of falling through to SPA HTML
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Vite middleware & Static Serving setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const cleanup = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.on('SIGTERM', cleanup);
  process.on('SIGINT', cleanup);
}

startServer();
