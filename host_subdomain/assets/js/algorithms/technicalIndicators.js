import { PriceFormatter } from './priceFormatter.js?v=1.47.41';
import { TimeframeAggregator } from './timeframeAggregator.js?v=1.47.41';

export const TechnicalIndicators = {
  computeSma(candles = [], period = 20) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    if (period <= 1) return candles.map((c) => Number(c.close || 0));
    const out = new Array(candles.length).fill(null);
    let sum = 0;
    for (let i = 0; i < candles.length; i++) {
      sum += Number(candles[i].close || 0);
      if (i >= period) {
        sum -= Number(candles[i - period].close || 0);
      }
      if (i >= period - 1) {
        out[i] = sum / period;
      }
    }
    return out;
  },

  computeEma(candles = [], period = 50) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    if (period <= 1) return candles.map((c) => Number(c.close || 0));
    const out = new Array(candles.length).fill(null);
    const k = 2 / (period + 1);
    let ema = null;
    let sum = 0;
    for (let i = 0; i < candles.length; i++) {
      const c = Number(candles[i].close || 0);
      if (i < period) {
        sum += c;
        if (i === period - 1) {
          ema = sum / period;
          out[i] = ema;
        }
      } else if (ema !== null) {
        ema = (c - ema) * k + ema;
        out[i] = ema;
      }
    }
    return out;
  },

  computeBollingerBands(candles = [], period = 20, stdMult = 2.0) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const out = new Array(n).fill(null);
    if (period <= 1) return out;
    for (let i = period - 1; i < n; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) {
        sum += Number(candles[j].close || 0);
      }
      const mean = sum / period;
      let sqDiffSum = 0;
      for (let j = i - period + 1; j <= i; j++) {
        const diff = Number(candles[j].close || 0) - mean;
        sqDiffSum += diff * diff;
      }
      const std = Math.sqrt(sqDiffSum / period);
      out[i] = {
        middle: mean,
        upper: mean + stdMult * std,
        lower: mean - stdMult * std,
      };
    }
    return out;
  },

  /**
   * Session-Anchored / Rolling Volume-Weighted Average Price (VWAP).
   * Intraday resets strictly on instrument session-day change (PriceFormatter.getSessionDayKey);
   * D1/W1 uses a 20-bar rolling VWAP. Falls back to weight 1 when tick volume is zero.
   */
  computeVwap(candles = [], timeframe = 'M15', symbolCode = 'XAUUSD') {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const out = new Array(n).fill(null);
    const tf = String(timeframe || 'M15').toUpperCase();

    if (tf === 'D1' || tf === 'W1') {
      const window = 20;
      for (let i = 0; i < n; i++) {
        const start = Math.max(0, i - window + 1);
        let sumPv = 0;
        let sumV = 0;
        let sumT = 0;
        let count = 0;
        for (let j = start; j <= i; j++) {
          const c = candles[j];
          const tp = (Number(c.high || 0) + Number(c.low || 0) + Number(c.close || 0)) / 3;
          const v = Math.max(0, Number(c.volume || 0));
          sumPv += tp * v;
          sumV += v;
          sumT += tp;
          count++;
        }
        out[i] = sumV > 0 ? sumPv / sumV : sumT / Math.max(1, count);
      }
      return out;
    }

    let cumPv = 0;
    let cumV = 0;
    let lastDayKey = null;

    for (let i = 0; i < n; i++) {
      const c = candles[i];
      const ms = Number(c.open_time_utc_ms || (c.openTimeSec ? c.openTimeSec * 1000 : 0));
      const dayKey = ms > 0 ? PriceFormatter.getSessionDayKey(ms, symbolCode) : `idx_${Math.floor(i / 24)}`;
      if (lastDayKey === null || dayKey !== lastDayKey) {
        cumPv = 0;
        cumV = 0;
        lastDayKey = dayKey;
      }
      const tp = (Number(c.high || 0) + Number(c.low || 0) + Number(c.close || 0)) / 3;
      const vol = Math.max(0, Number(c.volume || 0));
      cumPv += tp * vol;
      cumV += vol;
      out[i] = cumV > 0 ? cumPv / cumV : tp;
    }
    return out;
  },

  /**
   * Wilder's Average True Range (ATR 14).
   */
  computeAtr(candles = [], period = 14) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const tr = new Array(n).fill(0);
    const out = new Array(n).fill(null);

    for (let i = 0; i < n; i++) {
      const h = Number(candles[i].high || 0);
      const l = Number(candles[i].low || 0);
      if (i === 0) {
        tr[i] = Math.max(0, h - l);
      } else {
        const pc = Number(candles[i - 1].close || 0);
        tr[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
      }
    }

    let sum = 0;
    for (let i = 0; i < n; i++) {
      if (i < period) {
        sum += tr[i];
        if (i === period - 1) {
          out[i] = sum / period;
        }
      } else {
        const prevAtr = out[i - 1] !== null ? out[i - 1] : tr[i];
        out[i] = (prevAtr * (period - 1) + tr[i]) / period;
      }
    }
    return out;
  },

  /**
   * Supertrend (period = 10, multiplier = 3.0).
   * Returns array of { value, direction: 1 (bullish) | -1 (bearish), upperBand, lowerBand }
   */
  computeSupertrend(candles = [], period = 10, multiplier = 3.0) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const atr = this.computeAtr(candles, period);
    const out = new Array(n).fill(null);

    let prevFinalUpper = 0;
    let prevFinalLower = 0;
    let prevDir = 1;

    for (let i = 0; i < n; i++) {
      if (atr[i] === null) continue;
      const h = Number(candles[i].high || 0);
      const l = Number(candles[i].low || 0);
      const c = Number(candles[i].close || 0);
      const hl2 = (h + l) / 2;
      const basicUpper = hl2 + multiplier * atr[i];
      const basicLower = hl2 - multiplier * atr[i];

      let finalUpper = basicUpper;
      let finalLower = basicLower;
      let dir = prevDir;

      if (i > period - 1 && out[i - 1] !== null) {
        const prevC = Number(candles[i - 1].close || 0);
        finalUpper =
          basicUpper < prevFinalUpper || prevC > prevFinalUpper ? basicUpper : prevFinalUpper;
        finalLower =
          basicLower > prevFinalLower || prevC < prevFinalLower ? basicLower : prevFinalLower;

        if (prevDir === -1 && c > finalUpper) {
          dir = 1;
        } else if (prevDir === 1 && c < finalLower) {
          dir = -1;
        } else {
          dir = prevDir;
        }
      } else {
        dir = c >= hl2 ? 1 : -1;
      }

      prevFinalUpper = finalUpper;
      prevFinalLower = finalLower;
      prevDir = dir;

      out[i] = {
        value: dir === 1 ? finalLower : finalUpper,
        direction: dir,
        upperBand: finalUpper,
        lowerBand: finalLower,
      };
    }
    return out;
  },

  /**
   * Wilder's Relative Strength Index (RSI 14).
   */
  computeRsi(candles = [], period = 14) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const out = new Array(n).fill(null);
    if (n <= period) return out;

    let avgGain = 0;
    let avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const diff = Number(candles[i].close || 0) - Number(candles[i - 1].close || 0);
      if (diff >= 0) avgGain += diff;
      else avgLoss -= diff;
    }
    avgGain /= period;
    avgLoss /= period;

    const rsiFromAverages = () => {
      if (avgGain === 0 && avgLoss === 0) return 50;
      if (avgLoss === 0) return 100;
      if (avgGain === 0) return 0;
      return 100 - 100 / (1 + avgGain / avgLoss);
    };
    out[period] = rsiFromAverages();

    for (let i = period + 1; i < n; i++) {
      const diff = Number(candles[i].close || 0) - Number(candles[i - 1].close || 0);
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = rsiFromAverages();
    }
    return out;
  },

  /**
   * Moving Average Convergence Divergence — MACD (12, 26, 9).
   * Returns array of { macd, signal, histogram }
   */
  computeMacd(candles = [], fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const fastEma = this.computeEma(candles, fastPeriod);
    const slowEma = this.computeEma(candles, slowPeriod);
    const macdLine = new Array(n).fill(null);

    for (let i = 0; i < n; i++) {
      if (fastEma[i] !== null && slowEma[i] !== null) {
        macdLine[i] = fastEma[i] - slowEma[i];
      }
    }

    const out = new Array(n).fill(null);
    const k = 2 / (signalPeriod + 1);
    let sigEma = null;
    let validCount = 0;
    let sum = 0;

    for (let i = 0; i < n; i++) {
      const m = macdLine[i];
      if (m === null) continue;
      validCount++;
      if (validCount < signalPeriod) {
        sum += m;
        out[i] = { macd: m, signal: null, histogram: null };
      } else if (validCount === signalPeriod) {
        sum += m;
        sigEma = sum / signalPeriod;
        out[i] = { macd: m, signal: sigEma, histogram: m - sigEma };
      } else {
        sigEma = m * k + sigEma * (1 - k);
        out[i] = { macd: m, signal: sigEma, histogram: m - sigEma };
      }
    }
    return out;
  },

  /**
   * Smart Money Concepts (SMC) & Market Structure Detector:
   * - Swing Highs / Swing Lows (pivot length = swingLen)
   * - BOS (Break of Structure) & CHoCH (Change of Character)
   * - Equal Highs (EQH) & Equal Lows (EQL) liquidity pools
   * - Fair Value Gaps (FVG / 3-bar Imbalance)
   */
  detectMarketStructureSmc(candles = [], swingLen = 3) {
    if (!Array.isArray(candles) || candles.length < swingLen * 2 + 2) {
      return { structures: [], equalLevels: [], fvgs: [] };
    }
    const n = candles.length;
    const atrSeries = this.computeAtr(candles, 14);
    const fallbackAtr =
      candles.reduce((acc, c) => acc + Math.max(0, Number(c.high || 0) - Number(c.low || 0)), 0) /
      Math.max(1, n);

    const swingHighs = [];
    const swingLows = [];

    for (let i = swingLen; i < n - swingLen; i++) {
      const hi = Number(candles[i].high || 0);
      const lo = Number(candles[i].low || 0);
      let isPivotHigh = true;
      let isPivotLow = true;

      for (let j = i - swingLen; j <= i + swingLen; j++) {
        if (j === i) continue;
        if (Number(candles[j].high || 0) >= hi) isPivotHigh = false;
        if (Number(candles[j].low || 0) <= lo) isPivotLow = false;
      }

      if (isPivotHigh) swingHighs.push({ index: i, price: hi, broken: false });
      if (isPivotLow) swingLows.push({ index: i, price: lo, broken: false });
    }

    // 1. Detect BOS & CHoCH across candles
    const structures = [];
    let trend = 0; // 1 = bullish, -1 = bearish
    let activeHigh = null;
    let activeLow = null;
    let shPtr = 0;
    let slPtr = 0;

    for (let i = 0; i < n; i++) {
      // Only activate pivots once their right wing (index + swingLen) is confirmed
      while (shPtr < swingHighs.length && swingHighs[shPtr].index + swingLen <= i) {
        activeHigh = { ...swingHighs[shPtr] };
        shPtr++;
      }
      while (slPtr < swingLows.length && swingLows[slPtr].index + swingLen <= i) {
        activeLow = { ...swingLows[slPtr] };
        slPtr++;
      }

      const close = Number(candles[i].close || 0);
      if (activeHigh && !activeHigh.broken && close > activeHigh.price) {
        const tag = trend === -1 ? 'CHoCH' : 'BOS';
        structures.push({
          type: tag,
          direction: 1, // Bullish break
          startIndex: activeHigh.index,
          breakIndex: i,
          price: activeHigh.price,
        });
        activeHigh.broken = true;
        trend = 1;
      }
      if (activeLow && !activeLow.broken && close < activeLow.price) {
        const tag = trend === 1 ? 'CHoCH' : 'BOS';
        structures.push({
          type: tag,
          direction: -1, // Bearish break
          startIndex: activeLow.index,
          breakIndex: i,
          price: activeLow.price,
        });
        activeLow.broken = true;
        trend = -1;
      }
    }

    // 2. Detect Equal Highs (EQH) & Equal Lows (EQL) within 0.22 * ATR tolerance
    const equalLevels = [];
    for (let k = 1; k < swingHighs.length; k++) {
      const prev = swingHighs[k - 1];
      const curr = swingHighs[k];
      if (curr.index - prev.index > 45) continue;
      const localAtr = atrSeries[curr.index] || fallbackAtr;
      if (Math.abs(curr.price - prev.price) <= localAtr * 0.22) {
        equalLevels.push({
          type: 'EQH',
          direction: 1,
          startIndex: prev.index,
          endIndex: curr.index,
          price: (prev.price + curr.price) / 2,
        });
      }
    }
    for (let k = 1; k < swingLows.length; k++) {
      const prev = swingLows[k - 1];
      const curr = swingLows[k];
      if (curr.index - prev.index > 45) continue;
      const localAtr = atrSeries[curr.index] || fallbackAtr;
      if (Math.abs(curr.price - prev.price) <= localAtr * 0.22) {
        equalLevels.push({
          type: 'EQL',
          direction: -1,
          startIndex: prev.index,
          endIndex: curr.index,
          price: (prev.price + curr.price) / 2,
        });
      }
    }

    // 3. Detect 3-Bar Fair Value Gaps (FVG / Imbalance)
    const fvgs = [];
    for (let i = 2; i < n; i++) {
      const c0 = candles[i - 2];
      const c2 = candles[i];
      const localAtr = atrSeries[i] || fallbackAtr;
      const minGap = localAtr * 0.12;

      const h0 = Number(c0.high || 0);
      const l0 = Number(c0.low || 0);
      const h2 = Number(c2.high || 0);
      const l2 = Number(c2.low || 0);

      // Bullish FVG: candle[i].low > candle[i-2].high
      if (l2 - h0 > minGap) {
        let endIdx = Math.min(n - 1, i + 18);
        for (let m = i + 1; m < n; m++) {
          if (Number(candles[m].low || 0) <= h0) {
            endIdx = m;
            break;
          }
        }
        fvgs.push({
          direction: 1, // Bullish FVG
          startIndex: i - 2,
          endIndex: endIdx,
          top: l2,
          bottom: h0,
        });
      }
      // Bearish FVG: candle[i].high < candle[i-2].low
      else if (l0 - h2 > minGap) {
        let endIdx = Math.min(n - 1, i + 18);
        for (let m = i + 1; m < n; m++) {
          if (Number(candles[m].high || 0) >= l0) {
            endIdx = m;
            break;
          }
        }
        fvgs.push({
          direction: -1, // Bearish FVG
          startIndex: i - 2,
          endIndex: endIdx,
          top: l0,
          bottom: h2,
        });
      }
    }

    return {
      structures: structures.slice(-14),
      equalLevels: equalLevels.slice(-8),
      fvgs: fvgs.slice(-14),
    };
  },

  /**
   * Session / Visible Range Volume Profile (VRVP) with POC, VAH, and VAL (70% Value Area).
   */
  computeVolumeProfile(candles = [], numBins = 24, valueAreaRatio = 0.7, volumeType = 'TICK_ESTIMATED') {
    if (!Array.isArray(candles) || candles.length < 2) return null;
    const hasRealVolume = this.hasNonZeroVolume(candles);
    const isEstimated = !hasRealVolume || String(volumeType || '').toUpperCase() !== 'REAL_EXCHANGE';
    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of candles) {
      const l = Number(c.low || 0);
      const h = Number(c.high || 0);
      if (l < minP) minP = l;
      if (h > maxP) maxP = h;
    }
    if (!isFinite(minP) || !isFinite(maxP) || maxP <= minP) return null;

    const binCount = Math.max(4, Math.min(48, Math.floor(Number(numBins) || 24)));
    const binSize = (maxP - minP) / binCount;
    const bins = Array.from({ length: binCount }, (_, idx) => ({
      index: idx,
      low: minP + idx * binSize,
      high: minP + (idx + 1) * binSize,
      mid: minP + (idx + 0.5) * binSize,
      bullVol: 0,
      bearVol: 0,
      totalVol: 0,
      normWidth: 0,
      inValueArea: false,
      isPoc: false,
    }));

    for (const c of candles) {
      const o = Number(c.open || 0);
      const cl = Number(c.close || 0);
      const h = Number(c.high || 0);
      const l = Number(c.low || 0);
      const isBull = cl >= o;
      const rawVol = hasRealVolume ? Math.max(0, Number(c.volume || 0)) : 1.0;
      if (rawVol <= 0) continue;

      const lowIdx = Math.max(0, Math.min(binCount - 1, Math.floor((l - minP) / binSize)));
      const highIdx = Math.max(0, Math.min(binCount - 1, Math.floor((h - minP) / binSize)));
      const loBin = Math.min(lowIdx, highIdx);
      const hiBin = Math.max(lowIdx, highIdx);
      const barRange = h - l;

      if (barRange <= 0 || loBin === hiBin) {
        const share = rawVol / (hiBin - loBin + 1);
        for (let b = loBin; b <= hiBin; b++) {
          if (isBull) bins[b].bullVol += share;
          else bins[b].bearVol += share;
          bins[b].totalVol += share;
        }
      } else {
        let weightSum = 0;
        const weights = new Array(hiBin - loBin + 1).fill(0);
        for (let b = loBin; b <= hiBin; b++) {
          const bLow = minP + b * binSize;
          const bHigh = bLow + binSize;
          const overlap = Math.max(0, Math.min(h, bHigh) - Math.max(l, bLow));
          weights[b - loBin] = overlap;
          weightSum += overlap;
        }
        const denom = weightSum > 0 ? weightSum : hiBin - loBin + 1;
        for (let b = loBin; b <= hiBin; b++) {
          const w = weightSum > 0 ? weights[b - loBin] : 1;
          const share = rawVol * (w / denom);
          if (isBull) bins[b].bullVol += share;
          else bins[b].bearVol += share;
          bins[b].totalVol += share;
        }
      }
    }

    let maxBinVol = 0;
    let totalVolSum = 0;
    let pocIdx = 0;
    for (let i = 0; i < binCount; i++) {
      totalVolSum += bins[i].totalVol;
      if (bins[i].totalVol > maxBinVol) {
        maxBinVol = bins[i].totalVol;
        pocIdx = i;
      }
    }
    if (maxBinVol <= 0 || totalVolSum <= 0) return null;

    bins[pocIdx].isPoc = true;
    bins[pocIdx].inValueArea = true;

    const targetVol = totalVolSum * valueAreaRatio;
    let accVol = bins[pocIdx].totalVol;
    let lowIdx = pocIdx;
    let highIdx = pocIdx;

    while (accVol < targetVol && (lowIdx > 0 || highIdx < binCount - 1)) {
      const nextDownVol = lowIdx > 0 ? bins[lowIdx - 1].totalVol : -1;
      const nextUpVol = highIdx < binCount - 1 ? bins[highIdx + 1].totalVol : -1;
      if (nextUpVol >= nextDownVol && highIdx < binCount - 1) {
        highIdx++;
        bins[highIdx].inValueArea = true;
        accVol += bins[highIdx].totalVol;
      } else if (lowIdx > 0) {
        lowIdx--;
        bins[lowIdx].inValueArea = true;
        accVol += bins[lowIdx].totalVol;
      } else {
        break;
      }
    }

    for (const b of bins) {
      b.normWidth = b.totalVol / maxBinVol;
    }

    return {
      bins,
      pocPrice: bins[pocIdx].mid,
      vahPrice: bins[highIdx].high,
      valPrice: bins[lowIdx].low,
      maxBinVol,
      hasRealVolume,
      isEstimated,
    };
  },

  hasNonZeroVolume(candles = []) {
    if (!Array.isArray(candles)) return false;
    return candles.some((c) => Number(c.volume || 0) > 0);
  },

  computeParabolicSar(candles = [], step = 0.02, maxAf = 0.20) {
    if (!Array.isArray(candles) || candles.length < 2) {
      return new Array(Array.isArray(candles) ? candles.length : 0).fill(null);
    }
    const n = candles.length;
    const out = new Array(n).fill(null);
    const h0 = Number(candles[0].high || 0);
    const l0 = Number(candles[0].low || 0);
    const h1 = Number(candles[1].high || 0);
    const l1 = Number(candles[1].low || 0);
    let isUp = Number(candles[1].close || 0) >= Number(candles[0].close || 0);
    let sar = isUp ? l0 : h0;
    let ep = isUp ? h1 : l1;
    let af = step;
    out[1] = { sar, isUp };

    for (let i = 2; i < n; i++) {
      const hi = Number(candles[i].high || 0);
      const lo = Number(candles[i].low || 0);
      const prevLo1 = Number(candles[i - 1].low || 0);
      const prevLo2 = Number(candles[i - 2].low || 0);
      const prevHi1 = Number(candles[i - 1].high || 0);
      const prevHi2 = Number(candles[i - 2].high || 0);

      let nextSar = sar + af * (ep - sar);
      if (isUp) {
        nextSar = Math.min(nextSar, prevLo1, prevLo2);
        if (lo < nextSar) {
          isUp = false;
          sar = ep;
          ep = lo;
          af = step;
        } else {
          sar = nextSar;
          if (hi > ep) {
            ep = hi;
            af = Math.min(maxAf, af + step);
          }
        }
      } else {
        nextSar = Math.max(nextSar, prevHi1, prevHi2);
        if (hi > nextSar) {
          isUp = true;
          sar = ep;
          ep = hi;
          af = step;
        } else {
          sar = nextSar;
          if (lo < ep) {
            ep = lo;
            af = Math.min(maxAf, af + step);
          }
        }
      }
      out[i] = { sar, isUp };
    }
    return out;
  },

  computeIchimoku(candles = [], tenkanPeriod = 9, kijunPeriod = 26, senkouBPeriod = 52, displacement = 26) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0) return { tenkan: [], kijun: [], senkouA: [], senkouB: [], chikou: [] };
    const midRange = (endIdx, len) => {
      if (endIdx < len - 1) return null;
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = endIdx - len + 1; j <= endIdx; j++) {
        hh = Math.max(hh, Number(candles[j].high || 0));
        ll = Math.min(ll, Number(candles[j].low || 0));
      }
      return (hh + ll) / 2;
    };

    const tenkan = new Array(n).fill(null);
    const kijun = new Array(n).fill(null);
    const rawSpanA = new Array(n).fill(null);
    const rawSpanB = new Array(n).fill(null);
    const senkouA = new Array(n).fill(null);
    const senkouB = new Array(n).fill(null);
    const chikou = new Array(n).fill(null);

    for (let i = 0; i < n; i++) {
      tenkan[i] = midRange(i, tenkanPeriod);
      kijun[i] = midRange(i, kijunPeriod);
      if (tenkan[i] !== null && kijun[i] !== null) {
        rawSpanA[i] = (tenkan[i] + kijun[i]) / 2;
      }
      rawSpanB[i] = midRange(i, senkouBPeriod);
      const srcIdx = i - displacement;
      if (srcIdx >= 0) {
        senkouA[i] = rawSpanA[srcIdx];
        senkouB[i] = rawSpanB[srcIdx];
      }
      const fwdIdx = i + displacement;
      if (fwdIdx < n) {
        chikou[i] = Number(candles[fwdIdx].close || 0);
      }
    }
    return { tenkan, kijun, senkouA, senkouB, chikou };
  },

  computeKeltnerChannels(candles = [], emaPeriod = 20, atrPeriod = 10, mult = 2.0) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0) return [];
    const mid = this.computeEma(candles, emaPeriod);
    const atr = this.computeAtr(candles, atrPeriod);
    return candles.map((_, i) => {
      if (mid[i] === null || atr[i] === null) return null;
      return {
        middle: mid[i],
        upper: mid[i] + mult * atr[i],
        lower: mid[i] - mult * atr[i],
      };
    });
  },

  computeDonchianChannels(candles = [], period = 20) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0 || period <= 0) return [];
    const out = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        hh = Math.max(hh, Number(candles[j].high || 0));
        ll = Math.min(ll, Number(candles[j].low || 0));
      }
      out[i] = { upper: hh, lower: ll, middle: (hh + ll) / 2 };
    }
    return out;
  },

  higherTimeframeFor(timeframe) {
    switch (String(timeframe || 'M15').toUpperCase()) {
      case 'M1':
      case 'M5':
        return 'M15';
      case 'M15':
        return 'H1';
      case 'M30':
      case 'H1':
        return 'H4';
      case 'H4':
        return 'D1';
      case 'D1':
      case 'W1':
      default:
        return 'W1';
    }
  },

  /**
   * Non-lookahead Multi-Timeframe EMA(20): assigns higher-TF EMA value only once
   * the higher-TF candle bucket has closed (bucket.closeMs <= baseBar.closeMs).
   */
  computeMtfEma(candles = [], currentTimeframe = 'M15', period = 20, symbolCode = 'XAUUSD') {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0) return [];
    const curTf = String(currentTimeframe || 'M15').toUpperCase();
    const htf = this.higherTimeframeFor(curTf);
    if (htf === curTf) {
      return this.computeEma(candles, period);
    }

    const lastBarMs = Number(
      candles[n - 1].open_time_utc_ms || (candles[n - 1].openTimeSec ? candles[n - 1].openTimeSec * 1000 : 0)
    );
    const lastBounds = PriceFormatter.getSessionBucketBounds(lastBarMs, curTf, symbolCode);
    const htfCandles = TimeframeAggregator.aggregateCandles(candles, htf, lastBounds.closeMs, symbolCode);
    if (!htfCandles.length) return new Array(n).fill(null);

    const htfEma = this.computeEma(htfCandles, period);
    const htfCloseBounds = htfCandles.map((b) => {
      const ms = Number(b.open_time_utc_ms || (b.openTimeSec ? b.openTimeSec * 1000 : 0));
      return PriceFormatter.getSessionBucketBounds(ms, htf, symbolCode).closeMs;
    });

    const out = new Array(n).fill(null);
    let ptr = -1;
    for (let i = 0; i < n; i++) {
      const ms = Number(
        candles[i].open_time_utc_ms || (candles[i].openTimeSec ? candles[i].openTimeSec * 1000 : 0)
      );
      const barCloseMs = PriceFormatter.getSessionBucketBounds(ms, curTf, symbolCode).closeMs;
      while (ptr + 1 < htfCloseBounds.length && htfCloseBounds[ptr + 1] <= barCloseMs) {
        ptr++;
      }
      if (ptr >= 0 && htfEma[ptr] !== null) {
        out[i] = htfEma[ptr];
      }
    }
    return out;
  },

  classifyKillzoneUtcHour(utcHour) {
    const h = ((Number(utcHour) % 24) + 24) % 24;
    if (h >= 13 && h < 16) return 'OVERLAP';
    if (h >= 7 && h < 16) return 'LONDON';
    if (h >= 13 && h < 22) return 'NEW_YORK';
    if (h >= 0 && h < 9) return 'ASIA';
    return null;
  },

  computeAdxDmi(candles = [], period = 14) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n < period * 2) return new Array(n).fill(null);
    const tr = new Array(n).fill(0);
    const plusDm = new Array(n).fill(0);
    const minusDm = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      const hi = Number(candles[i].high || 0);
      const lo = Number(candles[i].low || 0);
      const prevH = Number(candles[i - 1].high || 0);
      const prevL = Number(candles[i - 1].low || 0);
      const prevC = Number(candles[i - 1].close || 0);
      tr[i] = Math.max(hi - lo, Math.abs(hi - prevC), Math.abs(lo - prevC));
      const up = hi - prevH;
      const dn = prevL - lo;
      plusDm[i] = up > dn && up > 0 ? up : 0;
      minusDm[i] = dn > up && dn > 0 ? dn : 0;
    }

    let smTr = 0;
    let smPlus = 0;
    let smMinus = 0;
    for (let i = 1; i <= period; i++) {
      smTr += tr[i];
      smPlus += plusDm[i];
      smMinus += minusDm[i];
    }

    const out = new Array(n).fill(null);
    const dxList = [];
    for (let i = period; i < n; i++) {
      if (i > period) {
        smTr = smTr - smTr / period + tr[i];
        smPlus = smPlus - smPlus / period + plusDm[i];
        smMinus = smMinus - smMinus / period + minusDm[i];
      }
      const pDi = smTr > 0 ? (100 * smPlus) / smTr : 0;
      const mDi = smTr > 0 ? (100 * smMinus) / smTr : 0;
      const sumDi = pDi + mDi;
      const dx = sumDi > 0 ? (100 * Math.abs(pDi - mDi)) / sumDi : 0;
      dxList.push({ idx: i, plusDi: pDi, minusDi: mDi, dx });
    }
    if (dxList.length < period) return out;
    let adxSum = 0;
    for (let k = 0; k < period; k++) adxSum += dxList[k].dx;
    let prevAdx = adxSum / period;
    out[dxList[period - 1].idx] = {
      adx: prevAdx,
      plusDi: dxList[period - 1].plusDi,
      minusDi: dxList[period - 1].minusDi,
    };
    for (let k = period; k < dxList.length; k++) {
      prevAdx = (prevAdx * (period - 1) + dxList[k].dx) / period;
      out[dxList[k].idx] = {
        adx: prevAdx,
        plusDi: dxList[k].plusDi,
        minusDi: dxList[k].minusDi,
      };
    }
    return out;
  },

  computeStochastic(candles = [], kPeriod = 14, smoothK = 3, dPeriod = 3) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0) return [];
    const rawK = new Array(n).fill(null);
    for (let i = kPeriod - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - kPeriod + 1; j <= i; j++) {
        hh = Math.max(hh, Number(candles[j].high || 0));
        ll = Math.min(ll, Number(candles[j].low || 0));
      }
      const span = hh - ll;
      rawK[i] = span > 1e-12 ? ((Number(candles[i].close || 0) - ll) / span) * 100 : 50;
    }

    const slowK = new Array(n).fill(null);
    for (let i = kPeriod - 1 + smoothK - 1; i < n; i++) {
      let s = 0;
      let ok = true;
      for (let j = i - smoothK + 1; j <= i; j++) {
        if (rawK[j] === null) {
          ok = false;
          break;
        }
        s += rawK[j];
      }
      if (ok) slowK[i] = s / smoothK;
    }

    const out = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      if (slowK[i] === null) continue;
      let dVal = null;
      if (i >= dPeriod - 1) {
        let s = 0;
        let ok = true;
        for (let j = i - dPeriod + 1; j <= i; j++) {
          if (slowK[j] === null) {
            ok = false;
            break;
          }
          s += slowK[j];
        }
        if (ok) dVal = s / dPeriod;
      }
      out[i] = { k: slowK[i], d: dVal };
    }
    return out;
  },

  computeCci(candles = [], period = 20) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n < period) return new Array(n).fill(null);
    const tp = candles.map(
      (c) => (Number(c.high || 0) + Number(c.low || 0) + Number(c.close || 0)) / 3
    );
    const out = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += tp[j];
      const sma = sum / period;
      let dev = 0;
      for (let j = i - period + 1; j <= i; j++) dev += Math.abs(tp[j] - sma);
      const meanDev = dev / period;
      out[i] = meanDev > 1e-12 ? (tp[i] - sma) / (0.015 * meanDev) : 0;
    }
    return out;
  },

  computeWilliamsR(candles = [], period = 14) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n < period) return new Array(n).fill(null);
    const out = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let hh = -Infinity;
      let ll = Infinity;
      for (let j = i - period + 1; j <= i; j++) {
        hh = Math.max(hh, Number(candles[j].high || 0));
        ll = Math.min(ll, Number(candles[j].low || 0));
      }
      const span = hh - ll;
      out[i] = span > 1e-12 ? (-100 * (hh - Number(candles[i].close || 0))) / span : -50;
    }
    return out;
  },

  computeObv(candles = []) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n === 0) return [];
    const out = new Array(n).fill(0);
    out[0] = Number(candles[0].volume || 0);
    for (let i = 1; i < n; i++) {
      const c = Number(candles[i].close || 0);
      const pc = Number(candles[i - 1].close || 0);
      const v = Number(candles[i].volume || 0);
      if (c > pc) out[i] = out[i - 1] + v;
      else if (c < pc) out[i] = out[i - 1] - v;
      else out[i] = out[i - 1];
    }
    return out;
  },

  computeCmf(candles = [], period = 20) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n < period) return new Array(n).fill(null);
    const mfv = candles.map((c) => {
      const h = Number(c.high || 0);
      const l = Number(c.low || 0);
      const cl = Number(c.close || 0);
      const v = Number(c.volume || 0);
      const hl = h - l;
      const mult = hl > 1e-12 ? (cl - l - (h - cl)) / hl : 0;
      return mult * v;
    });
    const vols = candles.map((c) => Number(c.volume || 0));
    const out = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let sMfv = 0;
      let sVol = 0;
      for (let j = i - period + 1; j <= i; j++) {
        sMfv += mfv[j];
        sVol += vols[j];
      }
      out[i] = sVol > 1e-12 ? sMfv / sVol : 0;
    }
    return out;
  },

  computeRoc(candles = [], period = 12) {
    const n = Array.isArray(candles) ? candles.length : 0;
    if (n <= period) return new Array(n).fill(null);
    const out = new Array(n).fill(null);
    for (let i = period; i < n; i++) {
      const cur = Number(candles[i].close || 0);
      const prev = Number(candles[i - period].close || 0);
      out[i] = Math.abs(prev) > 1e-12 ? ((cur - prev) / prev) * 100 : 0;
    }
    return out;
  },

  /**
   * IND-01: Multi-Variant Pivot Points (Standard, Fibonacci, Camarilla, Woodie)
   * computed from prior session HLC and current session Open.
   */
  computePivotPoints(candles = [], timeframe = 'M15', symbolCode = 'XAUUSD', pivotType = 'STANDARD') {
    if (!Array.isArray(candles) || candles.length < 2) return null;
    const tf = String(timeframe || 'M15').toUpperCase();
    const rawVariant = String(pivotType || 'STANDARD').toUpperCase();
    const variant = ['STANDARD', 'FIBONACCI', 'CAMARILLA', 'WOODIE'].includes(rawVariant)
      ? rawVariant
      : 'STANDARD';
    let high = -Infinity;
    let low = Infinity;
    let close = Number(candles[candles.length - 1].close || 0);
    let currOpen = Number(candles[candles.length - 1].open || close);

    if (tf === 'D1' || tf === 'W1') {
      const prevBar = candles[candles.length - 2];
      const currBar = candles[candles.length - 1];
      high = Number(prevBar.high || 0);
      low = Number(prevBar.low || 0);
      close = Number(prevBar.close || 0);
      currOpen = Number(currBar.open || close);
    } else {
      const getMs = (c) => Number(c.open_time_utc_ms || (c.openTimeSec ? c.openTimeSec * 1000 : 0));
      const lastDayKey = PriceFormatter.getSessionDayKey(getMs(candles[candles.length - 1]), symbolCode);
      let prevDayKey = null;
      for (let i = candles.length - 1; i >= 0; i--) {
        const dk = PriceFormatter.getSessionDayKey(getMs(candles[i]), symbolCode);
        if (dk === lastDayKey) {
          currOpen = Number(candles[i].open || close);
        } else {
          if (prevDayKey === null) {
            prevDayKey = dk;
            close = Number(candles[i].close || 0);
          }
          if (dk === prevDayKey) {
            high = Math.max(high, Number(candles[i].high || 0));
            low = Math.min(low, Number(candles[i].low || 0));
          } else {
            break;
          }
        }
      }
      if (!isFinite(high) || !isFinite(low) || high <= 0) {
        const winStart = Math.max(0, candles.length - 25);
        const winEnd = Math.max(1, candles.length - 1);
        for (let i = winStart; i < winEnd; i++) {
          high = Math.max(high, Number(candles[i].high || 0));
          low = Math.min(low, Number(candles[i].low || 0));
          close = Number(candles[i].close || 0);
        }
        currOpen = Number(candles[winEnd]?.open || close);
      }
    }

    if (!isFinite(high) || !isFinite(low) || high < low) return null;
    const range = high - low;

    if (variant === 'FIBONACCI') {
      const p = (high + low + close) / 3;
      return {
        variant,
        p,
        r1: p + 0.382 * range,
        s1: p - 0.382 * range,
        r2: p + 0.618 * range,
        s2: p - 0.618 * range,
        r3: p + 1.0 * range,
        s3: p - 1.0 * range,
        r4: null,
        s4: null,
      };
    }

    if (variant === 'CAMARILLA') {
      const p = (high + low + close) / 3;
      return {
        variant,
        p,
        r1: close + (range * 1.1) / 12,
        s1: close - (range * 1.1) / 12,
        r2: close + (range * 1.1) / 6,
        s2: close - (range * 1.1) / 6,
        r3: close + (range * 1.1) / 4,
        s3: close - (range * 1.1) / 4,
        r4: close + (range * 1.1) / 2,
        s4: close - (range * 1.1) / 2,
      };
    }

    if (variant === 'WOODIE') {
      const p = (high + low + 2 * currOpen) / 4;
      return {
        variant,
        p,
        r1: 2 * p - low,
        s1: 2 * p - high,
        r2: p + range,
        s2: p - range,
        r3: high + 2 * (p - low),
        s3: low - 2 * (high - p),
        r4: null,
        s4: null,
      };
    }

    const p = (high + low + close) / 3;
    return {
      variant: 'STANDARD',
      p,
      r1: 2 * p - low,
      s1: 2 * p - high,
      r2: p + range,
      s2: p - range,
      r3: high + 2 * (p - low),
      s3: low - 2 * (high - p),
      r4: null,
      s4: null,
    };
  },

  /**
   * Market Structure Break & OB Probability Toolkit [LuxAlgo-inspired]:
   * - Non-lookahead Swing High/Low pivot confirmation
   * - Statistical Momentum Z-Score gate for Market Structure Breaks (MSB)
   * - Automatic Order Block extraction with 50% midpoint, 0-99% Probability Score & HP-OB (>=80%)
   * - Reliability & active HP-OB summary dashboard metrics
   * - Intraday UTC Session Range boxes (Sydney, Tokyo, London, New York)
   */
  computeMsbObToolkit(candles = [], options = {}) {
    const emptyResult = {
      msbs: [],
      orderBlocks: [],
      sessions: [],
      dashboard: {
        reliabilityPct: 0,
        hpReliabilityPct: 0,
        totalObs: 0,
        activeObs: 0,
        activeHpObs: 0,
        activeBullHpObs: 0,
        activeBearHpObs: 0,
        totalHpObs: 0,
        msbCount: 0,
        avgScore: 0,
        lastZScore: 0,
        zScoreThreshold: 0.5,
      },
    };
    if (!Array.isArray(candles) || candles.length < 15) return emptyResult;

    const n = candles.length;
    const pivotLookback = Math.max(3, Math.min(20, Math.floor(Number(options.pivotLookback) || 7)));
    const zWindow = Math.max(10, Math.min(100, Math.floor(Number(options.zScoreWindow) || 50)));
    const zScoreThreshold = Math.max(
      0.0,
      Math.min(3.0, Number.isFinite(Number(options.zScoreThreshold)) ? Number(options.zScoreThreshold) : 0.5)
    );
    const hpThreshold = Math.max(50, Math.min(95, Number(options.hpThreshold) || 80));
    const maxTotalObs = Math.max(4, Math.min(30, Math.floor(Number(options.maxTotalObs) || 18)));
    const timeframe = String(options.timeframe || 'M15').toUpperCase();

    const atrSeries = this.computeAtr(candles, 14);
    const fallbackAtr =
      candles.reduce((acc, c) => acc + Math.max(0, Number(c.high || 0) - Number(c.low || 0)), 0) /
      Math.max(1, n);

    // 1. Rolling Momentum Z-Score (1-bar price change standardized over zWindow)
    const changes = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      changes[i] = Number(candles[i].close || 0) - Number(candles[i - 1].close || 0);
    }
    const momZ = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      const winStart = Math.max(1, i - zWindow + 1);
      const count = i - winStart + 1;
      if (count < 5) {
        momZ[i] = 0;
        continue;
      }
      let sum = 0;
      for (let j = winStart; j <= i; j++) sum += changes[j];
      const mean = sum / count;
      let sq = 0;
      for (let j = winStart; j <= i; j++) {
        const d = changes[j] - mean;
        sq += d * d;
      }
      const stdev = Math.sqrt(sq / count);
      momZ[i] = stdev > 1e-12 ? (changes[i] - mean) / stdev : 0;
    }

    // Rolling 20-bar average volume
    const avgVol = new Array(n).fill(0);
    let volSum = 0;
    const volWin = 20;
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, Number(candles[i].volume || 0));
      volSum += v;
      if (i >= volWin) {
        volSum -= Math.max(0, Number(candles[i - volWin].volume || 0));
      }
      avgVol[i] = volSum / Math.min(i + 1, volWin);
    }

    // 2. Non-lookahead Swing High & Swing Low pivots
    const swingHighs = [];
    const swingLows = [];
    for (let p = pivotLookback; p < n - pivotLookback; p++) {
      const hi = Number(candles[p].high || 0);
      const lo = Number(candles[p].low || 0);
      let isHigh = true;
      let isLow = true;
      for (let j = p - pivotLookback; j <= p + pivotLookback; j++) {
        if (j === p) continue;
        const jh = Number(candles[j].high || 0);
        const jl = Number(candles[j].low || 0);
        if (j < p) {
          if (jh > hi) isHigh = false;
          if (jl < lo) isLow = false;
        } else {
          if (jh >= hi) isHigh = false;
          if (jl <= lo) isLow = false;
        }
        if (!isHigh && !isLow) break;
      }
      if (isHigh) swingHighs.push({ index: p, price: hi, broken: false });
      if (isLow) swingLows.push({ index: p, price: lo, broken: false });
    }

    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    const scoreOrderBlock = (breakIdx, dir, zVal) => {
      const bar = candles[breakIdx];
      const o = Number(bar.open || 0);
      const h = Number(bar.high || 0);
      const l = Number(bar.low || 0);
      const c = Number(bar.close || 0);
      const vol = Math.max(0, Number(bar.volume || 0));
      const localAtr = Math.max(atrSeries[breakIdx] || fallbackAtr, 1e-9);

      const zNorm = clamp01((Math.abs(zVal) - 0.3) / 2.2);
      const hasVol = avgVol[breakIdx] > 1e-9 && vol > 0;
      let volNorm;
      if (hasVol) {
        const volRatio = vol / avgVol[breakIdx];
        volNorm = clamp01((volRatio - 0.6) / 1.9);
      } else {
        const bodyRatio = Math.abs(c - o) / localAtr;
        volNorm = clamp01((bodyRatio - 0.4) / 1.8);
      }
      const range = Math.max(0, h - l);
      const rangeRatio = range / localAtr;
      const closeConviction =
        range > 1e-12 ? (dir === 1 ? (c - l) / range : (h - c) / range) : 0.5;
      const dispNorm = clamp01(0.6 * clamp01((rangeRatio - 0.5) / 1.8) + 0.4 * clamp01(closeConviction));

      const raw = Math.round(20 + 40 * zNorm + 22 * volNorm + 18 * dispNorm);
      return Math.max(10, Math.min(99, raw));
    };

    const findOriginCandle = (breakIdx, pivotIdx, dir) => {
      const searchStart = Math.max(0, Math.max(pivotIdx, breakIdx - 15));
      for (let k = breakIdx - 1; k >= searchStart; k--) {
        const o = Number(candles[k].open || 0);
        const c = Number(candles[k].close || 0);
        if (dir === 1 && c < o) return k;
        if (dir === -1 && c > o) return k;
      }
      // Fallback: extreme candle preceding break
      const fbStart = Math.max(0, breakIdx - 8);
      let bestIdx = Math.max(0, breakIdx - 1);
      for (let k = fbStart; k < breakIdx; k++) {
        if (dir === 1 && Number(candles[k].low || 0) < Number(candles[bestIdx].low || 0)) {
          bestIdx = k;
        }
        if (dir === -1 && Number(candles[k].high || 0) > Number(candles[bestIdx].high || 0)) {
          bestIdx = k;
        }
      }
      return bestIdx;
    };

    // 3. Detect Z-Score Gated MSBs & Extract Order Blocks
    const msbs = [];
    const orderBlocks = [];
    let activeHigh = null;
    let activeLow = null;
    let shPtr = 0;
    let slPtr = 0;

    for (let i = 0; i < n; i++) {
      while (shPtr < swingHighs.length && swingHighs[shPtr].index + pivotLookback <= i) {
        activeHigh = { ...swingHighs[shPtr] };
        shPtr++;
      }
      while (slPtr < swingLows.length && swingLows[slPtr].index + pivotLookback <= i) {
        activeLow = { ...swingLows[slPtr] };
        slPtr++;
      }

      const close = Number(candles[i].close || 0);
      const z = momZ[i];

      if (activeHigh && !activeHigh.broken && close > activeHigh.price) {
        activeHigh.broken = true;
        if (z >= zScoreThreshold) {
          msbs.push({
            direction: 1,
            pivotIndex: activeHigh.index,
            breakIndex: i,
            price: activeHigh.price,
            zScore: Number(z.toFixed(2)),
          });
          const obIdx = findOriginCandle(i, activeHigh.index, 1);
          const obBar = candles[obIdx];
          const top = Number(obBar.high || 0);
          const bottom = Number(obBar.low || 0);
          const score = scoreOrderBlock(i, 1, z);
          orderBlocks.push({
            direction: 1,
            startIndex: obIdx,
            breakIndex: i,
            endIndex: n - 1,
            top,
            bottom,
            mid: (top + bottom) / 2,
            score,
            isHighProb: score >= hpThreshold,
            zScore: Number(z.toFixed(2)),
            isMitigated: false,
            mitigatedIndex: null,
            tested: false,
            respected: false,
            touchCount: 0,
          });
        }
      }

      if (activeLow && !activeLow.broken && close < activeLow.price) {
        activeLow.broken = true;
        if (z <= -zScoreThreshold) {
          msbs.push({
            direction: -1,
            pivotIndex: activeLow.index,
            breakIndex: i,
            price: activeLow.price,
            zScore: Number(z.toFixed(2)),
          });
          const obIdx = findOriginCandle(i, activeLow.index, -1);
          const obBar = candles[obIdx];
          const top = Number(obBar.high || 0);
          const bottom = Number(obBar.low || 0);
          const score = scoreOrderBlock(i, -1, z);
          orderBlocks.push({
            direction: -1,
            startIndex: obIdx,
            breakIndex: i,
            endIndex: n - 1,
            top,
            bottom,
            mid: (top + bottom) / 2,
            score,
            isHighProb: score >= hpThreshold,
            zScore: Number(z.toFixed(2)),
            isMitigated: false,
            mitigatedIndex: null,
            tested: false,
            respected: false,
            touchCount: 0,
          });
        }
      }
    }

    // 4. Evaluate Order Block Retests, Respect & Mitigation
    for (const ob of orderBlocks) {
      for (let m = ob.breakIndex + 1; m < n; m++) {
        const hi = Number(candles[m].high || 0);
        const lo = Number(candles[m].low || 0);
        const cl = Number(candles[m].close || 0);

        if (ob.direction === 1) {
          if (cl < ob.bottom) {
            ob.isMitigated = true;
            ob.mitigatedIndex = m;
            ob.endIndex = m;
            break;
          }
          if (lo <= ob.top) {
            ob.tested = true;
            ob.touchCount++;
            if (cl >= ob.mid) {
              ob.respected = true;
            }
          } else if (ob.tested && cl > ob.top) {
            ob.respected = true;
          }
        } else {
          if (cl > ob.top) {
            ob.isMitigated = true;
            ob.mitigatedIndex = m;
            ob.endIndex = m;
            break;
          }
          if (hi >= ob.bottom) {
            ob.tested = true;
            ob.touchCount++;
            if (cl <= ob.mid) {
              ob.respected = true;
            }
          } else if (ob.tested && cl < ob.bottom) {
            ob.respected = true;
          }
        }
      }
    }

    // 5. Reliability & HP-OB Dashboard Metrics (computed across all detected OBs)
    const totalObs = orderBlocks.length;
    const activeObs = orderBlocks.filter((o) => !o.isMitigated).length;
    const activeHpList = orderBlocks.filter((o) => !o.isMitigated && o.isHighProb);
    const activeHpObs = activeHpList.length;
    const activeBullHpObs = activeHpList.filter((o) => o.direction === 1).length;
    const activeBearHpObs = activeHpList.filter((o) => o.direction === -1).length;
    const totalHpObs = orderBlocks.filter((o) => o.isHighProb).length;

    const resolvedObs = orderBlocks.filter((o) => o.respected || o.isMitigated);
    const respectedObs = resolvedObs.filter((o) => o.respected).length;
    const reliabilityPct =
      resolvedObs.length > 0
        ? Math.round((respectedObs / resolvedObs.length) * 100)
        : totalObs > 0
          ? 100
          : 0;

    const resolvedHp = orderBlocks.filter((o) => o.isHighProb && (o.respected || o.isMitigated));
    const respectedHp = resolvedHp.filter((o) => o.respected).length;
    const hpReliabilityPct =
      resolvedHp.length > 0
        ? Math.round((respectedHp / resolvedHp.length) * 100)
        : totalHpObs > 0
          ? 100
          : 0;

    const avgScore =
      totalObs > 0 ? Math.round(orderBlocks.reduce((acc, o) => acc + o.score, 0) / totalObs) : 0;

    // 6. Intraday UTC Trading Session Ranges (Sydney, Tokyo, London, New York)
    const sessions = [];
    const isIntraday = !['D1', 'W1', 'MN1'].includes(timeframe);
    if (isIntraday) {
      const sessionDefs = [
        { key: 'SYDNEY', label: 'Sydney', startH: 22, endH: 7, wraps: true },
        { key: 'TOKYO', label: 'Tokyo', startH: 0, endH: 9, wraps: false },
        { key: 'LONDON', label: 'London', startH: 7, endH: 16, wraps: false },
        { key: 'NEW_YORK', label: 'New York', startH: 13, endH: 22, wraps: false },
      ];
      for (const def of sessionDefs) {
        const boxes = [];
        let cur = null;
        for (let i = 0; i < n; i++) {
          const ms = Number(
            candles[i].open_time_utc_ms || (candles[i].openTimeSec ? candles[i].openTimeSec * 1000 : 0)
          );
          if (!Number.isFinite(ms) || ms <= 0) continue;
          const d = new Date(ms);
          const h = d.getUTCHours();
          const inWindow = def.wraps ? h >= def.startH || h < def.endH : h >= def.startH && h < def.endH;
          if (!inWindow) {
            if (cur) {
              boxes.push(cur);
              cur = null;
            }
            continue;
          }
          // Anchor wrapped Sydney session (22:00-07:00) to its starting UTC day
          const anchorMs = def.wraps && h < def.endH ? ms - 86400000 : ms;
          const ad = new Date(anchorMs);
          const dayKey = `${ad.getUTCFullYear()}-${ad.getUTCMonth() + 1}-${ad.getUTCDate()}`;
          const hi = Number(candles[i].high || 0);
          const lo = Number(candles[i].low || 0);
          if (!cur || cur.dayKey !== dayKey) {
            if (cur) boxes.push(cur);
            cur = {
              session: def.key,
              label: def.label,
              dayKey,
              startIndex: i,
              endIndex: i,
              high: hi,
              low: lo,
            };
          } else {
            cur.endIndex = i;
            if (hi > cur.high) cur.high = hi;
            if (lo < cur.low) cur.low = lo;
          }
        }
        if (cur) boxes.push(cur);
        // Keep last 3 occurrences per session to keep canvas clean
        for (const b of boxes.slice(-3)) {
          if (b.endIndex >= b.startIndex && b.high > b.low) {
            sessions.push(b);
          }
        }
      }
    }

    return {
      msbs: msbs.slice(-24),
      orderBlocks: orderBlocks.slice(-maxTotalObs),
      sessions,
      dashboard: {
        reliabilityPct,
        hpReliabilityPct,
        totalObs,
        activeObs,
        activeHpObs,
        activeBullHpObs,
        activeBearHpObs,
        totalHpObs,
        msbCount: msbs.length,
        avgScore,
        lastZScore: Number((momZ[n - 1] || 0).toFixed(2)),
        zScoreThreshold,
      },
    };
  },
};
