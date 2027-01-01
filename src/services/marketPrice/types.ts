import {
  InvestmentPriceRefreshFrequency,
  MarketPriceResult,
  PortfolioPriceRefreshSummary,
  InvestmentHolding,
} from '../../types';

export interface StockQuoteQueryOptions {
  exchange?: string;
  bseCode?: string;
  isin?: string;
  providerSymbol?: string;
  name?: string;
}

export interface MarketPriceProvider {
  name: string;
  getStockPrice(symbol: string, options?: StockQuoteQueryOptions): Promise<MarketPriceResult>;
  getEtfPrice?(symbol: string, options?: StockQuoteQueryOptions): Promise<MarketPriceResult>;
  getMutualFundNAV(schemeCodeOrIdentifier: string, fundName?: string): Promise<MarketPriceResult>;
  getGoldPrice(unit?: string, assetType?: string): Promise<MarketPriceResult>;
  searchMutualFunds?(query: string): Promise<Array<{ schemeCode: string; schemeName: string }>>;
}

export interface RefreshPortfolioOptions {
  force?: boolean;
  frequency?: InvestmentPriceRefreshFrequency;
  customHoldings?: InvestmentHolding[];
}

export interface RefreshIntervalConfig {
  intervalHours: number;
  label: string;
  description: string;
}
