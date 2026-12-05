package es.manico.chartintelligence.ui.components

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import es.manico.chartintelligence.algorithms.AdxDmiPoint
import es.manico.chartintelligence.algorithms.BandPoint
import es.manico.chartintelligence.algorithms.IchimokuResult
import es.manico.chartintelligence.algorithms.KillzoneSession
import es.manico.chartintelligence.algorithms.Phase2IndicatorsAlgorithm
import es.manico.chartintelligence.algorithms.PsarPoint
import es.manico.chartintelligence.algorithms.StochPoint
import es.manico.chartintelligence.data.model.CandleBar
import es.manico.chartintelligence.data.model.ChartPreferences
import es.manico.chartintelligence.data.model.ChartTabState
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Modular Compose Canvas renderers for Phase 2 Indicators (§2.2) and Killzones (§2.3).
 */
object Phase2IndicatorRenderer {

    fun drawKillzonesOverlay(
        scope: DrawScope,
        visibleSlice: List<CandleBar>,
        timeframe: String,
        slotW: Float,
        pricePaneH: Float,
        preferences: ChartPreferences
    ) {
        val tfUpper = timeframe.uppercase()
        if (tfUpper == "D1" || tfUpper == "W1") return
        with(scope) {
            visibleSlice.forEachIndexed { idx, candle ->
                val kz = Phase2IndicatorsAlgorithm.classifyKillzone(candle.openTimeUtcMillis) ?: return@forEachIndexed
                val fillColor = when (kz) {
                    KillzoneSession.OVERLAP -> preferences.killzonesColor.copy(alpha = 0.11f)
                    KillzoneSession.LONDON -> preferences.maFamilyBaseColor.copy(alpha = 0.065f)
                    KillzoneSession.NEW_YORK -> preferences.levelsFamilyBaseColor.copy(alpha = 0.065f)
                    KillzoneSession.ASIA -> preferences.trendFamilyBaseColor.copy(alpha = 0.055f)
                }
                drawRect(
                    color = fillColor,
                    topLeft = Offset(idx * slotW, 0f),
                    size = Size(slotW + 0.5f, pricePaneH)
                )
            }
        }
    }

    fun drawBandOverlay(
        scope: DrawScope,
        visibleBands: List<BandPoint?>,
        slotW: Float,
        priceToY: (Double) -> Float,
        lineColor: Color,
        fillAlpha: Float,
        dashEffect: PathEffect
    ) {
        if (visibleBands.isEmpty()) return
        with(scope) {
            val upperPath = Path()
            val lowerPath = Path()
            val midPath = Path()
            val fillPath = Path()
            var firstIdx = -1
            var count = 0
            visibleBands.forEachIndexed { idx, band ->
                if (band != null) {
                    val x = (idx + 0.5f) * slotW
                    val uY = priceToY(band.upper)
                    val lY = priceToY(band.lower)
                    val mY = priceToY(band.middle)
                    if (firstIdx == -1) {
                        firstIdx = idx
                        upperPath.moveTo(x, uY)
                        lowerPath.moveTo(x, lY)
                        midPath.moveTo(x, mY)
                        fillPath.moveTo(x, uY)
                    } else {
                        upperPath.lineTo(x, uY)
                        lowerPath.lineTo(x, lY)
                        midPath.lineTo(x, mY)
                        fillPath.lineTo(x, uY)
                    }
                    count++
                }
            }
            if (count >= 2) {
                if (fillAlpha > 0f) {
                    for (idx in visibleBands.lastIndex downTo firstIdx) {
                        val band = visibleBands[idx] ?: continue
                        val x = (idx + 0.5f) * slotW
                        fillPath.lineTo(x, priceToY(band.lower))
                    }
                    fillPath.close()
                    drawPath(path = fillPath, color = lineColor.copy(alpha = fillAlpha))
                }
                drawPath(path = upperPath, color = lineColor.copy(alpha = 0.85f), style = Stroke(width = 1.4f))
                drawPath(path = lowerPath, color = lineColor.copy(alpha = 0.85f), style = Stroke(width = 1.4f))
                drawPath(
                    path = midPath,
                    color = lineColor.copy(alpha = 0.7f),
                    style = Stroke(width = 1.2f, pathEffect = dashEffect)
                )
            }
        }
    }

    fun drawIchimokuOverlay(
        scope: DrawScope,
        ichimoku: IchimokuResult,
        startIndex: Int,
        visibleCount: Int,
        slotW: Float,
        priceToY: (Double) -> Float,
        dashEffect: PathEffect,
        preferences: ChartPreferences
    ) {
        if (visibleCount <= 0) return
        val tenkanCol = preferences.ichimokuTenkanColor
        val kijunCol = preferences.ichimokuKijunColor
        val cloudCol = preferences.ichimokuCloudColor
        val chikouCol = preferences.ichimokuChikouColor
        with(scope) {
            for (idx in 1 until visibleCount) {
                val gPrev = startIndex + idx - 1
                val gCur = startIndex + idx
                val a0 = ichimoku.senkouA.getOrNull(gPrev)
                val b0 = ichimoku.senkouB.getOrNull(gPrev)
                val a1 = ichimoku.senkouA.getOrNull(gCur)
                val b1 = ichimoku.senkouB.getOrNull(gCur)
                if (a0 != null && b0 != null && a1 != null && b1 != null) {
                    val x0 = (idx - 0.5f) * slotW
                    val x1 = (idx + 0.5f) * slotW
                    val cloudPath = Path().apply {
                        moveTo(x0, priceToY(a0))
                        lineTo(x1, priceToY(a1))
                        lineTo(x1, priceToY(b1))
                        lineTo(x0, priceToY(b0))
                        close()
                    }
                    val fillColor = if (a1 >= b1) cloudCol.copy(alpha = 0.14f)
                    else Color(0xFFEF5350).copy(alpha = 0.14f)
                    drawPath(path = cloudPath, color = fillColor)
                }
            }

            fun drawSub(series: List<Double?>, color: Color, width: Float, dashed: Boolean = false) {
                val p = Path()
                var started = false
                for (idx in 0 until visibleCount) {
                    val v = series.getOrNull(startIndex + idx) ?: continue
                    val x = (idx + 0.5f) * slotW
                    val y = priceToY(v)
                    if (!started) {
                        p.moveTo(x, y)
                        started = true
                    } else {
                        p.lineTo(x, y)
                    }
                }
                if (started) {
                    drawPath(
                        path = p,
                        color = color,
                        style = Stroke(width = width, pathEffect = if (dashed) dashEffect else null)
                    )
                }
            }

            drawSub(ichimoku.tenkan, tenkanCol, 1.4f)
            drawSub(ichimoku.kijun, kijunCol, 1.5f)
            drawSub(ichimoku.senkouA, cloudCol.copy(alpha = 0.85f), 1.2f)
            drawSub(ichimoku.senkouB, Color(0xFFEF5350).copy(alpha = 0.80f), 1.2f)
            drawSub(ichimoku.chikou, chikouCol.copy(alpha = 0.78f), 1.2f, dashed = true)
        }
    }

    fun drawPsarDots(
        scope: DrawScope,
        visiblePsar: List<PsarPoint?>,
        slotW: Float,
        priceToY: (Double) -> Float,
        preferences: ChartPreferences
    ) {
        with(scope) {
            val dotR = (slotW * 0.22f).coerceIn(2.0f, 4.2f)
            visiblePsar.forEachIndexed { idx, pt ->
                if (pt != null) {
                    drawCircle(
                        color = if (pt.isUp) preferences.psarColor else Color(0xFFEF5350),
                        radius = dotR,
                        center = Offset((idx + 0.5f) * slotW, priceToY(pt.sar))
                    )
                }
            }
        }
    }

    fun drawPhase2OscillatorPanes(
        scope: DrawScope,
        tab: ChartTabState,
        preferences: ChartPreferences,
        startSubPaneTop: Float,
        oscPaneH: Float,
        canvasW: Float,
        slotW: Float,
        bodyW: Float,
        borderColor: Color,
        gridColor: Color,
        dashEffect: PathEffect,
        bullColor: Color,
        bearColor: Color,
        visibleAdx: List<AdxDmiPoint?>,
        visibleStoch: List<StochPoint?>,
        visibleCci: List<Double?>,
        visibleWillR: List<Double?>,
        visibleObv: List<Double>,
        visibleCmf: List<Double?>,
        visibleRoc: List<Double?>
    ) {
        if (oscPaneH <= 8f) return
        var curTop = startSubPaneTop

        fun drawBorder(top: Float) {
            scope.drawLine(
                color = borderColor,
                start = Offset(0f, top),
                end = Offset(canvasW, top),
                strokeWidth = 1.2f
            )
        }

        fun drawSimpleLine(series: List<Double?>, color: Color, yMapper: (Double) -> Float, width: Float = 1.7f) {
            val path = Path()
            var started = false
            series.forEachIndexed { idx, v ->
                if (v != null) {
                    val x = (idx + 0.5f) * slotW
                    val y = yMapper(v)
                    if (!started) {
                        path.moveTo(x, y)
                        started = true
                    } else {
                        path.lineTo(x, y)
                    }
                }
            }
            if (started) {
                scope.drawPath(path = path, color = color, style = Stroke(width = width))
            }
        }

        fun drawAutoScaledLine(series: List<Double?>, color: Color, top: Float) {
            val valid = series.filterNotNull()
            if (valid.isEmpty()) return
            val minV = valid.minOrNull() ?: 0.0
            val maxV = valid.maxOrNull() ?: 1.0
            val span = (maxV - minV).coerceAtLeast(1e-6)
            drawSimpleLine(series, color, { v ->
                val norm = ((v - minV) / span).toFloat().coerceIn(0f, 1f)
                top + oscPaneH - 3f - norm * (oscPaneH - 6f).coerceAtLeast(2f)
            })
        }

        // 1. ADX / DMI (14)
        if (tab.showAdx14) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            fun toY(v: Double): Float {
                val c = v.coerceIn(0.0, 100.0).toFloat()
                return pTop + 3f + (1f - c / 100f) * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val y25 = toY(25.0)
            scope.drawLine(gridColor, Offset(0f, y25), Offset(canvasW, y25), strokeWidth = 1f, pathEffect = dashEffect)
            drawSimpleLine(visibleAdx.map { it?.plusDi }, preferences.adxPlusDiColor, ::toY, 1.3f)
            drawSimpleLine(visibleAdx.map { it?.minusDi }, preferences.adxMinusDiColor, ::toY, 1.3f)
            drawSimpleLine(visibleAdx.map { it?.adx }, preferences.adx14Color, ::toY, 1.9f)
        }

        // 2. Stochastic (14, 3, 3)
        if (tab.showStoch14) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            fun toY(v: Double): Float {
                val c = v.coerceIn(0.0, 100.0).toFloat()
                return pTop + 3f + (1f - c / 100f) * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val y80 = toY(80.0)
            val y20 = toY(20.0)
            scope.drawLine(gridColor, Offset(0f, y80), Offset(canvasW, y80), strokeWidth = 1f, pathEffect = dashEffect)
            scope.drawLine(gridColor, Offset(0f, y20), Offset(canvasW, y20), strokeWidth = 1f, pathEffect = dashEffect)
            drawSimpleLine(visibleStoch.map { it?.k }, preferences.stoch14Color, ::toY, 1.7f)
            drawSimpleLine(visibleStoch.map { it?.d }, preferences.stochDColor, ::toY, 1.4f)
        }

        // 3. CCI (20)
        if (tab.showCci20) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            val maxAbs = max(150.0, visibleCci.filterNotNull().maxOfOrNull { abs(it) } ?: 150.0)
            fun toY(v: Double): Float {
                val norm = (0.5 - v.coerceIn(-maxAbs, maxAbs) / (2.0 * maxAbs)).toFloat()
                return pTop + 3f + norm * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val y100 = toY(100.0)
            val yN100 = toY(-100.0)
            scope.drawLine(gridColor, Offset(0f, y100), Offset(canvasW, y100), strokeWidth = 1f, pathEffect = dashEffect)
            scope.drawLine(gridColor, Offset(0f, yN100), Offset(canvasW, yN100), strokeWidth = 1f, pathEffect = dashEffect)
            drawSimpleLine(visibleCci, preferences.cci20Color, ::toY, 1.7f)
        }

        // 4. Williams %R (14)
        if (tab.showWillR14) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            fun toY(v: Double): Float {
                val c = (-v).coerceIn(0.0, 100.0).toFloat() / 100f
                return pTop + 3f + c * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val y20 = toY(-20.0)
            val y80 = toY(-80.0)
            scope.drawLine(gridColor, Offset(0f, y20), Offset(canvasW, y20), strokeWidth = 1f, pathEffect = dashEffect)
            scope.drawLine(gridColor, Offset(0f, y80), Offset(canvasW, y80), strokeWidth = 1f, pathEffect = dashEffect)
            drawSimpleLine(visibleWillR, preferences.willr14Color, ::toY, 1.7f)
        }

        // 5. OBV
        if (tab.showObv) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            drawAutoScaledLine(visibleObv.map { it }, preferences.obvColor, pTop)
        }

        // 6. CMF (20)
        if (tab.showCmf20) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            val maxAbs = 0.5
            fun toY(v: Double): Float {
                val norm = (0.5 - v.coerceIn(-maxAbs, maxAbs) / (2.0 * maxAbs)).toFloat()
                return pTop + 3f + norm * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val zeroY = toY(0.0)
            scope.drawLine(gridColor, Offset(0f, zeroY), Offset(canvasW, zeroY), strokeWidth = 1f, pathEffect = dashEffect)
            visibleCmf.forEachIndexed { idx, v ->
                if (v != null) {
                    val x = (idx + 0.5f) * slotW
                    val y = toY(v)
                    scope.drawRect(
                        color = if (v >= 0.0) bullColor.copy(alpha = 0.48f) else bearColor.copy(alpha = 0.48f),
                        topLeft = Offset(x - bodyW / 2f, min(zeroY, y)),
                        size = Size(bodyW, abs(y - zeroY).coerceAtLeast(1.5f))
                    )
                }
            }
            drawSimpleLine(visibleCmf, preferences.cmf20Color, ::toY, 1.5f)
        }

        // 7. ROC (12)
        if (tab.showRoc12) {
            val pTop = curTop
            curTop += oscPaneH
            drawBorder(pTop)
            val maxAbs = max(1.0, visibleRoc.filterNotNull().maxOfOrNull { abs(it) } ?: 1.0)
            fun toY(v: Double): Float {
                val norm = (0.5 - v.coerceIn(-maxAbs, maxAbs) / (2.0 * maxAbs)).toFloat()
                return pTop + 3f + norm * (oscPaneH - 6f).coerceAtLeast(2f)
            }
            val zeroY = toY(0.0)
            scope.drawLine(gridColor, Offset(0f, zeroY), Offset(canvasW, zeroY), strokeWidth = 1f, pathEffect = dashEffect)
            drawSimpleLine(visibleRoc, preferences.roc12Color, ::toY, 1.7f)
        }
    }

    enum class HudCorner {
        TOP_END,
        BOTTOM_END,
        TOP_START,
        BOTTOM_START
    }

    data class HudPlacementDecision(
        val corner: HudCorner,
        val rectPx: Rect,
        val endPaddingPx: Float
    )

    fun computeRightWhitespaceSlots(
        visibleCount: Int,
        requestedVisibleCount: Int,
        totalCandles: Int,
        scrollOffsetFromRight: Int,
        hasRightOverlays: Boolean
    ): Pair<Int, Int> {
        val safeVis = max(1, visibleCount)
        val safeReq = max(12, requestedVisibleCount)
        val rightMarginSlots = if (scrollOffsetFromRight == 0) {
            val ratio = if (hasRightOverlays) 0.19f else 0.14f
            val minSlots = if (hasRightOverlays) 7 else 5
            (max(12, safeVis) * ratio).toInt().coerceIn(minSlots, 40)
        } else {
            0
        }
        val baseSlots = safeVis + rightMarginSlots
        val underfilledSlots = if (totalCandles in 1 until safeReq && scrollOffsetFromRight == 0) {
            totalCandles + rightMarginSlots
        } else {
            baseSlots
        }
        val effectiveSlots = max(baseSlots, min(safeReq + rightMarginSlots, underfilledSlots))
        return rightMarginSlots to effectiveSlots
    }

    private fun rectsOverlap(a: Rect, b: Rect, pad: Float = 2f): Boolean {
        return !(a.right + pad <= b.left ||
            b.right + pad <= a.left ||
            a.bottom + pad <= b.top ||
            b.bottom + pad <= a.top)
    }

    fun selectMsbHudPlacement(
        plotWidthPx: Float,
        pricePaneHeightPx: Float,
        cardWidthPx: Float,
        cardHeightPx: Float,
        marginPx: Float,
        rightLabelReservePx: Float,
        hasBottomLeftPill: Boolean,
        bottomLeftPillReservePx: Float,
        visibleSlice: List<CandleBar>,
        slotW: Float,
        bodyW: Float,
        priceToY: (Double) -> Float
    ): HudPlacementDecision {
        val safeW = min(cardWidthPx, max(80f, plotWidthPx - marginPx * 2f))
        val safeH = min(cardHeightPx, max(56f, pricePaneHeightPx - marginPx * 2f))
        val rightInsetPx = max(marginPx, rightLabelReservePx + marginPx)
        val maxRightX = max(marginPx, plotWidthPx - safeW - rightInsetPx)
        val rightX = if (maxRightX >= marginPx) maxRightX else max(marginPx, plotWidthPx - safeW - marginPx)
        val effectiveRightEndPad = max(marginPx, plotWidthPx - (rightX + safeW))

        val candidates = listOf(
            HudPlacementDecision(
                corner = HudCorner.TOP_END,
                rectPx = Rect(rightX, marginPx, rightX + safeW, marginPx + safeH),
                endPaddingPx = effectiveRightEndPad
            ),
            HudPlacementDecision(
                corner = HudCorner.BOTTOM_END,
                rectPx = Rect(
                    rightX,
                    max(marginPx, pricePaneHeightPx - safeH - marginPx),
                    rightX + safeW,
                    max(marginPx + safeH, pricePaneHeightPx - marginPx)
                ),
                endPaddingPx = effectiveRightEndPad
            ),
            HudPlacementDecision(
                corner = HudCorner.TOP_START,
                rectPx = Rect(marginPx, marginPx, marginPx + safeW, marginPx + safeH),
                endPaddingPx = marginPx
            ),
            HudPlacementDecision(
                corner = HudCorner.BOTTOM_START,
                rectPx = Rect(
                    marginPx,
                    max(
                        marginPx,
                        pricePaneHeightPx - safeH - (if (hasBottomLeftPill) bottomLeftPillReservePx else marginPx)
                    ),
                    marginPx + safeW,
                    max(
                        marginPx + safeH,
                        pricePaneHeightPx - (if (hasBottomLeftPill) bottomLeftPillReservePx else marginPx)
                    )
                ),
                endPaddingPx = marginPx
            )
        )

        val halfBody = max(2f, bodyW * 0.65f)
        val latestStart = max(0, visibleSlice.size - 10)
        val rightLaneRect = if (rightLabelReservePx > marginPx) {
            Rect(plotWidthPx - rightLabelReservePx, 0f, plotWidthPx, pricePaneHeightPx)
        } else null

        var best = candidates.first()
        var bestScore = Float.POSITIVE_INFINITY
        for ((idx, cand) in candidates.withIndex()) {
            var score = idx * 0.1f
            for (i in visibleSlice.indices) {
                val bar = visibleSlice[i]
                val cx = (i + 0.5f) * slotW
                val yHi = priceToY(bar.high.toDouble())
                val yLo = priceToY(bar.low.toDouble())
                val barRect = Rect(
                    cx - halfBody,
                    min(yHi, yLo) - 4f,
                    cx + halfBody,
                    max(yHi, yLo) + 4f
                )
                if (rectsOverlap(cand.rectPx, barRect, 3f)) {
                    score += if (i >= latestStart) 180f else 100f
                }
            }
            if (rightLaneRect != null && rectsOverlap(cand.rectPx, rightLaneRect, 2f)) {
                score += 220f
            }
            if (score < bestScore) {
                bestScore = score
                best = cand
            }
        }
        return best
    }

    /**
     * Renders Market Structure Break & OB Probability Toolkit [LuxAlgo]:
     * (a) Intraday UTC Session Range boxes (Sydney, Tokyo, London, New York)
     * (b) Scored Order Blocks with distinct High-Probability OB (>=80%) styling & 50% midpoint
     * (c) Momentum Z-Score gated MSB lines and confirmation badges
     */
    fun drawMsbObToolkitOverlay(
        scope: DrawScope,
        result: Phase2IndicatorsAlgorithm.MsbObToolkitResult,
        startIndex: Int,
        endIndexExclusive: Int,
        visibleCount: Int,
        slotW: Float,
        canvasW: Float,
        pricePaneH: Float,
        priceToY: (Double) -> Float,
        showSessions: Boolean,
        isDarkTheme: Boolean,
        preferences: ChartPreferences,
        candlesPlotW: Float = canvasW,
        rightLabelReservePx: Float = 0f,
        hudAvoidRect: Rect? = null
    ) {
        if (visibleCount <= 0) return
        val bullCol = preferences.msbObBullColor
        val bearCol = preferences.msbObBearColor
        val hpCol = preferences.msbHpObColor
        val dash = PathEffect.dashPathEffect(floatArrayOf(10f, 6f), 0f)
        val midDash = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)

        val placedBadges = mutableListOf<Rect>()
        val badgeRightLimitX = (canvasW - (if (rightLabelReservePx > 0f) rightLabelReservePx + 6f else 6f))
            .coerceAtLeast(48f)
        fun reserveBadge(bx: Float, by: Float, bw: Float, bh: Float): Boolean {
            if (bx < 2f || bx + bw > badgeRightLimitX || by < 2f || by + bh > pricePaneH - 2f) {
                return false
            }
            val cand = Rect(bx, by, bx + bw, by + bh)
            if (hudAvoidRect != null && rectsOverlap(cand, hudAvoidRect, 4f)) {
                return false
            }
            for (prev in placedBadges) {
                if (rectsOverlap(cand, prev, 3.5f)) return false
            }
            placedBadges.add(cand)
            return true
        }

        val density = scope.density
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = 8.5f * density
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        }
        val pillBgColor = if (isDarkTheme) Color(0xE60F1420) else Color(0xF0FFFFFF)

        with(scope) {
            // (a) Intraday Trading Session Ranges (Sydney, Tokyo, London, New York)
            if (showSessions) {
                for (sBox in result.sessions) {
                    if (sBox.endIndex < startIndex || sBox.startIndex >= endIndexExclusive) continue
                    val localStart = (sBox.startIndex - startIndex).coerceIn(0, visibleCount - 1)
                    val localEnd = (sBox.endIndex - startIndex).coerceIn(0, visibleCount - 1)
                    val x1 = (localStart + 0.05f) * slotW
                    val x2 = max(x1 + slotW, (localEnd + 0.95f) * slotW)
                    val yTop = priceToY(sBox.high)
                    val yBot = priceToY(sBox.low)
                    val topY = min(yTop, yBot)
                    val boxH = max(4f, abs(yBot - yTop))

                    val (sCol, sTag) = when (sBox.session) {
                        "SYDNEY" -> Color(0xFF06B6D4) to "SYD"
                        "TOKYO" -> Color(0xFFA855F7) to "TKY"
                        "LONDON" -> Color(0xFF3B82F6) to "LDN"
                        "NEW_YORK" -> Color(0xFFF59E0B) to "NY"
                        else -> Color(0xFF64748B) to sBox.label
                    }
                    drawRect(
                        color = sCol.copy(alpha = if (isDarkTheme) 0.055f else 0.065f),
                        topLeft = Offset(x1, topY),
                        size = Size(x2 - x1, boxH)
                    )
                    drawRect(
                        color = sCol.copy(alpha = 0.45f),
                        topLeft = Offset(x1, topY),
                        size = Size(x2 - x1, boxH),
                        style = Stroke(width = 1.2f, pathEffect = dash)
                    )
                    if (x2 - x1 >= 26f * density) {
                        val tw = textPaint.measureText(sTag)
                        val bw = tw + 8f * density
                        val bh = 12f * density
                        val bx = x1 + 3f * density
                        val by = topY - bh - 2f
                        if (by >= 4f && reserveBadge(bx, by, bw, bh)) {
                            drawRect(color = pillBgColor, topLeft = Offset(bx, by), size = Size(bw, bh))
                            textPaint.color = sCol.toArgb()
                            drawContext.canvas.nativeCanvas.drawText(sTag, bx + 4f * density, by + bh - 3f * density, textPaint)
                        }
                    }
                }
            }

            // (b) Scored Order Blocks (OB vs High-Probability HP-OB >= 80%)
            for (ob in result.orderBlocks) {
                if (ob.endIndex < startIndex || ob.startIndex >= endIndexExclusive) continue
                val localStart = (ob.startIndex - startIndex).coerceIn(0, visibleCount - 1)
                val localEnd = (ob.endIndex - startIndex).coerceIn(0, visibleCount - 1)
                val x1 = (localStart + 0.1f) * slotW
                val x2 = if (ob.isMitigated) {
                    max(x1 + slotW, (localEnd + 0.9f) * slotW)
                } else {
                    max(x1 + slotW * 2f, canvasW - 4f)
                }
                val yTop = priceToY(ob.top)
                val yBot = priceToY(ob.bottom)
                val yMid = priceToY(ob.mid)
                val topY = min(yTop, yBot)
                val boxH = max(5f, abs(yBot - yTop))
                val baseCol = if (ob.direction == 1) bullCol else bearCol
                val isHp = ob.isHighProb
                val isMit = ob.isMitigated

                if (isHp) {
                    val brush = Brush.horizontalGradient(
                        colors = listOf(
                            baseCol.copy(alpha = if (isMit) 0.11f else 0.25f),
                            hpCol.copy(alpha = if (isMit) 0.05f else 0.12f)
                        ),
                        startX = x1,
                        endX = x2
                    )
                    drawRect(brush = brush, topLeft = Offset(x1, topY), size = Size(x2 - x1, boxH))
                    drawRect(
                        color = hpCol.copy(alpha = if (isMit) 0.35f else 0.90f),
                        topLeft = Offset(x1, topY),
                        size = Size(x2 - x1, boxH),
                        style = Stroke(width = if (isMit) 1.2f else 2.1f, pathEffect = if (isMit) dash else null)
                    )
                    // Directional left accent strip
                    drawRect(
                        color = baseCol.copy(alpha = if (isMit) 0.45f else 0.95f),
                        topLeft = Offset(x1, topY),
                        size = Size(min(4.5f * density, max(2.5f * density, x2 - x1)), boxH)
                    )
                } else {
                    drawRect(
                        color = baseCol.copy(alpha = if (isMit) 0.05f else 0.12f),
                        topLeft = Offset(x1, topY),
                        size = Size(x2 - x1, boxH)
                    )
                    drawRect(
                        color = baseCol.copy(alpha = if (isMit) 0.24f else 0.54f),
                        topLeft = Offset(x1, topY),
                        size = Size(x2 - x1, boxH),
                        style = Stroke(width = 1.2f, pathEffect = if (isMit) midDash else null)
                    )
                }

                // 50% Midpoint Line
                if (boxH >= 8f) {
                    drawLine(
                        color = (if (isHp) hpCol else baseCol).copy(alpha = if (isMit) 0.25f else 0.65f),
                        start = Offset(x1, yMid),
                        end = Offset(x2, yMid),
                        strokeWidth = 1.1f,
                        pathEffect = midDash
                    )
                }

                // Score badge placed clear of right-docked pills, latest candles, and HUD
                val labelText = if (isHp) {
                    "★ HP-OB ${ob.score}%${if (isMit) "·M" else ""}"
                } else {
                    "OB ${ob.score}%${if (isMit) "·M" else ""}"
                }
                val tw = textPaint.measureText(labelText)
                val bw = tw + 8f * density
                val bh = 13f * density
                val maxAllowedBx = max(4f, badgeRightLimitX - bw)
                val candidateBxList = if (isMit) {
                    listOf(
                        min(maxAllowedBx, max(x1 + 5f * density, x2 - bw - 4f)),
                        max(4f, x1 + 5f * density)
                    )
                } else {
                    listOf(
                        min(maxAllowedBx, max(x1 + 5f * density, candlesPlotW + 5f * density)),
                        min(maxAllowedBx, max(x1 + 5f * density, candlesPlotW - bw - 6f)),
                        max(4f, x1 + 5f * density)
                    )
                }
                val by = (if (boxH >= bh + 2f) topY + (boxH - bh) / 2f else topY - bh - 2f)
                    .coerceIn(4f, max(4f, pricePaneH - bh - 4f))
                val placedBx = if (x2 - x1 >= 34f * density) {
                    candidateBxList.firstOrNull { reserveBadge(it, by, bw, bh) }
                } else null
                if (placedBx != null) {
                    drawRect(color = pillBgColor, topLeft = Offset(placedBx, by), size = Size(bw, bh))
                    drawRect(
                        color = (if (isHp) hpCol else baseCol).copy(alpha = if (isMit) 0.35f else 0.85f),
                        topLeft = Offset(placedBx, by),
                        size = Size(bw, bh),
                        style = Stroke(width = 1.1f)
                    )
                    textPaint.color = (if (isHp) hpCol else baseCol).toArgb()
                    drawContext.canvas.nativeCanvas.drawText(labelText, placedBx + 4f * density, by + bh - 3.2f * density, textPaint)
                }
            }

            // (c) Momentum Z-Score Validated Market Structure Breaks (MSB)
            for (msb in result.msbs) {
                if (msb.breakIndex < startIndex || msb.pivotIndex >= endIndexExclusive) continue
                val localStart = (msb.pivotIndex - startIndex).coerceIn(0, visibleCount - 1)
                val localBreak = (msb.breakIndex - startIndex).coerceIn(0, visibleCount - 1)
                val x1 = (localStart + 0.5f) * slotW
                val x2 = (localBreak + 0.5f) * slotW
                val y = priceToY(msb.price)
                val col = if (msb.direction == 1) bullCol else bearCol

                drawLine(
                    color = col,
                    start = Offset(x1, y),
                    end = Offset(x2, y),
                    strokeWidth = 2.0f,
                    pathEffect = dash
                )
                drawCircle(color = col, radius = 3.8f, center = Offset(x2, y))

                val sign = if (msb.zScore >= 0.0) "+" else ""
                val tag = String.format(
                    java.util.Locale.US,
                    "%s Z%s%.1f",
                    if (msb.direction == 1) "MSB↑" else "MSB↓",
                    sign,
                    msb.zScore
                )
                val tw = textPaint.measureText(tag)
                val bw = tw + 8f * density
                val bh = 12.5f * density
                val maxMsbBx = max(4f, badgeRightLimitX - bw)
                val bx = ((x1 + x2) / 2f - bw / 2f).coerceIn(4f, maxMsbBx)
                var by = if (msb.direction == 1) y - bh - 3f else y + 3f
                if (!reserveBadge(bx, by, bw, bh)) {
                    by = if (msb.direction == 1) y + 3f else y - bh - 3f
                    if (!reserveBadge(bx, by, bw, bh)) continue
                }
                val safeBy = by.coerceIn(4f, max(4f, pricePaneH - bh - 4f))
                drawRect(color = pillBgColor, topLeft = Offset(bx, safeBy), size = Size(bw, bh))
                drawRect(
                    color = col.copy(alpha = 0.8f),
                    topLeft = Offset(bx, safeBy),
                    size = Size(bw, bh),
                    style = Stroke(width = 1.1f)
                )
                textPaint.color = col.toArgb()
                drawContext.canvas.nativeCanvas.drawText(tag, bx + 4f * density, safeBy + bh - 3f * density, textPaint)
            }
        }
    }
}
