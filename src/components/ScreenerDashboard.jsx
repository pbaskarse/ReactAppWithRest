import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const METRIC_OPTIONS = [
  { value: 'MarketCap', label: 'Market Cap (₹ Cr)' },
  { value: 'StockPE', label: 'P/E Ratio' },
  { value: 'ROE', label: 'ROE (%)' },
  { value: 'ROCE', label: 'ROCE (%)' },
  { value: 'DebtToEquity', label: 'Debt to Equity' },
  { value: 'DividendYield', label: 'Dividend Yield (%)' },
  { value: 'CurrentPrice', label: 'Current Price (₹)' },
];

const SECTORS = [
  'ALL', 'General', 'Technology', 'IT', 'Financial Services', 'Banking',
  'Energy', 'Consumer Defensive', 'FMCG', 'Healthcare', 'Pharma',
  'Consumer Cyclical', 'Automobile', 'Basic Materials', 'Industrials',
];

const PRESET_SCREENS = [
  { name: 'All NSE Stocks', filters: [] },
  {
    name: 'High ROE & Low Debt',
    filters: [
      { field: 'ROE', operator: '>', value: 20 },
      { field: 'DebtToEquity', operator: '<', value: 0.2 },
    ],
  },
  {
    name: 'Value Dividend Picks',
    filters: [
      { field: 'StockPE', operator: '<', value: 25 },
      { field: 'DividendYield', operator: '>', value: 1 },
    ],
  },
];

const PAGE_SIZE = 25;

function formatNumber(value, maximumFractionDigits = 2) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toLocaleString('en-IN', { maximumFractionDigits })
    : '—';
}

async function readError(response, fallback) {
  try {
    const data = await response.json();
    return data?.message || data?.title || fallback;
  } catch {
    return fallback;
  }
}

export default function ScreenerDashboard() {
  const { authFetch } = useAuth();

  const [activeTab, setActiveTab] = useState('screener');
  const [filters, setFilters] = useState([]);
  const [sector, setSector] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('MarketCap');
  const [descending, setDescending] = useState(true);

  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [stocks, setStocks] = useState([]);
  const [watchlistSymbols, setWatchlistSymbols] = useState(new Set());

  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [error, setError] = useState('');

  const requestIdRef = useRef(0);
  const syncTimeoutRef = useRef(null);

  const runScreen = useCallback(async (
    overrideFilters = filters,
    overrideSector = sector,
    overrideSearch = search,
    overrideSort = sortBy,
    overrideDesc = descending,
    overridePage = 1
  ) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');

    try {
      const response = await authFetch('/api/screener/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filters: overrideFilters,
          sector: overrideSector,
          search: overrideSearch,
          sortBy: overrideSort,
          descending: overrideDesc,
          page: overridePage,
          pageSize: PAGE_SIZE,
        }),
      });

      if (!response.ok) {
        throw new Error(await readError(response, 'Failed to fetch stocks.'));
      }

      const data = await response.json();
      if (requestId !== requestIdRef.current) return;

      // Supports either { items, totalCount, page } or a plain array.
      if (Array.isArray(data)) {
        setStocks(data);
        setTotalCount(data.length);
        setPage(overridePage);
      } else {
        setStocks(Array.isArray(data?.items) ? data.items : []);
        setTotalCount(Number(data?.totalCount) || 0);
        setPage(Number(data?.page) || overridePage);
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(err.message || 'Unable to run the stock screen.');
        setStocks([]);
        setTotalCount(0);
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [authFetch, filters, sector, search, sortBy, descending]);

  const loadWatchlist = useCallback(async (showInTable = false) => {
    const response = await authFetch('/api/screener/watchlist');
    if (!response.ok) {
      throw new Error(await readError(response, 'Unable to load watchlist.'));
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error('The watchlist API returned an unexpected response.');
    }

    setWatchlistSymbols(new Set(data.map((stock) => stock.symbol)));

    if (showInTable) {
      setStocks(data);
      setTotalCount(data.length);
    }

    return data;
  }, [authFetch]);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setLoading(true);
      setError('');

      try {
        const [watchlistResponse, stocksResponse] = await Promise.all([
          authFetch('/api/screener/watchlist'),
          authFetch('/api/screener/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filters: [],
              sector: 'ALL',
              search: '',
              sortBy: 'MarketCap',
              descending: true,
              page: 1,
              pageSize: PAGE_SIZE,
            }),
          }),
        ]);

        if (!watchlistResponse.ok) {
          throw new Error(await readError(watchlistResponse, 'Unable to load watchlist.'));
        }
        if (!stocksResponse.ok) {
          throw new Error(await readError(stocksResponse, 'Unable to load stocks.'));
        }

        const [watchlistData, stocksData] = await Promise.all([
          watchlistResponse.json(),
          stocksResponse.json(),
        ]);

        if (cancelled) return;
        if (!Array.isArray(watchlistData)) {
          throw new Error('The watchlist API returned an unexpected response.');
        }

        setWatchlistSymbols(new Set(watchlistData.map((stock) => stock.symbol)));

        if (Array.isArray(stocksData)) {
          setStocks(stocksData);
          setTotalCount(stocksData.length);
        } else {
          setStocks(Array.isArray(stocksData?.items) ? stocksData.items : []);
          setTotalCount(Number(stocksData?.totalCount) || 0);
          setPage(Number(stocksData?.page) || 1);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to load screener data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
      requestIdRef.current += 1;
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [authFetch]);

const triggerNseSync = async () => {
    setSyncing(true);
    setSyncMessage('Syncing NSE stocks and prices (this can take ~30–45s)...');
    setError('');

    try {
      const response = await authFetch('/api/screener/sync', { method: 'POST' });
      if (!response.ok) {
        throw new Error(await readError(response, 'Sync request failed.'));
      }

      const pollDelaysMs = [8000, 12000, 15000];
      const runPollStep = async (stepIndex) => {
        await runScreen(filters, sector, search, sortBy, descending, 1);

        if (stepIndex + 1 < pollDelaysMs.length) {
          setSyncMessage(
            `Sync running in background... checked batch ${stepIndex + 1}/${pollDelaysMs.length}.`
          );
          syncTimeoutRef.current = setTimeout(
            () => runPollStep(stepIndex + 1),
            pollDelaysMs[stepIndex + 1]
          );
        } else {
          setSyncMessage('');
          setSyncing(false);
        }
      };

      syncTimeoutRef.current = setTimeout(() => runPollStep(0), pollDelaysMs[0]);
    } catch (err) {
      setSyncMessage('');
      setSyncing(false);
      setError(err.message || 'Unable to reach the stock sync endpoint.');
    }
  };
    
  const handleTabChange = async (tab) => {
    setActiveTab(tab);
    setError('');

    if (tab === 'watchlist') {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      try {
        await loadWatchlist(true);
      } catch (err) {
        setError(err.message || 'Failed to load watchlist.');
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    } else {
      await runScreen(filters, sector, search, sortBy, descending, 1);
    }
  };

  const toggleWatchlist = async (symbol) => {
    const isSaved = watchlistSymbols.has(symbol);
    setError('');

    try {
      const response = await authFetch(
        `/api/screener/watchlist/${encodeURIComponent(symbol)}`,
        { method: isSaved ? 'DELETE' : 'POST' }
      );

      if (!response.ok) {
        throw new Error(await readError(response, 'Failed to update watchlist.'));
      }

      setWatchlistSymbols((previous) => {
        const updated = new Set(previous);
        if (isSaved) updated.delete(symbol);
        else updated.add(symbol);
        return updated;
      });

      if (isSaved && activeTab === 'watchlist') {
        setStocks((previous) => previous.filter((stock) => stock.symbol !== symbol));
        setTotalCount((previous) => Math.max(0, previous - 1));
      }
    } catch (err) {
      setError(err.message || 'Watchlist update failed.');
    }
  };

  const addFilterRow = () => {
    setFilters((previous) => [
      ...previous,
      { field: 'StockPE', operator: '<', value: 30 },
    ]);
  };

  const updateFilterRow = (index, key, value) => {
    setFilters((previous) => previous.map((rule, currentIndex) => {
      if (currentIndex !== index) return rule;
      return {
        ...rule,
        [key]: key === 'value' ? (value === '' ? '' : Number(value)) : value,
      };
    }));
  };

  const removeFilterRow = (index) => {
    setFilters((previous) => previous.filter((_, i) => i !== index));
  };

  const applyPreset = (preset) => {
    const nextFilters = preset.filters.map((filter) => ({ ...filter }));
    setFilters(nextFilters);
    setPage(1);
    runScreen(nextFilters, sector, search, sortBy, descending, 1);
  };

  const handleSectorChange = (nextSector) => {
    setSector(nextSector);
    setPage(1);
    runScreen(filters, nextSector, search, sortBy, descending, 1);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setPage(1);
    runScreen(filters, sector, search, sortBy, descending, 1);
  };

  const handleClearSearch = () => {
    setSearch('');
    setPage(1);
    runScreen(filters, sector, '', sortBy, descending, 1);
  };

  const handleSort = (column) => {
    const nextDescending = sortBy === column ? !descending : true;
    setSortBy(column);
    setDescending(nextDescending);

    if (activeTab === 'screener') {
      runScreen(filters, sector, search, column, nextDescending, 1);
      return;
    }

    const keyMap = {
      Symbol: 'symbol',
      CurrentPrice: 'currentPrice',
      MarketCap: 'marketCap',
      StockPE: 'stockPE',
      ROE: 'roe',
      ROCE: 'roce',
      DebtToEquity: 'debtToEquity',
      DividendYield: 'dividendYield',
    };
    const key = keyMap[column] || column;

    setStocks((previous) => [...previous].sort((a, b) => {
      const left = a[key];
      const right = b[key];

      if (column === 'Symbol') {
        const result = String(left ?? '').localeCompare(String(right ?? ''));
        return nextDescending ? -result : result;
      }

      const difference = (Number(right) || 0) - (Number(left) || 0);
      return nextDescending ? difference : -difference;
    }));
  };

  const renderSortIndicator = (column) => {
    if (sortBy !== column) return '';
    return descending ? ' ▼' : ' ▲';
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const changePage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || loading) return;
    setPage(nextPage);
    runScreen(filters, sector, search, sortBy, descending, nextPage);
  };

  return (
    <div className="screener-wrapper">
      <div
        className="tabs-bar"
        style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={activeTab === 'screener' ? 'tab active' : 'tab'}
            onClick={() => handleTabChange('screener')}
          >
            All NSE Stocks ({totalCount.toLocaleString('en-IN')})
          </button>
          <button
            type="button"
            className={activeTab === 'watchlist' ? 'tab active' : 'tab'}
            onClick={() => handleTabChange('watchlist')}
          >
            My Watchlist ({watchlistSymbols.size})
          </button>
        </div>

        <button
          type="button"
          onClick={triggerNseSync}
          className="secondary-btn"
          disabled={syncing}
        >
          {syncing ? 'Syncing...' : '↻ Sync NSE Stocks'}
        </button>
      </div>

      {syncMessage && (
        <div
          role="status"
          style={{
            background: '#dbeafe',
            color: '#1e40af',
            padding: '0.6rem',
            borderRadius: '4px',
            marginBottom: '1rem',
          }}
        >
          {syncMessage}
        </div>
      )}

      {activeTab === 'screener' && (
        <div className="query-panel">
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: 'flex',
              gap: '0.5rem',
              marginBottom: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <input
              type="text"
              placeholder="Search by symbol or company name (e.g., RELIANCE, Tata, HDFC)..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              style={{
                flex: 1,
                minWidth: '220px',
                padding: '0.55rem',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
              }}
            />
            <button type="submit" className="primary-btn" disabled={loading}>
              Search
            </button>
            {search && (
              <button
                type="button"
                className="secondary-btn"
                onClick={handleClearSearch}
                disabled={loading}
              >
                Clear
              </button>
            )}
          </form>

          <div className="presets-row">
            <span>Quick Screens:</span>
            {PRESET_SCREENS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                className="preset-btn"
                onClick={() => applyPreset(preset)}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="filter-rows">
            <div className="filter-row">
              <label htmlFor="sector-select">Sector:</label>
              <select
                id="sector-select"
                value={sector}
                onChange={(event) => handleSectorChange(event.target.value)}
              >
                {SECTORS.map((item) => (
                  <option key={item} value={item}>
                    {item === 'ALL' ? 'All Sectors' : item}
                  </option>
                ))}
              </select>
            </div>

            {filters.map((rule, index) => (
              <div className="filter-row" key={index}>
                <select
                  aria-label={`Filter ${index + 1} metric`}
                  value={rule.field}
                  onChange={(event) =>
                    updateFilterRow(index, 'field', event.target.value)
                  }
                >
                  {METRIC_OPTIONS.map((metric) => (
                    <option key={metric.value} value={metric.value}>
                      {metric.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={`Filter ${index + 1} operator`}
                  value={rule.operator}
                  onChange={(event) =>
                    updateFilterRow(index, 'operator', event.target.value)
                  }
                >
                  <option value=">">&gt;</option>
                  <option value="<">&lt;</option>
                  <option value=">=">&gt;=</option>
                  <option value="<=">&lt;=</option>
                  <option value="=">=</option>
                </select>

                <input
                  type="number"
                  step="any"
                  aria-label={`Filter ${index + 1} value`}
                  value={rule.value}
                  onChange={(event) =>
                    updateFilterRow(index, 'value', event.target.value)
                  }
                />

                <button
                  type="button"
                  className="remove-btn"
                  title="Remove condition"
                  aria-label="Remove condition"
                  onClick={() => removeFilterRow(index)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="query-actions">
            <button type="button" onClick={addFilterRow} className="secondary-btn">
              + Add Condition
            </button>
            <button
              type="button"
              onClick={() => runScreen(filters, sector, search, sortBy, descending, 1)}
              disabled={loading}
              className="primary-btn"
            >
              {loading ? 'Running Query...' : 'Run Query'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <div className="table-responsive">
        <table className="results-table">
          <thead>
            <tr>
              <th className="sortable" onClick={() => handleSort('Symbol')}>
                Symbol{renderSortIndicator('Symbol')}
              </th>
              <th>Company</th>
              <th>Sector</th>
              <th className="sortable" onClick={() => handleSort('CurrentPrice')}>
                CMP (₹){renderSortIndicator('CurrentPrice')}
              </th>
              <th className="sortable" onClick={() => handleSort('MarketCap')}>
                Mar Cap (Cr){renderSortIndicator('MarketCap')}
              </th>
              <th className="sortable" onClick={() => handleSort('StockPE')}>
                P/E{renderSortIndicator('StockPE')}
              </th>
              <th className="sortable" onClick={() => handleSort('ROE')}>
                ROE (%){renderSortIndicator('ROE')}
              </th>
              <th className="sortable" onClick={() => handleSort('ROCE')}>
                ROCE (%){renderSortIndicator('ROCE')}
              </th>
              <th className="sortable" onClick={() => handleSort('DebtToEquity')}>
                Debt/Eq{renderSortIndicator('DebtToEquity')}
              </th>
              <th className="sortable" onClick={() => handleSort('DividendYield')}>
                Div Yld (%){renderSortIndicator('DividendYield')}
              </th>
              <th>Watch</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  Loading stocks...
                </td>
              </tr>
            ) : stocks.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  No stocks match your criteria.
                </td>
              </tr>
            ) : (
              stocks.map((stock) => (
                <tr key={stock.symbol}>
                  <td><strong>{stock.symbol}</strong></td>
                  <td>{stock.companyName || '—'}</td>
                  <td>{stock.sector || '—'}</td>
                  <td>₹{formatNumber(stock.currentPrice)}</td>
                  <td>{Number(stock.marketCap) > 0 ? formatNumber(stock.marketCap) : '—'}</td>
                  <td>{Number(stock.stockPE) > 0 ? formatNumber(stock.stockPE) : '—'}</td>
                  <td>{Number(stock.roe) !== 0 ? `${formatNumber(stock.roe)}%` : '—'}</td>
                  <td>{Number(stock.roce) !== 0 ? `${formatNumber(stock.roce)}%` : '—'}</td>
                  <td>{formatNumber(stock.debtToEquity)}</td>
                  <td>
                    {Number(stock.dividendYield) > 0
                      ? `${formatNumber(stock.dividendYield)}%`
                      : '—'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="watch-btn"
                      onClick={() => toggleWatchlist(stock.symbol)}
                      aria-label={
                        watchlistSymbols.has(stock.symbol)
                          ? 'Remove from watchlist'
                          : 'Add to watchlist'
                      }
                    >
                      {watchlistSymbols.has(stock.symbol) ? '★' : '☆'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {activeTab === 'screener' && totalCount > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
            marginTop: '1rem',
            padding: '0.75rem 1rem',
            background: 'white',
            borderRadius: '8px',
          }}
        >
          <span>
            Showing page {page} of {totalPages} (
            {totalCount.toLocaleString('en-IN')} stocks)
          </span>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="secondary-btn"
              disabled={page <= 1 || loading}
              onClick={() => changePage(page - 1)}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={page >= totalPages || loading}
              onClick={() => changePage(page + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
