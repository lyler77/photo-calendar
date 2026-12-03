import { buildMonthGrid } from './useCalendar'

const W = 1080
const H = 1440
const SCALE = 2

export async function renderMonth({
  year,
  month,
  cells,
  photos,
  style,
  template,
  filterCss
}) {
  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)

  const bitmaps = await loadMonthBitmaps(year, month, photos)

  try {
    await drawMonthFrame(ctx, {
      year,
      month,
      cells,
      bitmaps,
      style,
      template,
      filterCss
    })
  } finally {
    closeBitmaps(bitmaps)
  }

  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92))
  if (!blob) throw new Error('导出失败，请重试')
  return { blob, width: W * SCALE, height: H * SCALE }
}

/**
 * Draws the complete single-month calendar into a logical 1080x1440 canvas.
 * The caller controls the canvas backing resolution through the context scale.
 * photoOpacities is optional; omitted means the original fully-visible behavior.
 */
export async function drawMonthFrame(ctx, {
  year,
  month,
  cells,
  bitmaps,
  style,
  template,
  filterCss,
  photoOpacities,
  backgroundBitmap
}) {
  await drawBackground(ctx, style, template, W, H, backgroundBitmap)

  const hasBg = !!style.backgroundImageBlob
  const lightOverlay = style.backgroundOverlayMode === 'light'
  const darkText = style.backgroundTextMode === 'dark'
  const textColor = hasBg ? (darkText ? '#51463b' : '#ffffff') : template.textColor
  const subTextColor = hasBg ? (darkText ? 'rgba(81,70,59,0.92)' : 'rgba(255,255,255,0.9)') : template.weekLabelColor

  // 1. 标题保持直接叠加在背景图上，不添加色块承托。
  ctx.fillStyle = textColor
  ctx.font = '600 56px -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = hasBg ? (darkText ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)') : 'transparent'
  ctx.shadowBlur = hasBg ? 5 : 0
  ctx.fillText(`${year} 年 ${month} 月`, W / 2, 150)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0

  const pad = 60
  const cols = 7
  const cellTotalW = (W - pad * 2) / cols

  // 2. 星期和网格紧凑跟随标题
  const weekTop = 250
  const gridTop = 290

  const weekLabels = ['一', '二', '三', '四', '五', '六', '日']

  ctx.fillStyle = subTextColor
  ctx.font = '28px -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = hasBg ? (darkText ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)') : 'transparent'
  ctx.shadowBlur = hasBg ? 4 : 0
  weekLabels.forEach((w, i) => {
    ctx.fillText(w, pad + cellTotalW * i + cellTotalW / 2, weekTop)
  })
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0

  await drawMonthGrid(ctx, {
    x: pad,
    y: gridTop,
    w: W - pad * 2,
    cells,
    bitmaps,
    template,
    hasBg,
    filterCss,
    isYearView: false,
    photoOpacities,
    overlayMode: style.backgroundOverlayMode,
    textMode: style.backgroundTextMode
  })

  // 底部落款直接叠加在背景图上，不添加色块。
  drawFooter(ctx, subTextColor, W, H, 24)
}

/**
 * Loads one month's photo bitmaps. The caller owns their lifecycle and must
 * close them after preview/export has finished or has been cancelled.
 */
export async function loadMonthBitmaps(year, month, photos) {
  const bitmaps = {}
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  await Promise.all(
    Object.entries(photos)
      .filter(([key]) => key.startsWith(prefix))
      .map(async ([key, p]) => {
        try { bitmaps[key] = await createImageBitmap(p.blob) } catch (e) {}
      })
  )
  return bitmaps
}

export function closeBitmaps(bitmaps) {
  Object.values(bitmaps || {}).forEach(bitmap => bitmap.close?.())
}

export async function renderYear({
  year,
  photos,
  style,
  template,
  filterCss,
  layout // 'h' 横版 4x3, 'v' 竖版 3x4
}) {
  const isH = layout === 'h'
  const W = isH ? 2400 : 1800
  const H = isH ? 1800 : 2400

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  await drawBackground(ctx, style, template, W, H)
  const hasBg = !!style.backgroundImageBlob
  const lightOverlay = style.backgroundOverlayMode === 'light'
  const darkText = style.backgroundTextMode === 'dark'
  const textColor = hasBg ? (darkText ? '#51463b' : '#ffffff') : template.textColor
  ctx.fillStyle = textColor
  ctx.font = '600 72px -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = hasBg ? (darkText ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)') : 'transparent'
  ctx.shadowBlur = hasBg ? 5 : 0
  ctx.fillText(`${year} 年 照片月历`, W / 2, 80)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0

  const cols = isH ? 4 : 3
  const rows = isH ? 3 : 4
  const gap = 40
  const padTop = 140
  const padX = 40
  const cardW = (W - padX * 2 - gap * (cols - 1)) / cols
  // 底部预留落款区域，避免 slogan 压到最后一排月份
  const cardH = (H - padTop - 110 - gap * (rows - 1)) / rows

  for (let m = 1; m <= 12; m++) {
    const col = (m - 1) % cols
    const row = Math.floor((m - 1) / cols)
    const x = padX + col * (cardW + gap)
    const y = padTop + row * (cardH + gap)

    // 画月份背景卡片
    ctx.fillStyle = hasBg
      ? 'rgba(255,255,255,0.15)'
      : (style.backgroundColor === '#ffffff' ? '#fcfcfc' : style.backgroundColor)
    ctx.fillRect(x, y, cardW, cardH)

    ctx.fillStyle = textColor
    ctx.font = '600 32px -apple-system, "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(`${m} 月`, x + cardW / 2, y + 16)

    // 获取当月数据
    const yearData = buildMonthGrid(year, m)
    const bitmaps = await loadMonthBitmaps(year, m, photos)

    try {
      // 绘制单月网格，隐藏星期标签以节省空间
      await drawMonthGrid(ctx, {
        x: x + 16,
        y: y + 60,
        w: cardW - 32,
        cells: yearData,
        bitmaps,
        template,
        hasBg,
        filterCss,
        isYearView: true,
        overlayMode: style.backgroundOverlayMode,
        textMode: style.backgroundTextMode
      })
    } finally {
      closeBitmaps(bitmaps)
    }
  }

  // 全年图也使用相同的底部落款
  drawFooter(ctx, hasBg ? (darkText ? 'rgba(81,70,59,0.92)' : 'rgba(255,255,255,0.9)') : template.weekLabelColor, W, H, 32)

  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92))
  if (!blob) throw new Error('导出失败，请重试')
  return { blob, width: W, height: H }
}


// --- 辅助绘制方法 ---

function drawFooter(ctx, color, width, height, fontSize) {
  ctx.save()
  ctx.globalAlpha = 1
  ctx.fillStyle = color
  ctx.font = `400 ${fontSize}px -apple-system, "PingFang SC", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = color.includes('81,70,59') ? 'rgba(255,255,255,0.55)' : (color.includes('255,255,255') ? 'rgba(0,0,0,0.55)' : 'transparent')
  ctx.shadowBlur = 4
  ctx.fillText('一日一图 · 照片月历', width / 2, height - 36)
  ctx.restore()
}

async function drawBackground(ctx, style, template, w, h, backgroundBitmap) {
  const hasBg = !!style.backgroundImageBlob
  if (hasBg) {
    if (backgroundBitmap !== undefined) {
      if (backgroundBitmap) drawCover(ctx, backgroundBitmap, 0, 0, w, h)
    } else {
      try {
        const bgBmp = await createImageBitmap(style.backgroundImageBlob)
        drawCover(ctx, bgBmp, 0, 0, w, h)
        bgBmp.close()
      } catch (e) {}
    }
    const overlayColor = style.backgroundOverlayMode === 'light' ? '255, 248, 235' : '0, 0, 0'
    ctx.fillStyle = `rgba(${overlayColor}, ${style.backgroundOverlayOpacity ?? 0.5})`
    ctx.fillRect(0, 0, w, h)
  } else {
    ctx.fillStyle = style.backgroundColor || template.backgroundColor
    ctx.fillRect(0, 0, w, h)
  }
}

async function drawMonthGrid(ctx, {
  x, y, w, cells, bitmaps, template, hasBg, filterCss, isYearView,
  photoOpacities, overlayMode, textMode
}) {
  const cols = 7
  const cellTotalW = w / cols
  const gap = isYearView ? 2 : 8
  const cellW = cellTotalW - gap
  const cellH = cellW

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]
    if (cell.type === 'empty') continue

    const col = i % 7
    const row = Math.floor(i / 7)
    const cx = x + col * cellTotalW + gap / 2
    const cy = y + row * (cellH + gap)
    const hasPhoto = !!bitmaps[cell.dateKey]
    const opacity = hasPhoto && photoOpacities
      ? Math.max(0, Math.min(1, Number(photoOpacities[cell.dateKey] ?? 0)))
      : 1
    const photoVisible = hasPhoto && opacity > 0

    // 背景图模式下，所有日期格子使用相同的半透明底色。
    // 照片在其上方淡入，避免照片尚未出现时格子突然变成透明空框。
    ctx.fillStyle = hasBg
      ? 'rgba(255,255,255,0.15)'
      : '#ffffff'
    ctx.fillRect(cx, cy, cellW, cellH)

    // 所有日期格子使用一致的边框；当天仍保留强调色。
    if (!isYearView) {
      if (cell.isToday) {
        ctx.strokeStyle = '#ff6b6b'
        ctx.lineWidth = 3
        ctx.strokeRect(cx + 1.5, cy + 1.5, cellW - 3, cellH - 3)
      } else {
        ctx.strokeStyle = template.cellBorderColor
        ctx.lineWidth = 1
        ctx.strokeRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1)
      }
    }

    if (photoVisible) {
      const bmp = bitmaps[cell.dateKey]
      ctx.save()
      ctx.beginPath()
      ctx.rect(cx, cy, cellW, cellH)
      ctx.clip()
      ctx.globalAlpha = opacity
      if (filterCss && filterCss !== 'none') { ctx.filter = filterCss }
      drawCover(ctx, bmp, cx, cy, cellW, cellH)
      ctx.restore()
    }

    // 画日期数字
    if (!isYearView) {
      ctx.font = '20px -apple-system, "PingFang SC", sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      if (photoVisible) {
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = 'rgba(0,0,0,0.65)'
        ctx.shadowBlur = 4
      } else if (hasBg && textMode === 'dark') {
        ctx.fillStyle = '#51463b'
        ctx.shadowColor = 'rgba(255,255,255,0.65)'
        ctx.shadowBlur = 3
      } else if (hasBg) {
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = 'rgba(0,0,0,0.65)'
        ctx.shadowBlur = 2
      } else {
        ctx.fillStyle = template.textColor
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
      }
      ctx.fillText(String(cell.day), cx + 8, cy + 6)
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
    }
  }
}

function drawCover(ctx, src, x, y, w, h) {
  const sRatio = src.width / src.height
  const dRatio = w / h
  let sx, sy, sw, sh
  if (sRatio > dRatio) {
    sh = src.height
    sw = sh * dRatio
    sx = (src.width - sw) / 2
    sy = 0
  } else {
    sw = src.width
    sh = sw / dRatio
    sx = 0
    sy = (src.height - sh) / 2
  }
  ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h)
}
