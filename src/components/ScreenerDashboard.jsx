
import { useState, useEffect } from 'react';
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

const PRESET_SCREENS = [
  {
    name: 'All Stocks',
    filters: [],
  },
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

const formatNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString('en-IN')
    : '—';
};

export default function ScreenerDashboard() {
  const { authFetch } = useAuth();

  const [activeTab, setActiveTab] = useState('screener');
  const [filters, setFilters] = useState(
    PRESET_SCREENS[1].filters
  );
  const [sector, setSector] = useState('ALL');
  const [sortBy, setSortBy] = useState('MarketCap');
  const [descending, setDescending] = useState(true);

  const [stocks, setStocks] = useState([]);
  const [watchlistSymbols, setWatchlistSymbols] = useState(
    new Set()
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Initial data loading
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      // Load watchlist
      try {
        const response = await authFetch(
          '/api/screener/watchlist'
        );

        if (!response.ok) {
          throw new Error('Failed to load watchlist.');
        }

        const data = await response.json();

        if (!cancelled && Array.isArray(data)) {
          setWatchlistSymbols(
            new Set(data.map((item) => item.symbol))
          );
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Watchlist fetch failed:', err);
        }
      }

      // Load initial screener results
      try {
        if (!cancelled) {
          setLoading(true);
        }

        const response = await authFetch('/api/screener/query', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            filters: PRESET_SCREENS[1].filters,
            sector: 'ALL',
            sortBy: 'MarketCap',
            descending: true,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch stocks.');
        }

        const data = await response.json();

        if (!cancelled) {
          setStocks(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load stocks.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [authFetch]);

  // Execute stock screening
  const runScreen = async (
    overrideFilters = filters,
    overrideSector = sector,
    overrideSort = sortBy,
    overrideDesc = descending
  ) => {
    setLoading(true);
    setError('');

    try {
      const response = await authFetch('/api/screener/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filters: overrideFilters,
          sector: overrideSector,
          sortBy: overrideSort,
          descending: overrideDesc,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch stocks.');
      }

      const data = await response.json();

      setStocks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setStocks([]);
    } finally {
      setLoading(false);
    }
  };

  // Load watchlist
  const loadWatchlist = async () => {
    const response = await authFetch(
      '/api/screener/watchlist'
    );

    if (!response.ok) {
      throw new Error('Failed to load watchlist.');
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('Invalid watchlist response.');
    }

    setStocks(data);

    setWatchlistSymbols(
      new Set(data.map((item) => item.symbol))
    );
  };

  // Switch tabs
  const handleTabChange = async (tab) => {
    setActiveTab(tab);
    setError('');

    if (tab === 'watchlist') {
      setLoading(true);

      try {
        await loadWatchlist();
      } catch (err) {
        setError(err.message || 'Failed to load watchlist.');
      } finally {
        setLoading(false);
      }
    } else {
      runScreen();
    }
  };

  // Add or remove stock from watchlist
  const toggleWatchlist = async (symbol) => {
    try {
      const isSaved = watchlistSymbols.has(symbol);

      const method = isSaved ? 'DELETE' : 'POST';

      const response = await authFetch(
        `/api/screener/watchlist/${encodeURIComponent(symbol)}`,
        { method }
      );

      if (!response.ok) {
        throw new Error('Failed to update watchlist.');
      }

      setWatchlistSymbols((prev) => {
        const updated = new Set(prev);

        if (isSaved) {
          updated.delete(symbol);
        } else {
          updated.add(symbol);
        }

        return updated;
      });

      if (isSaved && activeTab === 'watchlist') {
        setStocks((prev) =>
          prev.filter((stock) => stock.symbol !== symbol)
        );
      }
    } catch (err) {
      setError(err.message || 'Watchlist update failed.');
    }
  };

  // Add filter condition
  const addFilterRow = () => {
    setFilters((prev) => [
      ...prev,
      {
        field: 'StockPE',
        operator: '<',
        value: 30,
      },
    ]);
  };

  // Update filter condition
  const updateFilterRow = (index, key, value) => {
    setFilters((prev) =>
      prev.map((rule, i) =>
        i === index
          ? {
              ...rule,
              [key]:
                key === 'value'
                  ? value === ''
                    ? ''
                    : Number(value)
                  : value,
            }
          : rule
      )
    );
  };

  // Remove filter condition
  const removeFilterRow = (index) => {
    setFilters((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  // Apply predefined filters
  const applyPreset = (preset) => {
    const newFilters = preset.filters.map((filter) => ({
      ...filter,
    }));

    setFilters(newFilters);

    runScreen(
      newFilters,
      sector,
      sortBy,
      descending
    );
  };

  // Sort table
  const handleSort = (column) => {
    const nextDesc =
      sortBy === column ? !descending : true;

    setSortBy(column);
    setDescending(nextDesc);

    runScreen(
      filters,
      sector,
      column,
      nextDesc
    );
  };

  return (
    <div className="screener-wrapper">

      {/* Tabs */}
      <div className="tabs-bar">
        <button
          type="button"
          className={
            activeTab === 'screener'
              ? 'tab active'
              : 'tab'
          }
          onClick={() => handleTabChange('screener')}
        >
          Stock Screener
        </button>

        <button
          type="button"
          className={
            activeTab === 'watchlist'
              ? 'tab active'
              : 'tab'
          }
          onClick={() => handleTabChange('watchlist')}
        >
          My Watchlist ({watchlistSymbols.size})
        </button>
      </div>

      {/* Screener Panel */}
      {activeTab === 'screener' && (
        <div className="query-panel">

          {/* Presets */}
          <div className="presets-row">
            <span>Presets: </span>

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

          {/* Filter Conditions */}
          <div className="filter-rows">

            {/* Sector Filter */}
            <div className="filter-row">
              <label>Sector:</label>

              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
              >
                <option value="ALL">All Sectors</option>
                <option value="IT">IT</option>
                <option value="Banking">Banking</option>
                <option value="Energy">Energy</option>
                <option value="FMCG">FMCG</option>
                <option value="Pharma">Pharma</option>
                <option value="Automobile">Automobile</option>
                <option value="Mining">Mining</option>
              </select>
            </div>

            {/* Dynamic Filters */}
            {filters.map((rule, idx) => (
              <div className="filter-row" key={idx}>

                <select
                  value={rule.field}
                  onChange={(e) =>
                    updateFilterRow(
                      idx,
                      'field',
                      e.target.value
                    )
                  }
                >
                  {METRIC_OPTIONS.map((metric) => (
                    <option
                      key={metric.value}
                      value={metric.value}
                    >
                      {metric.label}
                    </option>
                  ))}
                </select>

                <select
                  value={rule.operator}
                  onChange={(e) =>
                    updateFilterRow(
                      idx,
                      'operator',
                      e.target.value
                    )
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
                  value={rule.value}
                  onChange={(e) =>
                    updateFilterRow(
                      idx,
                      'value',
                      e.target.value
                    )
                  }
                />

                <button
                  type="button"
                  className="remove-btn"
                  onClick={() => removeFilterRow(idx)}
                  aria-label="Remove filter"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* Query Actions */}
          <div className="query-actions">
            <button
              type="button"
              onClick={addFilterRow}
              className="secondary-btn"
            >
              + Add Condition
            </button>

            <button
              type="button"
              onClick={() => runScreen()}
              disabled={loading}
              className="primary-btn"
            >
              {loading ? 'Running...' : 'Run Query'}
            </button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {/* Results Table */}
      <div className="table-responsive">
        <table className="results-table">

          <thead>
            <tr>
              <th>Symbol</th>
              <th>Company</th>
              <th>Sector</th>

              <th
                onClick={() => handleSort('CurrentPrice')}
                className="sortable"
              >
                CMP (₹)
              </th>

              <th
                onClick={() => handleSort('MarketCap')}
                className="sortable"
              >
                Mar Cap (Cr)
              </th>

              <th
                onClick={() => handleSort('StockPE')}
                className="sortable"
              >
                P/E
              </th>

              <th
                onClick={() => handleSort('ROE')}
                className="sortable"
              >
                ROE (%)
              </th>

              <th
                onClick={() => handleSort('ROCE')}
                className="sortable"
              >
                ROCE (%)
              </th>

              <th
                onClick={() => handleSort('DebtToEquity')}
                className="sortable"
              >
                Debt/Eq
              </th>

              <th
                onClick={() => handleSort('DividendYield')}
                className="sortable"
              >
                Div Yld (%)
              </th>

              <th>Watch</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={11}
                  style={{
                    textAlign: 'center',
                    padding: '1.5rem',
                  }}
                >
                  Loading stocks...
                </td>
              </tr>
            ) : stocks.length === 0 ? (
              <tr>
                <td
                  colSpan={11}
                  style={{
                    textAlign: 'center',
                    padding: '1.5rem',
                  }}
                >
                  No stocks match your criteria.
                </td>
              </tr>
            ) : (
              stocks.map((stock) => (
                <tr key={stock.symbol}>

                  <td>
                    <strong>{stock.symbol}</strong>
                  </td>

                  <td>{stock.companyName || '—'}</td>

                  <td>{stock.sector || '—'}</td>

                  <td>
                    ₹{formatNumber(stock.currentPrice)}
                  </td>

                  <td>
                    {formatNumber(stock.marketCap)}
                  </td>

                  <td>{formatNumber(stock.stockPE)}</td>

                  <td>
                    {formatNumber(stock.roe)}%
                  </td>

                  <td>
                    {formatNumber(stock.roce)}%
                  </td>

                  <td>
                    {formatNumber(stock.debtToEquity)}
                  </td>

                  <td>
                    {formatNumber(stock.dividendYield)}%
                  </td>

                  <td>
                    <button
                      type="button"
                      className="watch-btn"
                      onClick={() =>
                        toggleWatchlist(stock.symbol)
                      }
                      aria-label={
                        watchlistSymbols.has(stock.symbol)
                          ? 'Remove from watchlist'
                          : 'Add to watchlist'
                      }
                    >
                      {watchlistSymbols.has(stock.symbol)
                        ? '★'
                        : '☆'}
                    </button>
                  </td>

                </tr>
              ))
            )}
          </tbody>

        </table>
      </div>

    </div>
  );
}
