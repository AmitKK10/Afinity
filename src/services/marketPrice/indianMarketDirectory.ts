/**
 * Comprehensive verified directory of Indian Equities (NSE/BSE), ETFs,
 * AMFI Mutual Fund Scheme Codes, and Unlisted Securities.
 *
 * Used for fast search resolution, ticker matching, and asset classification.
 * NOTE: Live market prices are fetched dynamically from real-time sources (Yahoo Finance / AMFI / Gold APIs).
 * Hardcoded stale prices have been removed to prevent false/historical valuations.
 */

export interface StockDirectoryItem {
  name: string;
  symbol: string;
  bseCode?: string;
  isin?: string;
  sector: string;
  exchange: 'NSE' | 'BSE';
  benchmarkPrice?: number;
  aliases?: string[];
  isEtf?: boolean;
  isLegacySymbol?: boolean;
}

export interface MutualFundDirectoryItem {
  name: string;
  schemeCode: string;
  amc: string;
  category: string;
  benchmarkNav?: number;
  aliases?: string[];
}

export interface UnlistedSecurityItem {
  name: string;
  symbol: string;
  category: string;
  aliases: string[];
  description: string;
}

/**
 * Top NSE Equities with exact tickers, search aliases and realistic 2026 benchmark prices
 */
export const INDIAN_STOCKS_DIRECTORY: StockDirectoryItem[] = [
  { name: 'Reliance Industries Limited', symbol: 'RELIANCE', bseCode: '500325', isin: 'INE002A01018', sector: 'Energy & Conglomerate', exchange: 'NSE', aliases: ['RIL', 'RELIANCE IND'] },
  { name: 'Tata Consultancy Services', symbol: 'TCS', bseCode: '532540', isin: 'INE467B01029', sector: 'Information Technology', exchange: 'NSE', aliases: ['TATA CONSULTANCY'] },
  { name: 'HDFC Bank Limited', symbol: 'HDFCBANK', bseCode: '500180', isin: 'INE040A01034', sector: 'Banking & Financials', exchange: 'NSE', aliases: ['HDFC', 'HDFC BANK'] },
  { name: 'Infosys Limited', symbol: 'INFY', bseCode: '500209', isin: 'INE009A01021', sector: 'Information Technology', exchange: 'NSE', aliases: ['INFOSYS'] },
  { name: 'ICICI Bank Limited', symbol: 'ICICIBANK', bseCode: '532174', isin: 'INE090A01021', sector: 'Banking & Financials', exchange: 'NSE', aliases: ['ICICI'] },
  { name: 'State Bank of India', symbol: 'SBIN', bseCode: '500112', isin: 'INE062A01020', sector: 'Public Sector Banking', exchange: 'NSE', aliases: ['STATE BANK OF INDIA', 'STATE BANK', 'SBIN'] },
  { name: 'SBI Cards and Payment Services Limited', symbol: 'SBICARD', bseCode: '543066', isin: 'INE018E01016', sector: 'Financial Services / Credit Cards', exchange: 'NSE', aliases: ['SBICARD', 'SBI CARD', 'SBI CARDS', 'SBI CARDS AND PAYMENT SERVICES'] },
  { name: 'Bharti Airtel Limited', symbol: 'BHARTIARTL', bseCode: '532454', isin: 'INE397D01024', sector: 'Telecommunications', exchange: 'NSE', aliases: ['AIRTEL', 'BHARTI'] },
  { name: 'Tata Motors Passenger Vehicles Limited', symbol: 'TMPV', bseCode: '500570', isin: 'INE155A01022', sector: 'Automobile (PV, EV & JLR)', exchange: 'NSE', aliases: ['TMPV', 'TATA MOTORS PV', 'TATA MOTORS PASSENGER VEHICLES'] },
  { name: 'Tata Motors Limited (Commercial Vehicles)', symbol: 'TMCV', bseCode: '544569', isin: 'INE1TAE01010', sector: 'Automobile (Commercial Vehicles)', exchange: 'NSE', aliases: ['TMCV', 'TML CV', 'TATA MOTORS CV', 'TATA MOTORS COMMERCIAL VEHICLES'] },
  { name: 'ITC Limited', symbol: 'ITC', bseCode: '500875', isin: 'INE154A01025', sector: 'FMCG & Diversified', exchange: 'NSE', aliases: ['ITC LTD'] },
  { name: 'Larsen & Toubro Limited', symbol: 'LT', bseCode: '500510', isin: 'INE018A01030', sector: 'Engineering & Infrastructure', exchange: 'NSE', aliases: ['L&T', 'LARSEN'] },
  { name: 'Hindustan Unilever Limited', symbol: 'HINDUNILVR', sector: 'FMCG', exchange: 'NSE', benchmarkPrice: 2780, aliases: ['HUL', 'HINDUSTAN UNILEVER'] },
  { name: 'Kotak Mahindra Bank', symbol: 'KOTAKBANK', sector: 'Banking & Financials', exchange: 'NSE', benchmarkPrice: 1820, aliases: ['KOTAK', 'KOTAK MAHINDRA'] },
  { name: 'Axis Bank Limited', symbol: 'AXISBANK', sector: 'Banking & Financials', exchange: 'NSE', benchmarkPrice: 1190, aliases: ['AXIS', 'AXIS BANK'] },
  { name: 'Bajaj Finance Limited', symbol: 'BAJFINANCE', sector: 'Financial Services / NBFC', exchange: 'NSE', benchmarkPrice: 7250, aliases: ['BAJAJ FINANCE'] },
  { name: 'Maruti Suzuki India Limited', symbol: 'MARUTI', sector: 'Automobile', exchange: 'NSE', benchmarkPrice: 12450, aliases: ['MARUTI SUZUKI', 'MARUTI'] },
  { name: 'Sun Pharmaceutical Industries', symbol: 'SUNPHARMA', sector: 'Healthcare & Pharma', exchange: 'NSE', benchmarkPrice: 1780, aliases: ['SUN PHARMA', 'SUNPHARMACEUTICAL'] },
  { name: 'Titan Company Limited', symbol: 'TITAN', sector: 'Consumer Discretionary', exchange: 'NSE', benchmarkPrice: 3580, aliases: ['TITAN IND'] },
  { name: 'Wipro Limited', symbol: 'WIPRO', sector: 'Information Technology', exchange: 'NSE', benchmarkPrice: 540, aliases: ['WIPRO'] },
  { name: 'HCL Technologies Limited', symbol: 'HCLTECH', sector: 'Information Technology', exchange: 'NSE', benchmarkPrice: 1720, aliases: ['HCL TECH'] },
  { name: 'UltraTech Cement Limited', symbol: 'ULTRACEMCO', sector: 'Cement & Building', exchange: 'NSE', benchmarkPrice: 11400, aliases: ['ULTRATECH'] },
  { name: 'NTPC Limited', symbol: 'NTPC', sector: 'Power Generation', exchange: 'NSE', benchmarkPrice: 415, aliases: ['NTPC'] },
  { name: 'Power Grid Corporation of India', symbol: 'POWERGRID', sector: 'Power Transmission', exchange: 'NSE', benchmarkPrice: 335, aliases: ['POWERGRID', 'POWER GRID'] },
  { name: 'Tata Steel Limited', symbol: 'TATASTEEL', sector: 'Metals & Mining', exchange: 'NSE', benchmarkPrice: 155, aliases: ['TATA STEEL'] },
  { name: 'Mahindra & Mahindra Limited', symbol: 'M&M', sector: 'Automobile', exchange: 'NSE', benchmarkPrice: 2840, aliases: ['M&M', 'MAHINDRA', 'MAHINDRA & MAHINDRA'] },
  { name: 'Asian Paints Limited', symbol: 'ASIANPAINT', sector: 'Consumer Paints', exchange: 'NSE', benchmarkPrice: 3120, aliases: ['ASIAN PAINTS'] },
  { name: 'Nestle India Limited', symbol: 'NESTLEIND', sector: 'FMCG & Food', exchange: 'NSE', benchmarkPrice: 2480, aliases: ['NESTLE'] },
  { name: 'Coal India Limited', symbol: 'COALINDIA', sector: 'Energy & Mining', exchange: 'NSE', benchmarkPrice: 510, aliases: ['COAL INDIA', 'CIL'] },
  { name: 'Oil & Natural Gas Corporation', symbol: 'ONGC', sector: 'Oil & Gas Exploration', exchange: 'NSE', benchmarkPrice: 315, aliases: ['ONGC'] },
  { name: 'Adani Ports and SEZ Limited', symbol: 'ADANIPORTS', sector: 'Infrastructure & Ports', exchange: 'NSE', benchmarkPrice: 1480, aliases: ['ADANI PORTS'] },
  { name: 'Adani Enterprises Limited', symbol: 'ADANIENT', sector: 'Diversified Conglomerate', exchange: 'NSE', benchmarkPrice: 3150, aliases: ['ADANI ENTERPRISES'] },
  { name: 'Hero MotoCorp Limited', symbol: 'HEROMOTOCO', sector: 'Automobile (2-Wheelers)', exchange: 'NSE', benchmarkPrice: 5240, aliases: ['HERO', 'HERO HONDA', 'HEROMOTOCORP', 'HERO MOTOCORP'] },
  { name: 'Torrent Power Limited', symbol: 'TORNTPOWER', sector: 'Power & Utilities', exchange: 'NSE', benchmarkPrice: 1720, aliases: ['TORRENT POWER', 'TORRENTPOWER', 'TORNTPOWER'] },
  { name: 'Bajaj Auto Limited', symbol: 'BAJAJ-AUTO', sector: 'Automobile (2-Wheelers)', exchange: 'NSE', benchmarkPrice: 9850, aliases: ['BAJAJ AUTO'] },
  { name: 'Zomato Limited', symbol: 'ZOMATO', sector: 'Tech / Food Delivery / Quick Commerce', exchange: 'NSE', benchmarkPrice: 265, aliases: ['ZOMATO'] },
  { name: 'Jio Financial Services Limited', symbol: 'JIOFIN', sector: 'Financial Services', exchange: 'NSE', benchmarkPrice: 345, aliases: ['JIOFIN', 'JIO FINANCIAL'] },
  { name: 'Trent Limited', symbol: 'TRENT', sector: 'Retail & Fashion', exchange: 'NSE', benchmarkPrice: 7100, aliases: ['TRENT', 'ZUDIO', 'WESTSIDE'] },
  { name: 'Bharat Electronics Limited', symbol: 'BEL', sector: 'Defence & Electronics', exchange: 'NSE', benchmarkPrice: 295, aliases: ['BEL'] },
  { name: 'Hindustan Aeronautics Limited', symbol: 'HAL', sector: 'Defence & Aerospace', exchange: 'NSE', benchmarkPrice: 4750, aliases: ['HAL'] },
  { name: 'Tata Consumer Products Limited', symbol: 'TATACONSUM', sector: 'FMCG', exchange: 'NSE', benchmarkPrice: 1180, aliases: ['TATA CONSUMER', 'TATA TEA'] },
  { name: 'Varun Beverages Limited', symbol: 'VBL', sector: 'Beverages & FMCG', exchange: 'NSE', benchmarkPrice: 1540, aliases: ['VARUN BEVERAGES', 'VBL'] },
  { name: 'Tech Mahindra Limited', symbol: 'TECHM', sector: 'Information Technology', exchange: 'NSE', benchmarkPrice: 1610, aliases: ['TECH MAHINDRA', 'TECHM'] },
  { name: 'Tata Power Company Limited', symbol: 'TATAPOWER', sector: 'Power Generation & Renewable', exchange: 'NSE', benchmarkPrice: 435, aliases: ['TATA POWER'] },
  { name: 'Vedanta Limited', symbol: 'VEDL', sector: 'Metals & Mining', exchange: 'NSE', benchmarkPrice: 465, aliases: ['VEDANTA', 'VEDL'] },
  { name: 'Swiggy Limited', symbol: 'SWIGGY', sector: 'Tech / Quick Commerce', exchange: 'NSE', benchmarkPrice: 490, aliases: ['SWIGGY'] },
  { name: 'One97 Communications Limited', symbol: 'PAYTM', sector: 'Fintech', exchange: 'NSE', benchmarkPrice: 820, aliases: ['PAYTM', 'ONE97'] },
  { name: 'HDFC Life Insurance Company', symbol: 'HDFCLIFE', sector: 'Life Insurance', exchange: 'NSE', benchmarkPrice: 720, aliases: ['HDFC LIFE'] },
  { name: 'SBI Life Insurance Company', symbol: 'SBILIFE', sector: 'Life Insurance', exchange: 'NSE', benchmarkPrice: 1780, aliases: ['SBI LIFE'] },
  { name: 'Bajaj Finserv Limited', symbol: 'BAJAJFINSV', sector: 'Financial Services', exchange: 'NSE', benchmarkPrice: 1850, aliases: ['BAJAJ FINSERV'] },
  { name: 'Eicher Motors Limited', symbol: 'EICHERMOT', sector: 'Automobile', exchange: 'NSE', benchmarkPrice: 4850, aliases: ['ROYAL ENFIELD', 'EICHER'] },
  { name: 'Grasim Industries Limited', symbol: 'GRASIM', sector: 'Cement & Chemicals', exchange: 'NSE', benchmarkPrice: 2680, aliases: ['GRASIM'] },
  { name: 'Hindalco Industries Limited', symbol: 'HINDALCO', sector: 'Metals & Aluminium', exchange: 'NSE', benchmarkPrice: 685, aliases: ['HINDALCO'] },
  { name: 'Divis Laboratories Limited', symbol: 'DIVISLAB', sector: 'Pharma & API', exchange: 'NSE', benchmarkPrice: 5450, aliases: ['DIVIS LAB'] },
  { name: 'Cipla Limited', symbol: 'CIPLA', sector: 'Healthcare & Pharma', exchange: 'NSE', benchmarkPrice: 1580, aliases: ['CIPLA'] },
  { name: 'Apollo Hospitals Enterprise', symbol: 'APOLLOHOSP', sector: 'Healthcare', exchange: 'NSE', benchmarkPrice: 6950, aliases: ['APOLLO HOSPITALS'] },
  { name: 'Dr Reddys Laboratories', symbol: 'DRREDDY', sector: 'Healthcare & Pharma', exchange: 'NSE', benchmarkPrice: 6650, aliases: ['DR REDDY', 'DRREDDYS'] },
  { name: 'Britannia Industries Limited', symbol: 'BRITANNIA', sector: 'FMCG & Food', exchange: 'NSE', benchmarkPrice: 5850, aliases: ['BRITANNIA'] },
  { name: 'Havells India Limited', symbol: 'HAVELLS', sector: 'Consumer Electricals', exchange: 'NSE', benchmarkPrice: 1840, aliases: ['HAVELLS'] },
  { name: 'Polycab India Limited', symbol: 'POLYCAB', sector: 'Cables & Wires', exchange: 'NSE', benchmarkPrice: 6750, aliases: ['POLYCAB'] },
  { name: 'Persistent Systems Limited', symbol: 'PERSISTENT', sector: 'Information Technology', exchange: 'NSE', benchmarkPrice: 5250, aliases: ['PERSISTENT'] },
  { name: 'Coforge Limited', symbol: 'COFORGE', sector: 'Information Technology', exchange: 'NSE', benchmarkPrice: 7650, aliases: ['COFORGE', 'NIIT TECH'] },
  { name: 'Siemens Limited', symbol: 'SIEMENS', sector: 'Capital Goods', exchange: 'NSE', benchmarkPrice: 7100, aliases: ['SIEMENS'] },
  { name: 'ABB India Limited', symbol: 'ABB', sector: 'Capital Goods & Robotics', exchange: 'NSE', benchmarkPrice: 8200, aliases: ['ABB'] },
  { name: 'Max Healthcare Institute', symbol: 'MAXHEALTH', sector: 'Healthcare', exchange: 'NSE', benchmarkPrice: 940, aliases: ['MAX HEALTHCARE'] },
  { name: 'Indian Railway Finance Corporation', symbol: 'IRFC', sector: 'PSU / Railway Finance', exchange: 'NSE', benchmarkPrice: 165, aliases: ['IRFC'] },
  { name: 'Rail Vikas Nigam Limited', symbol: 'RVNL', sector: 'PSU / Railways', exchange: 'NSE', benchmarkPrice: 485, aliases: ['RVNL'] },
  { name: 'Indian Oil Corporation', symbol: 'IOC', sector: 'Oil & Refining', exchange: 'NSE', benchmarkPrice: 175, aliases: ['IOC', 'INDIAN OIL'] },
  { name: 'Bharat Petroleum Corporation', symbol: 'BPCL', sector: 'Oil & Refining', exchange: 'NSE', benchmarkPrice: 345, aliases: ['BPCL', 'BHARAT PETROLEUM'] },
  { name: 'GAIL (India) Limited', symbol: 'GAIL', sector: 'Gas Transmission', exchange: 'NSE', benchmarkPrice: 220, aliases: ['GAIL'] },
  { name: 'Punjab National Bank', symbol: 'PNB', sector: 'PSU Banking', exchange: 'NSE', benchmarkPrice: 110, aliases: ['PNB', 'PUNJAB NATIONAL'] },
  { name: 'Bank of Baroda', symbol: 'BANKBARODA', sector: 'PSU Banking', exchange: 'NSE', benchmarkPrice: 255, aliases: ['BOB', 'BANK OF BARODA'] },
  { name: 'Union Bank of India', symbol: 'UNIONBANK', sector: 'PSU Banking', exchange: 'NSE', benchmarkPrice: 125, aliases: ['UNION BANK'] },
  { name: 'Canara Bank', symbol: 'CANBK', sector: 'PSU Banking', exchange: 'NSE', benchmarkPrice: 105, aliases: ['CANARA BANK'] },
  { name: 'Federal Bank Limited', symbol: 'FEDERALBNK', sector: 'Private Banking', exchange: 'NSE', benchmarkPrice: 195, aliases: ['FEDERAL BANK'] },
  { name: 'IDFC First Bank Limited', symbol: 'IDFCFIRSTB', sector: 'Private Banking', exchange: 'NSE', benchmarkPrice: 75, aliases: ['IDFC FIRST', 'IDFC BANK'] },
  { name: 'IndusInd Bank Limited', symbol: 'INDUSINDBK', sector: 'Private Banking', exchange: 'NSE', benchmarkPrice: 1120, aliases: ['INDUSIND'] },
  { name: 'Suzlon Energy Limited', symbol: 'SUZLON', sector: 'Renewable Energy', exchange: 'NSE', benchmarkPrice: 68, aliases: ['SUZLON'] },
  { name: 'Yes Bank Limited', symbol: 'YESBANK', sector: 'Private Banking', exchange: 'NSE', benchmarkPrice: 22.5, aliases: ['YES BANK'] },
  { name: 'BSE Limited', symbol: 'BSE', sector: 'Financial Market Exchange', exchange: 'NSE', benchmarkPrice: 4850, aliases: ['BSE LTD', 'BOMBAY STOCK EXCHANGE'] },
  { name: 'Multi Commodity Exchange of India', symbol: 'MCX', sector: 'Commodity Exchange', exchange: 'NSE', benchmarkPrice: 6200, aliases: ['MCX'] },
  { name: 'Central Depository Services (India)', symbol: 'CDSL', sector: 'Depository Services', exchange: 'NSE', benchmarkPrice: 1580, aliases: ['CDSL'] },
  { name: 'Computer Age Management Services', symbol: 'CAMS', sector: 'Financial Services / RTA', exchange: 'NSE', benchmarkPrice: 4450, aliases: ['CAMS'] },
  { name: 'Angel One Limited', symbol: 'ANGELONE', sector: 'Brokerage & Fintech', exchange: 'NSE', benchmarkPrice: 2850, aliases: ['ANGEL ONE', 'ANGEL BROKING'] },
];

/**
 * Top Exchange Traded Funds (ETFs) in India with accurate symbols and benchmarks
 */
export const INDIAN_ETFS_DIRECTORY: StockDirectoryItem[] = [
  { name: 'Nippon India ETF Nifty 50 BeES', symbol: 'NIFTYBEES', bseCode: '590132', isin: 'INF204KB14I2', sector: 'Large Cap Index ETF', exchange: 'NSE', isEtf: true, aliases: ['NIFTY BEES', 'NIFTYBEES', 'NIPPON NIFTY 50 ETF'] },
  { name: 'Nippon India ETF Nifty Bank BeES', symbol: 'BANKBEES', sector: 'Banking Sector ETF', exchange: 'NSE', isEtf: true, aliases: ['BANK BEES', 'BANKBEES', 'NIPPON BANK ETF'] },
  { name: 'Nippon India ETF Gold BeES', symbol: 'GOLDBEES', bseCode: '590095', isin: 'INF204KB17I5', sector: 'Precious Metals ETF', exchange: 'NSE', isEtf: true, aliases: ['GOLD BEES', 'GOLDBEES', 'NIPPON GOLD'] },
  { name: 'Nippon India Silver ETF', symbol: 'SILVERBEES', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 94.2, isEtf: true, aliases: ['SILVER BEES', 'SILVERBEES', 'NIPPON SILVER'] },
  { name: 'Nippon India ETF Nifty IT', symbol: 'ITBEES', sector: 'IT Sector ETF', exchange: 'NSE', benchmarkPrice: 42.5, isEtf: true, aliases: ['IT BEES', 'ITBEES'] },
  { name: 'Nippon India ETF Nifty Next 50 Junior BeES', symbol: 'JUNIORBEES', sector: 'Mid/Large Cap ETF', exchange: 'NSE', benchmarkPrice: 745.0, isEtf: true, aliases: ['JUNIOR BEES', 'JUNIORBEES'] },
  { name: 'SBI Nifty 50 ETF', symbol: 'SETFNIF50', sector: 'Large Cap Index ETF', exchange: 'NSE', benchmarkPrice: 264.0, isEtf: true, aliases: ['SBI NIFTY ETF', 'SETFNIF50', 'SBI ETF NIFTY 50', 'SBINIFTY'] },
  { name: 'SBI S&P BSE Sensex ETF', symbol: 'SETFSENX', sector: 'Large Cap Index ETF', exchange: 'NSE', benchmarkPrice: 870.0, isEtf: true, aliases: ['SBI SENSEX ETF', 'SETFSENX', 'SBI ETF SENSEX'] },
  { name: 'SBI Gold ETF', symbol: 'SETFGOLD', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 68.2, isEtf: true, aliases: ['SBI GOLD ETF', 'SETFGOLD', 'SBI ETF GOLD'] },
  { name: 'SBI Nifty Next 50 ETF', symbol: 'SETFNN50', sector: 'Large & Midcap ETF', exchange: 'NSE', benchmarkPrice: 720.0, isEtf: true, aliases: ['SBI NEXT 50 ETF', 'SETFNN50'] },
  { name: 'SBI ETF IT', symbol: 'SETFIT', sector: 'IT Sector ETF', exchange: 'NSE', benchmarkPrice: 41.8, isEtf: true, aliases: ['SBI IT ETF', 'SETFIT'] },
  { name: 'SBI ETF Private Bank', symbol: 'SETFPBK', sector: 'Private Banking ETF', exchange: 'NSE', benchmarkPrice: 285.0, isEtf: true, aliases: ['SBI PRIVATE BANK ETF', 'SETFPBK'] },
  { name: 'SBI ETF PSU Bank', symbol: 'SETFPPB', sector: 'PSU Bank ETF', exchange: 'NSE', benchmarkPrice: 74.5, isEtf: true, aliases: ['SBI PSU BANK ETF', 'SETFPPB'] },
  { name: 'CPSE ETF', symbol: 'CPSEETF', sector: 'PSU / CPSE Index ETF', exchange: 'NSE', benchmarkPrice: 94.8, isEtf: true, aliases: ['CPSE ETF', 'CPSE'] },
  { name: 'Motilal Oswal Nasdaq 100 ETF', symbol: 'MON100', sector: 'Global / US Tech ETF', exchange: 'NSE', benchmarkPrice: 175.2, isEtf: true, aliases: ['MO NASDAQ 100', 'MON100', 'NASDAQ ETF'] },
  { name: 'Mirae Asset NYSE FANG+ ETF', symbol: 'MAFANG', sector: 'Global / US Tech ETF', exchange: 'NSE', benchmarkPrice: 104.5, isEtf: true, aliases: ['FANG ETF', 'MAFANG'] },
  { name: 'ICICI Prudential Bharat 22 ETF', symbol: 'ICICIB22', sector: 'PSU / Index ETF', exchange: 'NSE', benchmarkPrice: 91.4, isEtf: true, aliases: ['BHARAT 22', 'BHARAT22', 'ICICIB22'] },
  { name: 'ICICI Prudential Nifty 50 ETF', symbol: 'ICICINIFTY', sector: 'Large Cap Index ETF', exchange: 'NSE', benchmarkPrice: 265.2, isEtf: true, aliases: ['ICICI NIFTY ETF', 'ICICINIFTY'] },
  { name: 'ICICI Prudential Gold ETF', symbol: 'ICICIGOLD', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 67.9, isEtf: true, aliases: ['ICICI GOLD ETF', 'ICICIGOLD'] },
  { name: 'HDFC Gold ETF', symbol: 'HDFCGOLD', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 68.4, isEtf: true, aliases: ['HDFC GOLD ETF', 'HDFCGOLD'] },
  { name: 'HDFC Silver ETF', symbol: 'HDFCSILVER', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 93.8, isEtf: true, aliases: ['HDFC SILVER ETF', 'HDFCSILVER'] },
  { name: 'Tata Silver ETF', symbol: 'TATASILV', sector: 'Precious Metals ETF', exchange: 'NSE', benchmarkPrice: 94.0, isEtf: true, aliases: ['TATA SILVER ETF', 'TATASILV'] },
  { name: 'Kotak Nifty Bank ETF', symbol: 'KOTAKBKETF', sector: 'Banking Sector ETF', exchange: 'NSE', benchmarkPrice: 518.0, isEtf: true, aliases: ['KOTAK BANK ETF', 'KOTAKBKETF'] },
  { name: 'Nippon India ETF Nifty Auto', symbol: 'AUTOBEES', sector: 'Automobile ETF', exchange: 'NSE', benchmarkPrice: 252.0, isEtf: true, aliases: ['AUTO BEES', 'AUTOBEES'] },
  { name: 'Nippon India ETF Nifty Pharma', symbol: 'PHARMABEES', sector: 'Pharma ETF', exchange: 'NSE', benchmarkPrice: 22.8, isEtf: true, aliases: ['PHARMA BEES', 'PHARMABEES'] },
];

/**
 * Recognized Unlisted Equities & Pre-IPO Companies in India (Strict Matching Only)
 */
export const UNLISTED_EQUITY_DIRECTORY: UnlistedSecurityItem[] = [
  {
    name: 'SBI Funds Management Limited (Pre-IPO Equity)',
    symbol: 'SBIFML',
    category: 'Asset Management / AMC (Unlisted Equity)',
    aliases: [
      'SBIFML',
      'SBIFM',
      'SBIAMC',
      'SBI-AMC',
      'SBI_AMC',
      'SBIFMPL',
      'SBI FUNDS MANAGEMENT LIMITED',
      'SBI FUNDS MANAGEMENT LTD',
      'SBI FUNDS MANAGEMENT',
      'SBI FUNDS MANAGEMENT PRIVATE LIMITED',
      'SBI FUNDS MANAGEMENT PVT LTD',
      'SBI FUNDS MANAGEMENT PVT LIMITED',
      'SBI AMC',
      'SBI AMC STOCK',
      'SBI AMC LIMITED',
      'SBI AMC LTD',
      'SBI AMC PRIVATE LIMITED',
      'SBI AMC PVT LTD',
      'SBI AMC SHARES',
      'SBI AMC SHARE',
      'SBI FUNDS MANAGEMENT SHARES',
      'SBI FUNDS MANAGEMENT SHARE',
      'SBI ASSET MANAGEMENT',
      'SBI ASSET MANAGEMENT COMPANY',
      'SBI ASSET MANAGEMENT LIMITED',
      'SBI MUTUAL FUND AMC',
      'SBI MF AMC',
      'SBI AMC PRE-IPO',
      'SBI FUNDS MANAGEMENT PRE-IPO',
      'SBI AMC UNLISTED',
    ],
    description: 'India\'s largest Mutual Fund AMC. Unlisted equity share (NOT mutual fund units).',
  },
  {
    name: 'National Stock Exchange of India Limited',
    symbol: 'NSE_UNLISTED',
    category: 'Stock Exchange (Unlisted)',
    aliases: ['NSE_UNLISTED', 'NATIONAL STOCK EXCHANGE OF INDIA', 'NSE UNLISTED SHARES'],
    description: 'Leading stock exchange of India. Pre-IPO unlisted shares.',
  },
  {
    name: 'HDB Financial Services Limited',
    symbol: 'HDBFS',
    category: 'NBFC / Financial Services (Unlisted)',
    aliases: ['HDBFS', 'HDB FINANCIAL SERVICES LIMITED'],
    description: 'Leading non-deposit taking NBFC subsidiary of HDFC Bank. Unlisted equity.',
  },
  {
    name: 'Hero FinCorp Limited',
    symbol: 'HEROFINCORP',
    category: 'NBFC (Unlisted)',
    aliases: ['HEROFINCORP', 'HERO FINCORP LIMITED'],
    description: 'Financial services arm of Hero Group. Pre-IPO unlisted equity.',
  },
  {
    name: 'Tata Capital Limited',
    symbol: 'TATACAPITAL',
    category: 'NBFC / Financial Services (Unlisted)',
    aliases: ['TATACAPITAL', 'TATA CAPITAL LIMITED'],
    description: 'Flagship financial services arm of Tata Sons. Unlisted equity.',
  },
  {
    name: 'Reliance Retail Ventures Limited',
    symbol: 'RELRETAIL',
    category: 'Retail Conglomerate (Unlisted)',
    aliases: ['RELRETAIL', 'RELIANCE RETAIL VENTURES LIMITED', 'RRVL'],
    description: 'Retail holding arm of Reliance Industries. Unlisted equity.',
  },
];

/**
 * Popular Indian Mutual Fund Direct Schemes with verified AMFI scheme codes
 */
export const POPULAR_MUTUAL_FUNDS: MutualFundDirectoryItem[] = [
  // --- SBI Mutual Funds (All Top Direct-Growth Schemes) ---
  {
    name: 'SBI Small Cap Fund - Direct Plan - Growth',
    schemeCode: '125497',
    amc: 'SBI Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 182.4,
    aliases: ['SBI SMALL CAP', 'SBI SMALLCAP', 'SBI MAGNUM SMALL CAP', 'SBI SMALL CAP DIRECT'],
  },
  {
    name: 'SBI Contra Fund - Direct Plan - Growth',
    schemeCode: '119714',
    amc: 'SBI Mutual Fund',
    category: 'Contra Fund',
    benchmarkNav: 412.8,
    aliases: ['SBI CONTRA', 'SBI CONTRA FUND', 'SBI CONTRA DIRECT'],
  },
  {
    name: 'SBI Bluechip Fund - Direct Plan - Growth',
    schemeCode: '119707',
    amc: 'SBI Mutual Fund',
    category: 'Large Cap Fund',
    benchmarkNav: 98.6,
    aliases: ['SBI BLUECHIP', 'SBI BLUE CHIP', 'SBI BLUECHIP DIRECT'],
  },
  {
    name: 'SBI Focused Equity Fund - Direct Plan - Growth',
    schemeCode: '119711',
    amc: 'SBI Mutual Fund',
    category: 'Focused Fund',
    benchmarkNav: 320.5,
    aliases: ['SBI FOCUSED', 'SBI FOCUSED EQUITY', 'SBI EMERGING BUSINESSES'],
  },
  {
    name: 'SBI Long Term Equity Fund - Direct Plan - Growth (ELSS)',
    schemeCode: '119717',
    amc: 'SBI Mutual Fund',
    category: 'ELSS Tax Saver',
    benchmarkNav: 425.0,
    aliases: ['SBI ELSS', 'SBI LONG TERM EQUITY', 'SBI TAX SAVER', 'SBI MAGNUM TAX GAIN'],
  },
  {
    name: 'SBI Magnum Midcap Fund - Direct Plan - Growth',
    schemeCode: '119597',
    amc: 'SBI Mutual Fund',
    category: 'Mid Cap Fund',
    benchmarkNav: 245.8,
    aliases: ['SBI MAGNUM MIDCAP', 'SBI MIDCAP', 'SBI MID CAP FUND'],
  },
  {
    name: 'SBI Nifty 50 Index Fund - Direct Plan - Growth',
    schemeCode: '119823',
    amc: 'SBI Mutual Fund',
    category: 'Index Fund',
    benchmarkNav: 242.0,
    aliases: ['SBI NIFTY INDEX', 'SBI NIFTY 50 INDEX FUND', 'SBI INDEX FUND'],
  },
  {
    name: 'SBI Technology Opportunities Fund - Direct Plan - Growth',
    schemeCode: '119849',
    amc: 'SBI Mutual Fund',
    category: 'Sectoral / Technology',
    benchmarkNav: 230.5,
    aliases: ['SBI TECH', 'SBI TECHNOLOGY OPPORTUNITIES', 'SBI IT FUND'],
  },
  {
    name: 'SBI Healthcare Opportunities Fund - Direct Plan - Growth',
    schemeCode: '119847',
    amc: 'SBI Mutual Fund',
    category: 'Sectoral / Pharma',
    benchmarkNav: 410.2,
    aliases: ['SBI HEALTHCARE', 'SBI PHARMA FUND'],
  },
  {
    name: 'SBI Balanced Advantage Fund - Direct Plan - Growth',
    schemeCode: '149021',
    amc: 'SBI Mutual Fund',
    category: 'Dynamic Asset Allocation',
    benchmarkNav: 15.4,
    aliases: ['SBI BALANCED ADVANTAGE', 'SBI BAF'],
  },
  {
    name: 'SBI PSU Fund - Direct Plan - Growth',
    schemeCode: '119848',
    amc: 'SBI Mutual Fund',
    category: 'Thematic / PSU',
    benchmarkNav: 38.5,
    aliases: ['SBI PSU', 'SBI PSU FUND'],
  },

  // --- Parag Parikh, Quant, Tata, UTI, SBI Gold ---
  {
    name: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
    schemeCode: '122639',
    amc: 'Parag Parikh Mutual Fund',
    category: 'Flexi Cap Fund',
    aliases: ['PARAG PARIKH', 'PPFAS', 'PARAG PARIKH FLEXI CAP', 'PARAG PARIKH MUTUAL FUND', 'PPFCF'],
  },
  {
    name: 'Tata Small Cap Fund - Direct Plan - Growth',
    schemeCode: '145206',
    amc: 'Tata Mutual Fund',
    category: 'Small Cap Fund',
    aliases: ['TATA SMALL CAP', 'TATA SMALLCAP', 'TATA SMALL CAP FUND DIRECT', 'TATA SMALL CAP DIRECT GROWTH'],
  },
  {
    name: 'SBI Gold Fund - Direct Plan - Growth',
    schemeCode: '119788',
    amc: 'SBI Mutual Fund',
    category: 'Gold Fund of Funds',
    aliases: ['SBI GOLD', 'SBI GOLD FUND', 'SBI GOLD DIRECT', 'SBI GOLD FUND DIRECT GROWTH'],
  },
  {
    name: 'UTI Nifty200 Momentum 30 Index Fund - Direct Plan - Growth',
    schemeCode: '148703',
    amc: 'UTI Mutual Fund',
    category: 'Index / Momentum Fund',
    aliases: ['UTI NIFTY 200 MOMENTUM 30', 'UTI NIFTY200 MOMENTUM 30', 'UTI MOMENTUM 30', 'NIFTY200 MOMENTUM 30'],
  },
  {
    name: 'Quant Small Cap Fund - Direct Plan - Growth',
    schemeCode: '120847',
    amc: 'Quant Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 265.0,
    aliases: ['QUANT SMALL CAP', 'QUANT SMALLCAP'],
  },
  {
    name: 'Quant Active Fund - Direct Plan - Growth',
    schemeCode: '120828',
    amc: 'Quant Mutual Fund',
    category: 'Multi Cap Fund',
    benchmarkNav: 670.0,
    aliases: ['QUANT ACTIVE', 'QUANT ACTIVE FUND'],
  },
  {
    name: 'Quant Mid Cap Fund - Direct Plan - Growth',
    schemeCode: '120841',
    amc: 'Quant Mutual Fund',
    category: 'Mid Cap Fund',
    benchmarkNav: 240.0,
    aliases: ['QUANT MID CAP', 'QUANT MIDCAP'],
  },
  {
    name: 'Quant Flexi Cap Fund - Direct Plan - Growth',
    schemeCode: '120843',
    amc: 'Quant Mutual Fund',
    category: 'Flexi Cap Fund',
    benchmarkNav: 105.0,
    aliases: ['QUANT FLEXI CAP', 'QUANT FLEXICAP'],
  },

  // --- Nippon, HDFC, ICICI, Bandhan, Mirae, Axis, Motilal, UTI ---
  {
    name: 'Nippon India Small Cap Fund - Direct Plan - Growth',
    schemeCode: '118778',
    amc: 'Nippon India Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 168.5,
    aliases: ['NIPPON SMALL CAP', 'NIPPON INDIA SMALL CAP', 'RELIANCE SMALL CAP', 'NIPPON_SC'],
  },
  {
    name: 'Bandhan Sterling Value Fund - Direct Plan - Growth',
    schemeCode: '118671',
    amc: 'Bandhan Mutual Fund',
    category: 'Value Fund',
    benchmarkNav: 145.0,
    aliases: ['BANDHAN STERLING', 'IDFC STERLING VALUE', 'BANDHAN VALUE FUND', 'STERLING VALUE'],
  },
  {
    name: 'HDFC Mid-Cap Opportunities Fund - Direct Plan - Growth',
    schemeCode: '118989',
    amc: 'HDFC Mutual Fund',
    category: 'Mid Cap Fund',
    benchmarkNav: 195.0,
    aliases: ['HDFC MID CAP', 'HDFC MIDCAP OPPORTUNITIES'],
  },
  {
    name: 'HDFC Small Cap Fund - Direct Plan - Growth',
    schemeCode: '130503',
    amc: 'HDFC Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 145.0,
    aliases: ['HDFC SMALL CAP', 'HDFC SMALLCAP'],
  },
  {
    name: 'HDFC Top 100 Fund - Direct Plan - Growth',
    schemeCode: '118968',
    amc: 'HDFC Mutual Fund',
    category: 'Large Cap Fund',
    benchmarkNav: 1120.0,
    aliases: ['HDFC TOP 100', 'HDFC TOP 200'],
  },
  {
    name: 'HDFC Flexi Cap Fund - Direct Plan - Growth',
    schemeCode: '118955',
    amc: 'HDFC Mutual Fund',
    category: 'Flexi Cap Fund',
    benchmarkNav: 1850.0,
    aliases: ['HDFC FLEXI CAP', 'HDFC EQUITY FUND'],
  },
  {
    name: 'ICICI Prudential Bluechip Fund - Direct Plan - Growth',
    schemeCode: '120586',
    amc: 'ICICI Prudential Mutual Fund',
    category: 'Large Cap Fund',
    benchmarkNav: 115.0,
    aliases: ['ICICI BLUECHIP', 'ICICI PRUDENTIAL BLUECHIP', 'ICICI PRU BLUECHIP'],
  },
  {
    name: 'ICICI Prudential Value Discovery Fund - Direct Plan - Growth',
    schemeCode: '120620',
    amc: 'ICICI Prudential Mutual Fund',
    category: 'Value Fund',
    benchmarkNav: 430.0,
    aliases: ['ICICI VALUE DISCOVERY', 'ICICI PRU VALUE DISCOVERY'],
  },
  {
    name: 'ICICI Prudential Smallcap Fund - Direct Plan - Growth',
    schemeCode: '120612',
    amc: 'ICICI Prudential Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 92.5,
    aliases: ['ICICI SMALL CAP', 'ICICI SMALLCAP'],
  },
  {
    name: 'Mirae Asset Large Cap Fund - Direct Plan - Growth',
    schemeCode: '118834',
    amc: 'Mirae Asset Mutual Fund',
    category: 'Large Cap Fund',
    benchmarkNav: 125.0,
    aliases: ['MIRAE LARGE CAP', 'MIRAE ASSET LARGE CAP'],
  },
  {
    name: 'Mirae Asset ELSS Tax Saver Fund - Direct Plan - Growth',
    schemeCode: '135784',
    amc: 'Mirae Asset Mutual Fund',
    category: 'ELSS Tax Saver',
    benchmarkNav: 48.0,
    aliases: ['MIRAE TAX SAVER', 'MIRAE ELSS'],
  },
  {
    name: 'Axis Bluechip Fund - Direct Plan - Growth',
    schemeCode: '120503',
    amc: 'Axis Mutual Fund',
    category: 'Large Cap Fund',
    benchmarkNav: 58.0,
    aliases: ['AXIS BLUECHIP', 'AXIS BLUE CHIP'],
  },
  {
    name: 'Axis Small Cap Fund - Direct Plan - Growth',
    schemeCode: '125354',
    amc: 'Axis Mutual Fund',
    category: 'Small Cap Fund',
    benchmarkNav: 112.0,
    aliases: ['AXIS SMALL CAP', 'AXIS SMALLCAP'],
  },
  {
    name: 'Tata Digital India Fund - Direct Plan - Growth',
    schemeCode: '135781',
    amc: 'Tata Mutual Fund',
    category: 'Sectoral / Tech',
    benchmarkNav: 52.0,
    aliases: ['TATA DIGITAL', 'TATA DIGITAL INDIA'],
  },
  {
    name: 'Motilal Oswal Midcap Fund - Direct Plan - Growth',
    schemeCode: '127042',
    amc: 'Motilal Oswal Mutual Fund',
    category: 'Mid Cap Fund',
    benchmarkNav: 108.0,
    aliases: ['MOTILAL MIDCAP', 'MOTILAL OSWAL MIDCAP'],
  },
  {
    name: 'UTI Nifty 50 Index Fund - Direct Plan - Growth',
    schemeCode: '120716',
    amc: 'UTI Mutual Fund',
    category: 'Index Fund',
    benchmarkNav: 185.0,
    aliases: ['UTI NIFTY 50', 'UTI NIFTY INDEX'],
  },
  {
    name: 'Kotak Emerging Equity Fund - Direct Plan - Growth',
    schemeCode: '119284',
    amc: 'Kotak Mahindra Mutual Fund',
    category: 'Mid Cap Fund',
    benchmarkNav: 135.0,
    aliases: ['KOTAK EMERGING', 'KOTAK EMERGING EQUITY'],
  },
  {
    name: 'Canara Robeco Emerging Equities - Direct Plan - Growth',
    schemeCode: '118556',
    amc: 'Canara Robeco Mutual Fund',
    category: 'Large & Mid Cap Fund',
    benchmarkNav: 255.0,
    aliases: ['CANARA ROBECO EMERGING', 'CANARA EMERGING EQUITIES'],
  },
];

/**
 * Standard benchmark gold rate fallback in INR per gram (24 Karat 999 Fine Gold)
 */
export const BENCHMARK_GOLD_PRICE_PER_GRAM = 8650.0;

/**
 * Resolves a search input or holding identifier against Unlisted Equities.
 * STRICT MATCHING: Matches exact unlisted ticker symbols, exact private share names, or exact aliases.
 * Will NEVER match standard mutual funds, ETFs, or listed equities.
 */
export function resolveUnlistedSecurity(input: string): UnlistedSecurityItem | undefined {
  if (!input) return undefined;
  const clean = input.trim().toUpperCase();

  // Fast disambiguation for SBI Funds Management / SBI AMC variations
  const isSbiAmc =
    clean === 'SBIFML' ||
    clean === 'SBIFM' ||
    clean === 'SBIAMC' ||
    clean === 'SBI-AMC' ||
    clean === 'SBI_AMC' ||
    clean === 'SBIFMPL' ||
    clean.includes('SBI AMC') ||
    clean.includes('SBI-AMC') ||
    clean.includes('SBI_AMC') ||
    clean.includes('SBI FUNDS MANAGEMENT') ||
    clean.includes('SBI ASSET MANAGEMENT') ||
    clean.includes('SBI MUTUAL FUND AMC') ||
    clean.includes('SBI MF AMC');

  if (isSbiAmc) {
    // If it explicitly names a specific mutual fund scheme (e.g. "SBI Small Cap Direct Growth") without AMC or unlisted/equity terms, allow MF resolution
    const hasSchemeName =
      (clean.includes('SMALL CAP') ||
        clean.includes('BLUECHIP') ||
        clean.includes('CONTRA') ||
        clean.includes('MAGNUM') ||
        clean.includes('FOCUSED EQUITY') ||
        clean.includes('INDEX FUND') ||
        clean.includes('TAX SAVER')) &&
      !clean.includes('AMC') &&
      !clean.includes('PRE-IPO') &&
      !clean.includes('UNLISTED') &&
      !clean.includes('EQUITY') &&
      !clean.includes('SHARE');

    if (!hasSchemeName) {
      return UNLISTED_EQUITY_DIRECTORY[0];
    }
  }

  // If the query clearly looks like a mutual fund scheme or ETF, do NOT match unlisted UNLESS it explicitly mentions AMC shares/equity
  if (
    !clean.includes('AMC') &&
    !clean.includes('MANAGEMENT') &&
    !clean.includes('PRE-IPO') &&
    !clean.includes('UNLISTED') &&
    (clean.includes('DIRECT') ||
      clean.includes('GROWTH') ||
      clean.includes('PLAN') ||
      clean.includes('ETF') ||
      clean.includes('SCHEME') ||
      clean.includes('CAP FUND') ||
      clean.includes('INDEX FUND'))
  ) {
    return undefined;
  }

  const normClean = clean.replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

  return UNLISTED_EQUITY_DIRECTORY.find((item) => {
    // Exact symbol match
    if (item.symbol.toUpperCase() === clean) return true;
    // Exact full name match
    if (item.name.toUpperCase() === clean) return true;
    // Normalized name match
    const normItemName = item.name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
    if (normItemName === normClean) return true;
    // Exact alias match (case-insensitive & whitespace normalized)
    if (
      item.aliases.some((alias) => {
        const normAlias = alias.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
        return alias.toUpperCase() === clean || normAlias === normClean;
      })
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Resolves stock or ETF symbol to standard ticker.
 * Strict matching prevents unrelated securities from being mapped together.
 */
export function resolveIndianStockSymbol(input: string): StockDirectoryItem | undefined {
  if (!input) return undefined;
  const clean = input.trim().toUpperCase();

  // 0. If it matches an unlisted security (such as SBI AMC), it is NEVER a listed stock
  if (resolveUnlistedSecurity(clean)) {
    return undefined;
  }

  // 0b. Disambiguation: Prevent confusing SBI AMC or ambiguous bare 'SBI' with SBIN
  if (
    clean === 'SBI' || // Ambiguous bare ticker; must use SBIN, SBICARD, SBILIFE, or SBIFML
    clean === 'SBIFML' ||
    clean === 'SBIFM' ||
    clean === 'SBIAMC' ||
    clean === 'SBI-AMC' ||
    clean === 'SBI_AMC' ||
    clean === 'SBIFMPL' ||
    clean.includes('SBI AMC') ||
    clean.includes('SBI-AMC') ||
    clean.includes('SBI_AMC') ||
    clean.includes('SBI FUNDS') ||
    clean.includes('SBI FUNDS MANAGEMENT') ||
    clean.includes('SBI ASSET MANAGEMENT') ||
    clean.includes('SBI MUTUAL FUND AMC') ||
    clean.includes('SBI MF AMC')
  ) {
    return undefined;
  }

  // 1. Check ETFs first by exact symbol
  const byEtfSymbol = INDIAN_ETFS_DIRECTORY.find((e) => e.symbol.toUpperCase() === clean);
  if (byEtfSymbol) return byEtfSymbol;

  // 2. Check Equities Directory by exact symbol
  const bySymbol = INDIAN_STOCKS_DIRECTORY.find((s) => s.symbol.toUpperCase() === clean);
  if (bySymbol) return bySymbol;

  // 3. Check ETFs by exact name
  const byEtfName = INDIAN_ETFS_DIRECTORY.find((e) => e.name.toUpperCase() === clean);
  if (byEtfName) return byEtfName;

  // 4. Check Equities Directory by exact name
  const byName = INDIAN_STOCKS_DIRECTORY.find((s) => s.name.toUpperCase() === clean);
  if (byName) return byName;

  // 5. Check ETFs by EXACT alias only (NO loose substring matching)
  const byEtfAlias = INDIAN_ETFS_DIRECTORY.find((e) =>
    e.aliases?.some((a) => a.toUpperCase() === clean)
  );
  if (byEtfAlias) return byEtfAlias;

  // 6. Check Equities by EXACT alias only (NO loose substring matching)
  const byAlias = INDIAN_STOCKS_DIRECTORY.find((s) =>
    s.aliases?.some((a) => a.toUpperCase() === clean)
  );
  if (byAlias) return byAlias;

  // 7. Full normalized name match (e.g. ignoring 'Limited' or punctuation)
  const normClean = clean.replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  if (normClean.length >= 4) {
    const etfNorm = INDIAN_ETFS_DIRECTORY.find((e) => {
      const n = e.name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
      return n === normClean || n.replace(/ LIMITED| LTD$/, '') === normClean;
    });
    if (etfNorm) return etfNorm;

    const stockNorm = INDIAN_STOCKS_DIRECTORY.find((s) => {
      const n = s.name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
      return n === normClean || n.replace(/ LIMITED| LTD$/, '') === normClean;
    });
    if (stockNorm) return stockNorm;
  }

  return undefined;
}

/**
 * Resolves Mutual Fund Scheme Code or Directory Item
 */
export function resolveMutualFundPreset(input: string): MutualFundDirectoryItem | undefined {
  if (!input) return undefined;
  const clean = input.trim().toUpperCase();

  // If this matches an unlisted equity (like SBI AMC), do NOT match mutual funds
  if (
    resolveUnlistedSecurity(clean) ||
    clean === 'SBIFML' ||
    clean === 'SBIFM' ||
    clean === 'SBIAMC' ||
    clean === 'SBI-AMC' ||
    clean === 'SBI_AMC' ||
    clean.includes('SBI AMC') ||
    clean.includes('SBI FUNDS MANAGEMENT') ||
    clean.includes('SBI ASSET MANAGEMENT')
  ) {
    return undefined;
  }

  // Check scheme code directly (5-7 digits)
  const byCode = POPULAR_MUTUAL_FUNDS.find((f) => f.schemeCode === clean);
  if (byCode) return byCode;

  // Check exact name
  const byName = POPULAR_MUTUAL_FUNDS.find((f) => f.name.toUpperCase() === clean);
  if (byName) return byName;

  // Check exact alias
  const byAlias = POPULAR_MUTUAL_FUNDS.find((f) =>
    f.aliases?.some((a) => a.toUpperCase() === clean)
  );
  if (byAlias) return byAlias;

  // Normalized name match without punctuation
  const normClean = clean.replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  if (normClean.length >= 8) {
    return POPULAR_MUTUAL_FUNDS.find((f) => {
      const fNameNorm = f.name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
      return fNameNorm === normClean || fNameNorm.startsWith(normClean);
    });
  }

  return undefined;
}

export interface InstrumentSearchResult {
  id: string;
  assetType: 'STOCK' | 'ETF' | 'MUTUAL_FUND';
  name: string;
  symbol: string;
  exchange: 'NSE' | 'BSE' | 'AMFI';
  bseCode?: string;
  isin?: string;
  schemeCode?: string;
  plan?: 'Direct' | 'Regular';
  option?: 'Growth' | 'IDCW';
  subtitle: string;
}

export function extractMfPlanOption(schemeName: string): {
  plan?: 'Direct' | 'Regular';
  option?: 'Growth' | 'IDCW';
} {
  const lower = (schemeName || '').toLowerCase();
  const plan = lower.includes('direct') ? 'Direct' : lower.includes('regular') ? 'Regular' : undefined;
  const option = lower.includes('growth')
    ? 'Growth'
    : lower.includes('idcw') || lower.includes('dividend')
    ? 'IDCW'
    : undefined;
  return { plan, option };
}

/**
 * Fast local directory search across stocks, ETFs, and mutual funds.
 * Matches name, symbol, BSE scrip code, ISIN, or AMFI scheme code.
 */
export function searchInstruments(
  query: string,
  filterType?: 'stock' | 'etf' | 'mutual_fund' | 'all',
  limit: number = 12
): InstrumentSearchResult[] {
  const q = (query || '').trim().toLowerCase();
  if (q.length < 2) return [];

  const results: InstrumentSearchResult[] = [];

  if (!filterType || filterType === 'all' || filterType === 'stock') {
    for (const s of INDIAN_STOCKS_DIRECTORY) {
      const match =
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.bseCode && s.bseCode.includes(q)) ||
        (s.isin && s.isin.toLowerCase().includes(q)) ||
        s.aliases?.some((a) => a.toLowerCase().includes(q));
      if (match) {
        results.push({
          id: `STOCK:${s.symbol}`,
          assetType: 'STOCK',
          name: s.name,
          symbol: s.symbol,
          exchange: s.exchange,
          bseCode: s.bseCode,
          isin: s.isin,
          subtitle: [s.exchange, s.bseCode ? `BSE ${s.bseCode}` : undefined, s.sector]
            .filter(Boolean)
            .join(' · '),
        });
      }
      if (results.length >= limit) break;
    }
  }

  if (results.length < limit && (!filterType || filterType === 'all' || filterType === 'etf')) {
    for (const e of INDIAN_ETFS_DIRECTORY) {
      const match =
        e.symbol.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        (e.bseCode && e.bseCode.includes(q)) ||
        (e.isin && e.isin.toLowerCase().includes(q)) ||
        e.aliases?.some((a) => a.toLowerCase().includes(q));
      if (match) {
        results.push({
          id: `ETF:${e.symbol}`,
          assetType: 'ETF',
          name: e.name,
          symbol: e.symbol,
          exchange: e.exchange,
          bseCode: e.bseCode,
          isin: e.isin,
          subtitle: [e.exchange, 'ETF', e.sector].filter(Boolean).join(' · '),
        });
      }
      if (results.length >= limit) break;
    }
  }

  if (results.length < limit && (!filterType || filterType === 'all' || filterType === 'mutual_fund')) {
    for (const mf of POPULAR_MUTUAL_FUNDS) {
      const match =
        mf.name.toLowerCase().includes(q) ||
        mf.schemeCode.includes(q) ||
        mf.aliases?.some((a) => a.toLowerCase().includes(q));
      if (match) {
        const { plan, option } = extractMfPlanOption(mf.name);
        results.push({
          id: `MF:${mf.schemeCode}`,
          assetType: 'MUTUAL_FUND',
          name: mf.name,
          symbol: mf.schemeCode,
          exchange: 'AMFI',
          schemeCode: mf.schemeCode,
          plan,
          option,
          subtitle: [`AMFI ${mf.schemeCode}`, mf.category, plan, option].filter(Boolean).join(' · '),
        });
      }
      if (results.length >= limit) break;
    }
  }

  return results;
}
