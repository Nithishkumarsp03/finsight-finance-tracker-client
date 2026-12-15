'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Plus,
  RefreshCw,
  ArrowUpDown,
  TrendingUp,
  X,
  Eye,
  Layers,
  PieChart as PieChartIcon,
  BarChart3,
  Hash,
  IndianRupee,
  Building2,
  Check,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import api, { getApiError } from '@/services/api';
import { formatDate, formatINR, toPaiseInput, toRupeesNumber } from '@/utils/format';

export default function InvestmentsPage() {
  const [portfolio, setPortfolio] = useState(null);
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddHolding, setShowAddHolding] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [ltpModalHolding, setLtpModalHolding] = useState(null);
  const [newLtpInput, setNewLtpInput] = useState('');
  const [detailData, setDetailData] = useState(null);

  const [holdingForm, setHoldingForm] = useState({
    assetType: 'stock',
    symbol: '',
    name: '',
    exchange: 'NSE',
    quantity: '',
    buyPrice: '',
    ltp: '',
    fees: '0',
  });

  const [tradeForm, setTradeForm] = useState({
    holdingId: '',
    tradeType: 'buy',
    quantity: '',
    price: '',
    fees: '0',
    totalAmount: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [portRes, tradeRes] = await Promise.all([
        api.get('/investments/portfolio'),
        api.get('/investments/trades'),
      ]);
      setPortfolio(portRes.data.data);
      setTrades(tradeRes.data.data.trades || []);
      const firstId = portRes.data.data?.holdings?.[0]?.id;
      if (firstId && !tradeForm.holdingId) {
        setTradeForm((prev) => ({ ...prev, holdingId: firstId }));
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load investment portfolio'));
    } finally {
      setLoading(false);
    }
  }, [tradeForm.holdingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddHolding = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/investments/holdings', {
        assetType: holdingForm.assetType,
        symbol: holdingForm.symbol,
        name: holdingForm.name,
        exchange: holdingForm.exchange,
        quantity: Number(holdingForm.quantity),
        buyPricePaise: toPaiseInput(holdingForm.buyPrice),
        ltpPaise: holdingForm.ltp ? toPaiseInput(holdingForm.ltp) : toPaiseInput(holdingForm.buyPrice),
        feesPaise: toPaiseInput(holdingForm.fees || '0'),
      });
      setShowAddHolding(false);
      setHoldingForm({
        assetType: 'stock',
        symbol: '',
        name: '',
        exchange: 'NSE',
        quantity: '',
        buyPrice: '',
        ltp: '',
        fees: '0',
      });
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to add holding'));
    }
  };

  const handleRecordTrade = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/investments/trades', {
        holdingId: tradeForm.holdingId,
        tradeType: tradeForm.tradeType,
        quantity: tradeForm.tradeType === 'dividend' ? 0 : Number(tradeForm.quantity),
        pricePaise: tradeForm.tradeType === 'dividend' ? 0 : toPaiseInput(tradeForm.price),
        feesPaise: toPaiseInput(tradeForm.fees || '0'),
        totalAmountPaise:
          tradeForm.tradeType === 'dividend' ? toPaiseInput(tradeForm.totalAmount) : undefined,
        notes: tradeForm.notes,
      });
      setShowTradeModal(false);
      setTradeForm((prev) => ({ ...prev, quantity: '', price: '', totalAmount: '', notes: '' }));
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to record trade'));
    }
  };

  const handleUpdateLtp = async (e) => {
    e.preventDefault();
    if (!ltpModalHolding) return;
    setError('');
    try {
      await api.post('/investments/prices', {
        holdingId: ltpModalHolding.id,
        ltpPaise: toPaiseInput(newLtpInput),
        source: 'manual',
      });
      setLtpModalHolding(null);
      setNewLtpInput('');
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to update LTP'));
    }
  };

  const openHoldingDetail = async (id) => {
    try {
      const res = await api.get(`/investments/holdings/${id}`);
      setDetailData(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'Could not load holding history'));
    }
  };

  // Live preview inside Add Holding modal
  const previewQty = Number(holdingForm.quantity || 0);
  const previewBuy = Number(holdingForm.buyPrice || 0);
  const previewLtp = Number(holdingForm.ltp || holdingForm.buyPrice || 0);
  const previewInvested = previewQty * previewBuy;
  const previewCurrent = previewQty * previewLtp;
  const previewPnl = previewCurrent - previewInvested;

  const chartData = (portfolio?.holdings || []).map((h) => ({
    symbol: h.symbol,
    Invested: toRupeesNumber(h.totalCostPaise),
    Current: toRupeesNumber(h.marketValuePaise),
    pnl: h.unrealizedPnlPaise,
    pnlPct: h.unrealizedPnlPercent,
  }));

  const GlassPortfolioTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const row = payload[0]?.payload;
    return (
      <div className="glass-modal px-4 py-3 text-xs space-y-1.5 min-w-[175px]">
        <p className="font-bold text-white border-b border-white/[0.1] pb-1">{label}</p>
        <div className="flex justify-between gap-4">
          <span className="text-zinc-400">Invested</span>
          <span className="text-zinc-200 font-medium">
            ₹{Number(row.Invested).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-zinc-400">Current (LTP)</span>
          <span className="text-white font-semibold">
            ₹{Number(row.Current).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="flex justify-between gap-4 pt-1 border-t border-white/[0.08]">
          <span className="text-zinc-400">P/L</span>
          <span className={`font-bold ${row.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {row.pnl >= 0 ? '+' : ''}
            {formatINR(row.pnl)} ({row.pnlPct}%)
          </span>
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title="Investments"
      metaTitle="Investments"
      metaDescription={
        portfolio
          ? `${portfolio.holdings.length} holdings · Current Value ${formatINR(
              portfolio.currentValuePaise
            )}`
          : undefined
      }
      onQuickLogged={loadData}
      action={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTradeModal(true)}
            disabled={!portfolio?.holdings?.length}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass disabled:opacity-40"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            Trade
          </button>
          <button
            onClick={() => setShowAddHolding(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Holding
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-40 glass-card animate-pulse" />
      ) : (
        portfolio && (
          <div className="space-y-6">
            {/* Compact Portfolio Strip */}
            <div className="glass-card p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
              <div>
                <p className="text-xs text-zinc-400">Invested</p>
                <p className="text-lg sm:text-xl font-semibold text-white mt-0.5">
                  {formatINR(portfolio.totalInvestedPaise)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Current Value</p>
                <p className="text-lg sm:text-xl font-semibold text-white mt-0.5">
                  {formatINR(portfolio.currentValuePaise)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Unrealized P/L</p>
                <p
                  className={`text-lg sm:text-xl font-semibold mt-0.5 ${
                    portfolio.unrealizedPnlPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {portfolio.unrealizedPnlPaise >= 0 ? '+' : ''}
                  {formatINR(portfolio.unrealizedPnlPaise)} ({portfolio.totalReturnPercent}%)
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Realized P/L</p>
                <p
                  className={`text-lg sm:text-xl font-semibold mt-0.5 ${
                    portfolio.realizedPnlPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {portfolio.realizedPnlPaise >= 0 ? '+' : ''}
                  {formatINR(portfolio.realizedPnlPaise)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Dividends</p>
                <p className="text-lg sm:text-xl font-semibold text-emerald-400 mt-0.5">
                  +{formatINR(portfolio.totalDividendsPaise)}
                </p>
              </div>
            </div>

            {/* Holdings Table */}
            <div className="glass-card overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-white" />
                  Holdings ({portfolio.holdings.length})
                </h2>
                <span className="text-xs text-zinc-400">
                  LTP values are user-updated or sample data
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/[0.03] border-b border-white/[0.08] text-xs text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">Stock / Asset</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Avg Cost</th>
                      <th className="px-4 py-3 text-right">LTP</th>
                      <th className="px-4 py-3 text-right">Current Value</th>
                      <th className="px-4 py-3 text-right">Unrealized P/L</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {portfolio.holdings.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                          No holdings added yet. Click &quot;Add Stock / MF / ETF&quot; to enter
                          your stock, quantity, buy price, and LTP.
                        </td>
                      </tr>
                    ) : (
                      portfolio.holdings.map((h) => (
                        <tr key={h.id} className="hover:bg-white/[0.03]">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{h.symbol}</p>
                            <p className="text-xs text-zinc-400">{h.name}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border ${
                                h.assetType === 'stock'
                                  ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
                                  : h.assetType === 'mutual_fund'
                                  ? 'bg-violet-500/15 text-violet-400 border-violet-500/30'
                                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              }`}
                            >
                              {h.assetType === 'stock' ? (
                                <BarChart3 className="w-3 h-3" />
                              ) : h.assetType === 'mutual_fund' ? (
                                <Layers className="w-3 h-3" />
                              ) : (
                                <PieChartIcon className="w-3 h-3" />
                              )}
                              {h.assetType.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-white">
                            {h.quantity}
                          </td>
                          <td className="px-4 py-3 text-right text-zinc-300">
                            {formatINR(h.avgCostPaise)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-white">
                            {formatINR(h.ltpPaise)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-white">
                            {formatINR(h.marketValuePaise)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold ${
                              h.unrealizedPnlPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {h.unrealizedPnlPaise >= 0 ? '+' : ''}
                            {formatINR(h.unrealizedPnlPaise)} ({h.unrealizedPnlPercent}%)
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  setLtpModalHolding(h);
                                  setNewLtpInput(String(toRupeesNumber(h.ltpPaise)));
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs btn-glass"
                              >
                                <RefreshCw className="w-3 h-3" />
                                LTP
                              </button>
                              <button
                                onClick={() => openHoldingDetail(h.id)}
                                title="View price & trade history"
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Chart + Recent Trades */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 glass-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Invested vs Current Value (LTP)
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Monochrome gradient comparison per holding
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1.5 text-zinc-400">
                      <span className="w-2 h-2 rounded-full bg-zinc-500" /> Invested
                    </span>
                    <span className="flex items-center gap-1.5 text-sky-400">
                      <span className="w-2 h-2 rounded-full bg-sky-400" /> Current (LTP)
                    </span>
                  </div>
                </div>
                {chartData.length === 0 ? (
                  <p className="text-sm text-zinc-500 py-16 text-center">No holdings to chart.</p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="invCostGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#71717a" stopOpacity={0.85} />
                            <stop offset="100%" stopColor="#27272a" stopOpacity={0.35} />
                          </linearGradient>
                          <linearGradient id="invCurGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0.45} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="2 6"
                        />
                        <XAxis
                          dataKey="symbol"
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          content={<GlassPortfolioTooltip />}
                          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        />
                        <Bar dataKey="Invested" fill="url(#invCostGrad)" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Current" fill="url(#invCurGrad)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="p-5 glass-card">
                <h3 className="text-sm font-semibold text-white mb-4">Recent Investment Trades</h3>
                {trades.length === 0 ? (
                  <p className="text-sm text-zinc-500 py-16 text-center">No trades recorded yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {trades.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">
                            <span
                              className={`capitalize text-[11px] font-semibold px-2 py-0.5 rounded-full mr-2 border ${
                                t.tradeType === 'buy'
                                  ? 'bg-white/[0.1] text-white border-white/20'
                                  : t.tradeType === 'sell'
                                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                  : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              }`}
                            >
                              {t.tradeType}
                            </span>
                            {t.symbol}
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {t.tradeType === 'dividend'
                              ? 'Dividend payout'
                              : `${t.quantity} units @ ${formatINR(t.pricePaise)}`}{' '}
                            · {formatDate(t.tradedAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-white">
                            {formatINR(t.totalAmountPaise)}
                          </p>
                          {t.tradeType === 'sell' && (
                            <p
                              className={`text-xs ${
                                t.realizedPnlPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              Realized: {t.realizedPnlPaise >= 0 ? '+' : ''}
                              {formatINR(t.realizedPnlPaise)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* Add Holding Modal (asks Stock, Quantity, Buy Price, LTP + Live P/L preview) */}
      {showAddHolding && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-modal p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Add Investment Holding</h2>
                  <p className="text-xs text-zinc-400">
                    Which stock/fund, quantity, buy price &amp; current LTP
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAddHolding(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddHolding} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <Layers className="w-3.5 h-3.5 text-violet-400" />
                    Asset Type
                  </label>
                  <select
                    value={holdingForm.assetType}
                    onChange={(e) => setHoldingForm({ ...holdingForm, assetType: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="stock">Stock</option>
                    <option value="mutual_fund">Mutual Fund</option>
                    <option value="etf">ETF</option>
                  </select>
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <Hash className="w-3.5 h-3.5 text-sky-400" />
                    Stock / Symbol
                  </label>
                  <input
                    required
                    value={holdingForm.symbol}
                    onChange={(e) => setHoldingForm({ ...holdingForm, symbol: e.target.value })}
                    placeholder="e.g. TCS, INFY"
                    className="w-full glass-input"
                  />
                </div>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                  <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                  Company / Fund Name
                </label>
                <input
                  required
                  value={holdingForm.name}
                  onChange={(e) => setHoldingForm({ ...holdingForm, name: e.target.value })}
                  placeholder="Tata Consultancy Services"
                  className="w-full glass-input"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                    <Hash className="w-3 h-3 text-zinc-400" />
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={holdingForm.quantity}
                    onChange={(e) => setHoldingForm({ ...holdingForm, quantity: e.target.value })}
                    placeholder="10"
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                    <IndianRupee className="w-3 h-3 text-amber-400" />
                    Buy Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={holdingForm.buyPrice}
                    onChange={(e) => setHoldingForm({ ...holdingForm, buyPrice: e.target.value })}
                    placeholder="3800"
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                    <TrendingUp className="w-3 h-3 text-emerald-400" />
                    Current LTP (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={holdingForm.ltp}
                    onChange={(e) => setHoldingForm({ ...holdingForm, ltp: e.target.value })}
                    placeholder="4150"
                    className="w-full glass-input"
                  />
                </div>
              </div>

              {previewQty > 0 && previewBuy > 0 && (
                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    Invested: ₹{previewInvested.toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`font-semibold ${
                      previewPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    Live P/L: {previewPnl >= 0 ? '+' : ''}₹{previewPnl.toLocaleString('en-IN')}
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddHolding(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                >
                  <Check className="w-3.5 h-3.5" />
                  Add Holding
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Trade Modal */}
      {showTradeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-modal p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <ArrowUpDown className="w-4 h-4 text-emerald-400" />
                </div>
                <h2 className="text-base font-bold text-white">Record Buy / Sell / Dividend</h2>
              </div>
              <button
                onClick={() => setShowTradeModal(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordTrade} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                    Holding
                  </label>
                  <select
                    required
                    value={tradeForm.holdingId}
                    onChange={(e) => setTradeForm({ ...tradeForm, holdingId: e.target.value })}
                    className="w-full glass-input"
                  >
                    {(portfolio?.holdings || []).map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.symbol} (Qty: {h.quantity})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <ArrowUpDown className="w-3.5 h-3.5 text-violet-400" />
                    Trade Type
                  </label>
                  <select
                    value={tradeForm.tradeType}
                    onChange={(e) => setTradeForm({ ...tradeForm, tradeType: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="buy">Buy</option>
                    <option value="sell">Sell</option>
                    <option value="dividend">Dividend</option>
                  </select>
                </div>
              </div>

              {tradeForm.tradeType === 'dividend' ? (
                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />
                    Dividend Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={tradeForm.totalAmount}
                    onChange={(e) => setTradeForm({ ...tradeForm, totalAmount: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                      <Hash className="w-3 h-3 text-zinc-400" />
                      Quantity
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      value={tradeForm.quantity}
                      onChange={(e) => setTradeForm({ ...tradeForm, quantity: e.target.value })}
                      className="w-full glass-input"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                      <IndianRupee className="w-3 h-3 text-emerald-400" />
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={tradeForm.price}
                      onChange={(e) => setTradeForm({ ...tradeForm, price: e.target.value })}
                      className="w-full glass-input"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs text-zinc-400 mb-1">
                      <IndianRupee className="w-3 h-3 text-zinc-400" />
                      Fees (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={tradeForm.fees}
                      onChange={(e) => setTradeForm({ ...tradeForm, fees: e.target.value })}
                      className="w-full glass-input"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTradeModal(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                >
                  <Check className="w-3.5 h-3.5" />
                  Submit Trade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update LTP Modal */}
      {ltpModalHolding && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-modal p-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4 text-sky-400" />
                </div>
                <h2 className="text-base font-bold text-white">
                  Update LTP — {ltpModalHolding.symbol}
                </h2>
              </div>
              <button
                onClick={() => setLtpModalHolding(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 mb-4">
              Qty: {ltpModalHolding.quantity} · Avg Cost:{' '}
              {formatINR(ltpModalHolding.avgCostPaise)}
            </p>
            <form onSubmit={handleUpdateLtp} className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />
                  New Last Traded Price (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={newLtpInput}
                  onChange={(e) => setNewLtpInput(e.target.value)}
                  className="w-full glass-input font-semibold"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLtpModalHolding(null)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save LTP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Holding Detail & Price History Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass-modal p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">{detailData.holding.symbol}</h2>
                <p className="text-xs text-zinc-400">{detailData.holding.name}</p>
              </div>
              <button
                onClick={() => setDetailData(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-5 text-xs">
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-zinc-400">Qty</p>
                <p className="text-sm font-bold text-white">{detailData.holding.quantity}</p>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-zinc-400">LTP</p>
                <p className="text-sm font-bold text-white">
                  {formatINR(detailData.holding.ltpPaise)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-zinc-400">Realized P/L</p>
                <p
                  className={`text-sm font-bold ${
                    detailData.holding.realizedPnlPaise >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {formatINR(detailData.holding.realizedPnlPaise)}
                </p>
              </div>
            </div>
            <h3 className="text-xs font-semibold text-zinc-300 mb-2">Price History</h3>
            <div className="space-y-1.5 mb-5">
              {detailData.priceHistory.map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between text-xs px-3 py-2 rounded-lg bg-white/[0.03]"
                >
                  <span className="text-zinc-400">{formatDate(p.recordedAt)}</span>
                  <span className="text-white font-semibold">{formatINR(p.pricePaise)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
