package es.manico.chartintelligence.algorithms

import es.manico.chartintelligence.data.model.CandleBar
import java.time.Instant
import java.time.ZoneOffset
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

data class PsarPoint(
    val sar: Double,
    val isUp: Boolean
)

data class IchimokuResult(
    val tenkan: List<Double?>,
    val kijun: List<Double?>,
    val senkouA: List<Double?>,
    val senkouB: List<Double?>,
    val chikou: List<Double?>
)

data class BandPoint(
    val upper: Double,
    val middle: Double,
    val lower: Double
)

data class AdxDmiPoint(
    val adx: Double,
    val plusDi: Double,
    val minusDi: Double
)

data class StochPoint(
    val k: Double,
    val d: Double?
)

enum class KillzoneSession {
    ASIA,
    LONDON,
    NEW_YORK,
    OVERLAP
}

/**
 * Phase 2 Technical Indicator Algorithm Library (§2.2 & §2.3 Killzones):
 * Parity-verified formulas against TA-Lib and Web TechnicalIndicators JS.
 */
object Phase2IndicatorsAlgorithm {

    fun computeParabolicSar(
        candles: List<CandleBar>,
        step: Double = 0.02,
        maxAf: Double = 0.20
    ): List<PsarPoint?> {
        val n = candles.size
        if (n < 2) return List(n) { null }
        val out = MutableList<PsarPoint?>(n) { null }
        val h0 = candles[0].high.toDouble()
        val l0 = candles[0].low.toDouble()
        val h1 = candles[1].high.toDouble()
        val l1 = candles[1].low.toDouble()
        var isUp = candles[1].close.toDouble() >= candles[0].close.toDouble()
        var sar = if (isUp) l0 else h0
        var ep = if (isUp) h1 else l1
        var af = step
        out[1] = PsarPoint(sar = sar, isUp = isUp)

        for (i in 2 until n) {
            val hi = candles[i].high.toDouble()
            val lo = candles[i].low.toDouble()
            val prevLo1 = candles[i - 1].low.toDouble()
            val prevLo2 = candles[i - 2].low.toDouble()
            val prevHi1 = candles[i - 1].high.toDouble()
            val prevHi2 = candles[i - 2].high.toDouble()

            var nextSar = sar + af * (ep - sar)
            if (isUp) {
                nextSar = min(nextSar, min(prevLo1, prevLo2))
                if (lo < nextSar) {
                    isUp = false
                    sar = ep
                    ep = lo
                    af = step
                } else {
                    sar = nextSar
                    if (hi > ep) {
                        ep = hi
                        af = min(maxAf, af + step)
                    }
                }
            } else {
                nextSar = max(nextSar, max(prevHi1, prevHi2))
                if (hi > nextSar) {
                    isUp = true
                    sar = ep
                    ep = hi
                    af = step
                } else {
                    sar = nextSar
                    if (lo < ep) {
                        ep = lo
                        af = min(maxAf, af + step)
                    }
                }
            }
            out[i] = PsarPoint(sar = sar, isUp = isUp)
        }
        return out
    }

    fun computeIchimoku(
        candles: List<CandleBar>,
        tenkanPeriod: Int = 9,
        kijunPeriod: Int = 26,
        senkouBPeriod: Int = 52,
        displacement: Int = 26
    ): IchimokuResult {
        val n = candles.size
        if (n == 0) return IchimokuResult(emptyList(), emptyList(), emptyList(), emptyList(), emptyList())

        fun midRange(endIdx: Int, len: Int): Double? {
            if (endIdx < len - 1 || len <= 0) return null
            var hh = Double.NEGATIVE_INFINITY
            var ll = Double.POSITIVE_INFINITY
            for (j in (endIdx - len + 1)..endIdx) {
                val h = candles[j].high.toDouble()
                val l = candles[j].low.toDouble()
                if (h > hh) hh = h
                if (l < ll) ll = l
            }
            return (hh + ll) / 2.0
        }

        val tenkan = MutableList<Double?>(n) { null }
        val kijun = MutableList<Double?>(n) { null }
        val rawSpanA = MutableList<Double?>(n) { null }
        val rawSpanB = MutableList<Double?>(n) { null }
        val senkouA = MutableList<Double?>(n) { null }
        val senkouB = MutableList<Double?>(n) { null }
        val chikou = MutableList<Double?>(n) { null }

        for (i in 0 until n) {
            val t = midRange(i, tenkanPeriod)
            val k = midRange(i, kijunPeriod)
            tenkan[i] = t
            kijun[i] = k
            if (t != null && k != null) {
                rawSpanA[i] = (t + k) / 2.0
            }
            rawSpanB[i] = midRange(i, senkouBPeriod)
            val srcIdx = i - displacement
            if (srcIdx >= 0) {
                senkouA[i] = rawSpanA[srcIdx]
                senkouB[i] = rawSpanB[srcIdx]
            }
            val fwdIdx = i + displacement
            if (fwdIdx < n) {
                chikou[i] = candles[fwdIdx].close.toDouble()
            }
        }
        return IchimokuResult(tenkan, kijun, senkouA, senkouB, chikou)
    }

    fun computeKeltnerChannels(
        candles: List<CandleBar>,
        emaPeriod: Int = 20,
        atrPeriod: Int = 10,
        multiplier: Double = 2.0
    ): List<BandPoint?> {
        val n = candles.size
        if (n == 0) return emptyList()
        val closes = candles.map { it.close.toDouble() }
        val mid = PriceFormatterAlgorithm.computeEmaValues(closes, emaPeriod)
        val atr = PriceFormatterAlgorithm.computeAtrValues(candles, atrPeriod)
        return List(n) { i ->
            val m = mid.getOrNull(i)
            val a = atr.getOrNull(i)
            if (m != null && a != null) {
                BandPoint(upper = m + multiplier * a, middle = m, lower = m - multiplier * a)
            } else {
                null
            }
        }
    }

    fun computeDonchianChannels(
        candles: List<CandleBar>,
        period: Int = 20
    ): List<BandPoint?> {
        val n = candles.size
        if (n == 0 || period <= 0) return List(n) { null }
        val out = MutableList<BandPoint?>(n) { null }
        for (i in (period - 1) until n) {
            var hh = Double.NEGATIVE_INFINITY
            var ll = Double.POSITIVE_INFINITY
            for (j in (i - period + 1)..i) {
                val h = candles[j].high.toDouble()
                val l = candles[j].low.toDouble()
                if (h > hh) hh = h
                if (l < ll) ll = l
            }
            out[i] = BandPoint(upper = hh, middle = (hh + ll) / 2.0, lower = ll)
        }
        return out
    }

    fun higherTimeframeFor(timeframe: String): String {
        return when (timeframe.uppercase()) {
            "M1", "M5" -> "M15"
            "M15" -> "H1"
            "M30", "H1" -> "H4"
            "H4" -> "D1"
            else -> "W1"
        }
    }

    /**
     * Strict Non-Lookahead Multi-Timeframe EMA(20):
     * Only exposes the higher-TF EMA value on base bar i once the higher-TF bucket
     * has completely closed (htfBucketCloseMs <= baseBarCloseMs).
     */
    fun computeMtfEma(
        candles: List<CandleBar>,
        currentTimeframe: String = "M15",
        period: Int = 20,
        symbolCode: String = "XAUUSD"
    ): List<Double?> {
        val n = candles.size
        if (n == 0) return emptyList()
        val curTf = currentTimeframe.uppercase()
        val htf = higherTimeframeFor(curTf)
        if (htf == curTf) {
            return PriceFormatterAlgorithm.computeEmaValues(candles.map { it.close.toDouble() }, period)
        }

        val lastBarBounds = UtcTimeAnchorAlgorithm.getSessionBucketBounds(
            candles.last().openTimeUtcMillis,
            curTf,
            symbolCode
        )
        val htfCandles = TimeframeAggregatorAlgorithm.aggregateCandles(
            sourceCandles = candles,
            targetTimeframe = htf,
            nowUtcMillis = lastBarBounds.closeMs,
            sourceTimeframe = curTf,
            symbolCode = symbolCode
        )
        if (htfCandles.isEmpty()) return List(n) { null }

        val htfEma = PriceFormatterAlgorithm.computeEmaValues(
            htfCandles.map { it.close.toDouble() },
            period
        )
        val htfCloseBounds = htfCandles.map {
            UtcTimeAnchorAlgorithm.getSessionBucketBounds(it.openTimeUtcMillis, htf, symbolCode).closeMs
        }

        val out = MutableList<Double?>(n) { null }
        var ptr = -1
        for (i in 0 until n) {
            val barCloseMs = UtcTimeAnchorAlgorithm.getSessionBucketBounds(
                candles[i].openTimeUtcMillis,
                curTf,
                symbolCode
            ).closeMs
            while (ptr + 1 < htfCloseBounds.size && htfCloseBounds[ptr + 1] <= barCloseMs) {
                ptr++
            }
            if (ptr >= 0) {
                out[i] = htfEma.getOrNull(ptr)
            }
        }
        return out
    }

    fun classifyKillzone(openTimeUtcMillis: Long): KillzoneSession? {
        val hour = Instant.ofEpochMilli(openTimeUtcMillis).atOffset(ZoneOffset.UTC).hour
        return classifyKillzoneUtcHour(hour)
    }

    fun classifyKillzoneUtcHour(utcHour: Int): KillzoneSession? {
        val h = ((utcHour % 24) + 24) % 24
        return when {
            h in 13..15 -> KillzoneSession.OVERLAP
            h in 7..15 -> KillzoneSession.LONDON
            h in 13..21 -> KillzoneSession.NEW_YORK
            h in 0..8 -> KillzoneSession.ASIA
            else -> null
        }
    }

    fun computeAdxDmi(
        candles: List<CandleBar>,
        period: Int = 14
    ): List<AdxDmiPoint?> {
        val n = candles.size
        if (n < period * 2 || period <= 0) return List(n) { null }
        val tr = DoubleArray(n)
        val plusDm = DoubleArray(n)
        val minusDm = DoubleArray(n)

        for (i in 1 until n) {
            val hi = candles[i].high.toDouble()
            val lo = candles[i].low.toDouble()
            val prevH = candles[i - 1].high.toDouble()
            val prevL = candles[i - 1].low.toDouble()
            val prevC = candles[i - 1].close.toDouble()
            tr[i] = max(hi - lo, max(abs(hi - prevC), abs(lo - prevC)))
            val up = hi - prevH
            val dn = prevL - lo
            plusDm[i] = if (up > dn && up > 0.0) up else 0.0
            minusDm[i] = if (dn > up && dn > 0.0) dn else 0.0
        }

        var smTr = 0.0
        var smPlus = 0.0
        var smMinus = 0.0
        for (i in 1..period) {
            smTr += tr[i]
            smPlus += plusDm[i]
            smMinus += minusDm[i]
        }

        val out = MutableList<AdxDmiPoint?>(n) { null }
        val dxIdx = ArrayList<Int>()
        val pDis = ArrayList<Double>()
        val mDis = ArrayList<Double>()
        val dxs = ArrayList<Double>()

        for (i in period until n) {
            if (i > period) {
                smTr = smTr - smTr / period + tr[i]
                smPlus = smPlus - smPlus / period + plusDm[i]
                smMinus = smMinus - smMinus / period + minusDm[i]
            }
            val pDi = if (smTr > 0.0) (100.0 * smPlus) / smTr else 0.0
            val mDi = if (smTr > 0.0) (100.0 * smMinus) / smTr else 0.0
            val sumDi = pDi + mDi
            val dx = if (sumDi > 0.0) (100.0 * abs(pDi - mDi)) / sumDi else 0.0
            dxIdx.add(i)
            pDis.add(pDi)
            mDis.add(mDi)
            dxs.add(dx)
        }

        if (dxs.size < period) return out
        var adxSum = 0.0
        for (k in 0 until period) adxSum += dxs[k]
        var prevAdx = adxSum / period
        out[dxIdx[period - 1]] = AdxDmiPoint(prevAdx, pDis[period - 1], mDis[period - 1])
        for (k in period until dxs.size) {
            prevAdx = (prevAdx * (period - 1) + dxs[k]) / period
            out[dxIdx[k]] = AdxDmiPoint(prevAdx, pDis[k], mDis[k])
        }
        return out
    }

    fun computeStochastic(
        candles: List<CandleBar>,
        kPeriod: Int = 14,
        smoothK: Int = 3,
        dPeriod: Int = 3
    ): List<StochPoint?> {
        val n = candles.size
        if (n == 0) return emptyList()
        val rawK = arrayOfNulls<Double>(n)
        for (i in (kPeriod - 1) until n) {
            var hh = Double.NEGATIVE_INFINITY
            var ll = Double.POSITIVE_INFINITY
            for (j in (i - kPeriod + 1)..i) {
                val h = candles[j].high.toDouble()
                val l = candles[j].low.toDouble()
                if (h > hh) hh = h
                if (l < ll) ll = l
            }
            val span = hh - ll
            rawK[i] = if (span > 1e-12) ((candles[i].close.toDouble() - ll) / span) * 100.0 else 50.0
        }

        val slowK = arrayOfNulls<Double>(n)
        for (i in (kPeriod - 1 + smoothK - 1) until n) {
            var sum = 0.0
            var ok = true
            for (j in (i - smoothK + 1)..i) {
                val v = rawK[j]
                if (v == null) {
                    ok = false
                    break
                }
                sum += v
            }
            if (ok) slowK[i] = sum / smoothK
        }

        val out = MutableList<StochPoint?>(n) { null }
        for (i in 0 until n) {
            val kVal = slowK[i] ?: continue
            var dVal: Double? = null
            if (i >= dPeriod - 1) {
                var sum = 0.0
                var ok = true
                for (j in (i - dPeriod + 1)..i) {
                    val v = slowK[j]
                    if (v == null) {
                        ok = false
                        break
                    }
                    sum += v
                }
                if (ok) dVal = sum / dPeriod
            }
            out[i] = StochPoint(k = kVal, d = dVal)
        }
        return out
    }

    fun computeCci(candles: List<CandleBar>, period: Int = 20): List<Double?> {
        val n = candles.size
        if (n < period || period <= 0) return List(n) { null }
        val tp = DoubleArray(n) { i ->
            (candles[i].high.toDouble() + candles[i].low.toDouble() + candles[i].close.toDouble()) / 3.0
        }
        val out = MutableList<Double?>(n) { null }
        for (i in (period - 1) until n) {
            var sum = 0.0
            for (j in (i - period + 1)..i) sum += tp[j]
            val sma = sum / period
            var dev = 0.0
            for (j in (i - period + 1)..i) dev += abs(tp[j] - sma)
            val meanDev = dev / period
            out[i] = if (meanDev > 1e-12) (tp[i] - sma) / (0.015 * meanDev) else 0.0
        }
        return out
    }

    fun computeWilliamsR(candles: List<CandleBar>, period: Int = 14): List<Double?> {
        val n = candles.size
        if (n < period || period <= 0) return List(n) { null }
        val out = MutableList<Double?>(n) { null }
        for (i in (period - 1) until n) {
            var hh = Double.NEGATIVE_INFINITY
            var ll = Double.POSITIVE_INFINITY
            for (j in (i - period + 1)..i) {
                val h = candles[j].high.toDouble()
                val l = candles[j].low.toDouble()
                if (h > hh) hh = h
                if (l < ll) ll = l
            }
            val span = hh - ll
            out[i] = if (span > 1e-12) (-100.0 * (hh - candles[i].close.toDouble())) / span else -50.0
        }
        return out
    }

    fun computeObv(candles: List<CandleBar>): List<Double> {
        val n = candles.size
        if (n == 0) return emptyList()
        val out = MutableList(n) { 0.0 }
        out[0] = candles[0].volume.toDouble()
        for (i in 1 until n) {
            val c = candles[i].close.toDouble()
            val pc = candles[i - 1].close.toDouble()
            val v = candles[i].volume.toDouble()
            out[i] = when {
                c > pc -> out[i - 1] + v
                c < pc -> out[i - 1] - v
                else -> out[i - 1]
            }
        }
        return out
    }

    fun computeCmf(candles: List<CandleBar>, period: Int = 20): List<Double?> {
        val n = candles.size
        if (n < period || period <= 0) return List(n) { null }
        val mfv = DoubleArray(n) { i ->
            val h = candles[i].high.toDouble()
            val l = candles[i].low.toDouble()
            val cl = candles[i].close.toDouble()
            val v = candles[i].volume.toDouble()
            val hl = h - l
            val mult = if (hl > 1e-12) ((cl - l) - (h - cl)) / hl else 0.0
            mult * v
        }
        val out = MutableList<Double?>(n) { null }
        for (i in (period - 1) until n) {
            var sMfv = 0.0
            var sVol = 0.0
            for (j in (i - period + 1)..i) {
                sMfv += mfv[j]
                sVol += candles[j].volume.toDouble()
            }
            out[i] = if (sVol > 1e-12) sMfv / sVol else 0.0
        }
        return out
    }

    fun computeRoc(closes: List<Double>, period: Int = 12): List<Double?> {
        val n = closes.size
        if (n <= period || period <= 0) return List(n) { null }
        val out = MutableList<Double?>(n) { null }
        for (i in period until n) {
            val prev = closes[i - period]
            out[i] = if (abs(prev) > 1e-12) ((closes[i] - prev) / prev) * 100.0 else 0.0
        }
        return out
    }

    data class PivotPointsResult(
        val variant: String = "STANDARD",
        val p: Double,
        val r1: Double,
        val r2: Double,
        val r3: Double? = null,
        val r4: Double? = null,
        val s1: Double,
        val s2: Double,
        val s3: Double? = null,
        val s4: Double? = null
    )

    /**
     * Multi-Variant Pivot Points (Standard, Fibonacci, Camarilla, Woodie) computed from prior session HLC and current session Open (IND-01).
     */
    fun computePivotPoints(
        candles: List<CandleBar>,
        timeframe: String = "M15",
        symbolCode: String = "XAUUSD",
        pivotType: String = "STANDARD"
    ): PivotPointsResult? {
        if (candles.size < 2) return null
        val tf = timeframe.uppercase()
        val rawVariant = pivotType.trim().uppercase()
        val variant = if (rawVariant in setOf("STANDARD", "FIBONACCI", "CAMARILLA", "WOODIE")) rawVariant else "STANDARD"
        var high = Double.NEGATIVE_INFINITY
        var low = Double.POSITIVE_INFINITY
        var close = candles.last().close.toDouble()
        var currOpen = candles.last().open.toDouble()

        if (tf == "D1" || tf == "W1") {
            val prevBar = candles[candles.size - 2]
            val currBar = candles.last()
            high = prevBar.high.toDouble()
            low = prevBar.low.toDouble()
            close = prevBar.close.toDouble()
            currOpen = currBar.open.toDouble()
        } else {
            val lastDayKey = UtcTimeAnchorAlgorithm.getSessionDayKey(candles.last().openTimeUtcMillis, symbolCode)
            var prevDayKey: String? = null
            for (i in candles.lastIndex downTo 0) {
                val dk = UtcTimeAnchorAlgorithm.getSessionDayKey(candles[i].openTimeUtcMillis, symbolCode)
                if (dk == lastDayKey) {
                    currOpen = candles[i].open.toDouble()
                } else {
                    if (prevDayKey == null) {
                        prevDayKey = dk
                        close = candles[i].close.toDouble()
                    }
                    if (dk == prevDayKey) {
                        high = max(high, candles[i].high.toDouble())
                        low = min(low, candles[i].low.toDouble())
                    } else {
                        break
                    }
                }
            }
            if (!high.isFinite() || !low.isFinite() || high <= 0.0) {
                val winStart = max(0, candles.size - 25)
                val winEnd = max(1, candles.size - 1)
                for (i in winStart until winEnd) {
                    high = max(high, candles[i].high.toDouble())
                    low = min(low, candles[i].low.toDouble())
                    close = candles[i].close.toDouble()
                }
                currOpen = candles[winEnd].open.toDouble()
            }
        }

        if (!high.isFinite() || !low.isFinite() || high < low) return null
        val range = high - low

        return when (variant) {
            "FIBONACCI" -> {
                val p = (high + low + close) / 3.0
                PivotPointsResult(
                    variant = variant,
                    p = p,
                    r1 = p + 0.382 * range,
                    r2 = p + 0.618 * range,
                    r3 = p + 1.0 * range,
                    r4 = null,
                    s1 = p - 0.382 * range,
                    s2 = p - 0.618 * range,
                    s3 = p - 1.0 * range,
                    s4 = null
                )
            }
            "CAMARILLA" -> {
                val p = (high + low + close) / 3.0
                PivotPointsResult(
                    variant = variant,
                    p = p,
                    r1 = close + range * 1.1 / 12.0,
                    r2 = close + range * 1.1 / 6.0,
                    r3 = close + range * 1.1 / 4.0,
                    r4 = close + range * 1.1 / 2.0,
                    s1 = close - range * 1.1 / 12.0,
                    s2 = close - range * 1.1 / 6.0,
                    s3 = close - range * 1.1 / 4.0,
                    s4 = close - range * 1.1 / 2.0
                )
            }
            "WOODIE" -> {
                val p = (high + low + 2.0 * currOpen) / 4.0
                PivotPointsResult(
                    variant = variant,
                    p = p,
                    r1 = 2.0 * p - low,
                    r2 = p + range,
                    r3 = high + 2.0 * (p - low),
                    r4 = null,
                    s1 = 2.0 * p - high,
                    s2 = p - range,
                    s3 = low - 2.0 * (high - p),
                    s4 = null
                )
            }
            else -> {
                val p = (high + low + close) / 3.0
                PivotPointsResult(
                    variant = "STANDARD",
                    p = p,
                    r1 = 2.0 * p - low,
                    r2 = p + range,
                    r3 = high + 2.0 * (p - low),
                    r4 = null,
                    s1 = 2.0 * p - high,
                    s2 = p - range,
                    s3 = low - 2.0 * (high - p),
                    s4 = null
                )
            }
        }
    }

    data class MsbEvent(
        val direction: Int, // 1 = Bullish MSB, -1 = Bearish MSB
        val pivotIndex: Int,
        val breakIndex: Int,
        val price: Double,
        val zScore: Double
    )

    data class OrderBlockZone(
        val direction: Int, // 1 = Bullish OB, -1 = Bearish OB
        val startIndex: Int,
        val breakIndex: Int,
        val endIndex: Int,
        val top: Double,
        val bottom: Double,
        val mid: Double,
        val score: Int,
        val isHighProb: Boolean,
        val zScore: Double,
        val isMitigated: Boolean,
        val mitigatedIndex: Int?,
        val tested: Boolean,
        val respected: Boolean,
        val touchCount: Int
    )

    data class SessionRangeBox(
        val session: String, // SYDNEY, TOKYO, LONDON, NEW_YORK
        val label: String,
        val startIndex: Int,
        val endIndex: Int,
        val high: Double,
        val low: Double
    )

    data class MsbObDashboardStats(
        val reliabilityPct: Int = 0,
        val hpReliabilityPct: Int = 0,
        val totalObs: Int = 0,
        val activeObs: Int = 0,
        val activeHpObs: Int = 0,
        val activeBullHpObs: Int = 0,
        val activeBearHpObs: Int = 0,
        val totalHpObs: Int = 0,
        val msbCount: Int = 0,
        val avgScore: Int = 0,
        val lastZScore: Double = 0.0,
        val zScoreThreshold: Double = 0.5
    )

    data class MsbObToolkitResult(
        val msbs: List<MsbEvent> = emptyList(),
        val orderBlocks: List<OrderBlockZone> = emptyList(),
        val sessions: List<SessionRangeBox> = emptyList(),
        val dashboard: MsbObDashboardStats = MsbObDashboardStats()
    )

    /**
     * Market Structure Break & OB Probability Toolkit [LuxAlgo-inspired]:
     * Exact Web/Android parity with TechnicalIndicators.computeMsbObToolkit().
     */
    fun computeMsbObToolkit(
        candles: List<CandleBar>,
        pivotLookback: Int = 7,
        zScoreWindow: Int = 50,
        zScoreThreshold: Double = 0.5,
        hpThreshold: Int = 80,
        maxTotalObs: Int = 18,
        timeframe: String = "M15"
    ): MsbObToolkitResult {
        val n = candles.size
        if (n < 15) return MsbObToolkitResult()

        val lookback = pivotLookback.coerceIn(3, 20)
        val zWin = zScoreWindow.coerceIn(10, 100)
        val zThresh = zScoreThreshold.coerceIn(0.0, 3.0)
        val hpThresh = hpThreshold.coerceIn(50, 95)
        val maxObs = maxTotalObs.coerceIn(4, 30)
        val tf = timeframe.trim().uppercase()

        val atrSeries = PriceFormatterAlgorithm.computeAtrValues(candles, 14)
        var rangeSum = 0.0
        for (c in candles) {
            rangeSum += max(0.0, c.high.toDouble() - c.low.toDouble())
        }
        val fallbackAtr = rangeSum / max(1, n)

        // 1. Rolling Momentum Z-Score
        val changes = DoubleArray(n)
        for (i in 1 until n) {
            changes[i] = candles[i].close.toDouble() - candles[i - 1].close.toDouble()
        }
        val momZ = DoubleArray(n)
        for (i in 1 until n) {
            val winStart = max(1, i - zWin + 1)
            val count = i - winStart + 1
            if (count < 5) {
                momZ[i] = 0.0
                continue
            }
            var sum = 0.0
            for (j in winStart..i) sum += changes[j]
            val mean = sum / count
            var sq = 0.0
            for (j in winStart..i) {
                val d = changes[j] - mean
                sq += d * d
            }
            val stdev = kotlin.math.sqrt(sq / count)
            momZ[i] = if (stdev > 1e-12) (changes[i] - mean) / stdev else 0.0
        }

        // Rolling 20-bar average volume
        val avgVol = DoubleArray(n)
        var volSum = 0.0
        val volWin = 20
        for (i in 0 until n) {
            val v = max(0.0, candles[i].volume.toDouble())
            volSum += v
            if (i >= volWin) {
                volSum -= max(0.0, candles[i - volWin].volume.toDouble())
            }
            avgVol[i] = volSum / min(i + 1, volWin)
        }

        // 2. Non-lookahead Swing Highs & Swing Lows
        data class MutablePivot(val index: Int, val price: Double, var broken: Boolean = false)
        val swingHighs = mutableListOf<MutablePivot>()
        val swingLows = mutableListOf<MutablePivot>()

        for (p in lookback until (n - lookback)) {
            val hi = candles[p].high.toDouble()
            val lo = candles[p].low.toDouble()
            var isHigh = true
            var isLow = true
            for (j in (p - lookback)..(p + lookback)) {
                if (j == p) continue
                val jh = candles[j].high.toDouble()
                val jl = candles[j].low.toDouble()
                if (j < p) {
                    if (jh > hi) isHigh = false
                    if (jl < lo) isLow = false
                } else {
                    if (jh >= hi) isHigh = false
                    if (jl <= lo) isLow = false
                }
                if (!isHigh && !isLow) break
            }
            if (isHigh) swingHighs.add(MutablePivot(p, hi))
            if (isLow) swingLows.add(MutablePivot(p, lo))
        }

        fun clamp01(v: Double): Double = v.coerceIn(0.0, 1.0)
        fun round2(v: Double): Double = kotlin.math.round(v * 100.0) / 100.0

        fun scoreOrderBlock(breakIdx: Int, dir: Int, zVal: Double): Int {
            val bar = candles[breakIdx]
            val o = bar.open.toDouble()
            val h = bar.high.toDouble()
            val l = bar.low.toDouble()
            val c = bar.close.toDouble()
            val vol = max(0.0, bar.volume.toDouble())
            val localAtr = max(atrSeries.getOrNull(breakIdx) ?: fallbackAtr, 1e-9)

            val zNorm = clamp01((abs(zVal) - 0.3) / 2.2)
            val hasVol = avgVol[breakIdx] > 1e-9 && vol > 0.0
            val volNorm = if (hasVol) {
                val volRatio = vol / avgVol[breakIdx]
                clamp01((volRatio - 0.6) / 1.9)
            } else {
                val bodyRatio = abs(c - o) / localAtr
                clamp01((bodyRatio - 0.4) / 1.8)
            }
            val range = max(0.0, h - l)
            val rangeRatio = range / localAtr
            val closeConviction = if (range > 1e-12) {
                if (dir == 1) (c - l) / range else (h - c) / range
            } else {
                0.5
            }
            val dispNorm = clamp01(0.6 * clamp01((rangeRatio - 0.5) / 1.8) + 0.4 * clamp01(closeConviction))
            val raw = kotlin.math.round(20.0 + 40.0 * zNorm + 22.0 * volNorm + 18.0 * dispNorm).toInt()
            return raw.coerceIn(10, 99)
        }

        fun findOriginCandle(breakIdx: Int, pivotIdx: Int, dir: Int): Int {
            val searchStart = max(0, max(pivotIdx, breakIdx - 15))
            for (k in (breakIdx - 1) downTo searchStart) {
                val o = candles[k].open.toDouble()
                val c = candles[k].close.toDouble()
                if (dir == 1 && c < o) return k
                if (dir == -1 && c > o) return k
            }
            val fbStart = max(0, breakIdx - 8)
            var bestIdx = max(0, breakIdx - 1)
            for (k in fbStart until breakIdx) {
                if (dir == 1 && candles[k].low.toDouble() < candles[bestIdx].low.toDouble()) {
                    bestIdx = k
                }
                if (dir == -1 && candles[k].high.toDouble() > candles[bestIdx].high.toDouble()) {
                    bestIdx = k
                }
            }
            return bestIdx
        }

        // 3. Detect Z-Score Gated MSBs & Extract Order Blocks
        data class MutableOb(
            val direction: Int,
            val startIndex: Int,
            val breakIndex: Int,
            var endIndex: Int,
            val top: Double,
            val bottom: Double,
            val mid: Double,
            val score: Int,
            val isHighProb: Boolean,
            val zScore: Double,
            var isMitigated: Boolean = false,
            var mitigatedIndex: Int? = null,
            var tested: Boolean = false,
            var respected: Boolean = false,
            var touchCount: Int = 0
        )

        val msbs = mutableListOf<MsbEvent>()
        val rawObs = mutableListOf<MutableOb>()
        var activeHigh: MutablePivot? = null
        var activeLow: MutablePivot? = null
        var shPtr = 0
        var slPtr = 0

        for (i in 0 until n) {
            while (shPtr < swingHighs.size && swingHighs[shPtr].index + lookback <= i) {
                activeHigh = swingHighs[shPtr].copy()
                shPtr++
            }
            while (slPtr < swingLows.size && swingLows[slPtr].index + lookback <= i) {
                activeLow = swingLows[slPtr].copy()
                slPtr++
            }

            val close = candles[i].close.toDouble()
            val z = momZ[i]

            val ah = activeHigh
            if (ah != null && !ah.broken && close > ah.price) {
                ah.broken = true
                if (z >= zThresh) {
                    val rz = round2(z)
                    msbs.add(MsbEvent(1, ah.index, i, ah.price, rz))
                    val obIdx = findOriginCandle(i, ah.index, 1)
                    val obBar = candles[obIdx]
                    val top = obBar.high.toDouble()
                    val bottom = obBar.low.toDouble()
                    val score = scoreOrderBlock(i, 1, z)
                    rawObs.add(
                        MutableOb(
                            direction = 1,
                            startIndex = obIdx,
                            breakIndex = i,
                            endIndex = n - 1,
                            top = top,
                            bottom = bottom,
                            mid = (top + bottom) / 2.0,
                            score = score,
                            isHighProb = score >= hpThresh,
                            zScore = rz
                        )
                    )
                }
            }

            val al = activeLow
            if (al != null && !al.broken && close < al.price) {
                al.broken = true
                if (z <= -zThresh) {
                    val rz = round2(z)
                    msbs.add(MsbEvent(-1, al.index, i, al.price, rz))
                    val obIdx = findOriginCandle(i, al.index, -1)
                    val obBar = candles[obIdx]
                    val top = obBar.high.toDouble()
                    val bottom = obBar.low.toDouble()
                    val score = scoreOrderBlock(i, -1, z)
                    rawObs.add(
                        MutableOb(
                            direction = -1,
                            startIndex = obIdx,
                            breakIndex = i,
                            endIndex = n - 1,
                            top = top,
                            bottom = bottom,
                            mid = (top + bottom) / 2.0,
                            score = score,
                            isHighProb = score >= hpThresh,
                            zScore = rz
                        )
                    )
                }
            }
        }

        // 4. Evaluate OB Retests, Respect & Mitigation
        for (ob in rawObs) {
            for (m in (ob.breakIndex + 1) until n) {
                val hi = candles[m].high.toDouble()
                val lo = candles[m].low.toDouble()
                val cl = candles[m].close.toDouble()

                if (ob.direction == 1) {
                    if (cl < ob.bottom) {
                        ob.isMitigated = true
                        ob.mitigatedIndex = m
                        ob.endIndex = m
                        break
                    }
                    if (lo <= ob.top) {
                        ob.tested = true
                        ob.touchCount++
                        if (cl >= ob.mid) ob.respected = true
                    } else if (ob.tested && cl > ob.top) {
                        ob.respected = true
                    }
                } else {
                    if (cl > ob.top) {
                        ob.isMitigated = true
                        ob.mitigatedIndex = m
                        ob.endIndex = m
                        break
                    }
                    if (hi >= ob.bottom) {
                        ob.tested = true
                        ob.touchCount++
                        if (cl <= ob.mid) ob.respected = true
                    } else if (ob.tested && cl < ob.bottom) {
                        ob.respected = true
                    }
                }
            }
        }

        // 5. Reliability & HP-OB Dashboard Metrics
        val totalObs = rawObs.size
        val activeObs = rawObs.count { !it.isMitigated }
        val activeHpList = rawObs.filter { !it.isMitigated && it.isHighProb }
        val activeHpObs = activeHpList.size
        val activeBullHpObs = activeHpList.count { it.direction == 1 }
        val activeBearHpObs = activeHpList.count { it.direction == -1 }
        val totalHpObs = rawObs.count { it.isHighProb }

        val resolvedObs = rawObs.filter { it.respected || it.isMitigated }
        val respectedObs = resolvedObs.count { it.respected }
        val reliabilityPct = if (resolvedObs.isNotEmpty()) {
            kotlin.math.round((respectedObs.toDouble() / resolvedObs.size) * 100.0).toInt()
        } else if (totalObs > 0) 100 else 0

        val resolvedHp = rawObs.filter { it.isHighProb && (it.respected || it.isMitigated) }
        val respectedHp = resolvedHp.count { it.respected }
        val hpReliabilityPct = if (resolvedHp.isNotEmpty()) {
            kotlin.math.round((respectedHp.toDouble() / resolvedHp.size) * 100.0).toInt()
        } else if (totalHpObs > 0) 100 else 0

        val avgScore = if (totalObs > 0) {
            kotlin.math.round(rawObs.sumOf { it.score }.toDouble() / totalObs).toInt()
        } else 0

        // 6. Intraday UTC Trading Session Ranges (Sydney, Tokyo, London, New York)
        val sessions = mutableListOf<SessionRangeBox>()
        val isIntraday = tf !in setOf("D1", "W1", "MN1")
        if (isIntraday) {
            data class SessionDef(val key: String, val label: String, val startH: Int, val endH: Int, val wraps: Boolean)
            data class MutableSessionBox(
                val session: String,
                val label: String,
                val dayKey: String,
                val startIndex: Int,
                var endIndex: Int,
                var high: Double,
                var low: Double
            )
            val defs = listOf(
                SessionDef("SYDNEY", "Sydney", 22, 7, true),
                SessionDef("TOKYO", "Tokyo", 0, 9, false),
                SessionDef("LONDON", "London", 7, 16, false),
                SessionDef("NEW_YORK", "New York", 13, 22, false)
            )
            for (def in defs) {
                val boxes = mutableListOf<MutableSessionBox>()
                var cur: MutableSessionBox? = null
                for (i in 0 until n) {
                    val ms = candles[i].openTimeUtcMillis
                    if (ms <= 0L) continue
                    val zdt = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC)
                    val h = zdt.hour
                    val inWindow = if (def.wraps) (h >= def.startH || h < def.endH) else (h >= def.startH && h < def.endH)
                    if (!inWindow) {
                        if (cur != null) {
                            boxes.add(cur)
                            cur = null
                        }
                        continue
                    }
                    val anchorZdt = if (def.wraps && h < def.endH) {
                        Instant.ofEpochMilli(ms - 86_400_000L).atZone(ZoneOffset.UTC)
                    } else {
                        zdt
                    }
                    val dayKey = "${anchorZdt.year}-${anchorZdt.monthValue}-${anchorZdt.dayOfMonth}"
                    val hi = candles[i].high.toDouble()
                    val lo = candles[i].low.toDouble()
                    if (cur == null || cur.dayKey != dayKey) {
                        if (cur != null) boxes.add(cur)
                        cur = MutableSessionBox(def.key, def.label, dayKey, i, i, hi, lo)
                    } else {
                        cur.endIndex = i
                        if (hi > cur.high) cur.high = hi
                        if (lo < cur.low) cur.low = lo
                    }
                }
                if (cur != null) boxes.add(cur)
                for (b in boxes.takeLast(3)) {
                    if (b.endIndex >= b.startIndex && b.high > b.low) {
                        sessions.add(
                            SessionRangeBox(
                                session = b.session,
                                label = b.label,
                                startIndex = b.startIndex,
                                endIndex = b.endIndex,
                                high = b.high,
                                low = b.low
                            )
                        )
                    }
                }
            }
        }

        val finalObs = rawObs.takeLast(maxObs).map { o ->
            OrderBlockZone(
                direction = o.direction,
                startIndex = o.startIndex,
                breakIndex = o.breakIndex,
                endIndex = o.endIndex,
                top = o.top,
                bottom = o.bottom,
                mid = o.mid,
                score = o.score,
                isHighProb = o.isHighProb,
                zScore = o.zScore,
                isMitigated = o.isMitigated,
                mitigatedIndex = o.mitigatedIndex,
                tested = o.tested,
                respected = o.respected,
                touchCount = o.touchCount
            )
        }

        return MsbObToolkitResult(
            msbs = msbs.takeLast(24),
            orderBlocks = finalObs,
            sessions = sessions,
            dashboard = MsbObDashboardStats(
                reliabilityPct = reliabilityPct,
                hpReliabilityPct = hpReliabilityPct,
                totalObs = totalObs,
                activeObs = activeObs,
                activeHpObs = activeHpObs,
                activeBullHpObs = activeBullHpObs,
                activeBearHpObs = activeBearHpObs,
                totalHpObs = totalHpObs,
                msbCount = msbs.size,
                avgScore = avgScore,
                lastZScore = round2(momZ[n - 1]),
                zScoreThreshold = zThresh
            )
        )
    }
}
