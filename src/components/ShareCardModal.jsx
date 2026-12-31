import { useEffect, useMemo, useRef, useState } from 'react';

const W = 1080;
const H = 1920;

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;

  const lines = [];
  let line = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  lines.push(line);

  if (lines.length === maxLines && words.length > 1) {
    const joined = lines.join(' ');
    if (joined.length < String(text || '').trim().length) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last}...`;
    }
  }

  let currentY = y;
  lines.forEach((ln) => {
    ctx.fillText(ln, x, currentY);
    currentY += lineHeight;
  });
  return currentY;
}

function drawSportVector(ctx, sport, cx, cy, r, strokeColor) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(4, r * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  if (sport === 'basket') {
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - r * 0.92, cy, r * 0.72, -0.78, 0.78);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + r * 0.92, cy, r * 0.72, Math.PI - 0.78, Math.PI + 0.78);
    ctx.stroke();
  } else {
    // Pentágono central + rayos estilo balón de fútbol
    const innerR = r * 0.38;
    const pts = [];
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      pts.push([cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR]);
    }
    ctx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = strokeColor;
    ctx.fill();

    pts.forEach(([px, py], idx) => {
      const a = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawCheckIcon(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.45, cy + size * 0.02);
  ctx.lineTo(cx - size * 0.1, cy + size * 0.36);
  ctx.lineTo(cx + size * 0.48, cy - size * 0.34);
  ctx.stroke();
  ctx.restore();
}

function drawStoryCard(canvas, { court, session, currentUser, mode, inviteUrl }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = W;
  canvas.height = H;

  const isBasket = court.sport === 'basket';
  const isBoth = court.sport === 'ambos';
  const accent = isBasket ? '#F97316' : '#10B981';
  const accentSoft = isBasket ? '#FFEDE6' : '#BEFFDB';
  const accentDeep = isBasket ? '#341100' : '#003824';
  const sportLabel = isBoth ? 'FÚTBOL Y BASKET' : isBasket ? 'BÁSQUETBOL' : 'FÚTBOL';
  const isCheckin = mode === 'checkin';

  // 1. Fondo degradado deportivo
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isBoth) {
    bg.addColorStop(0, '#065F46');
    bg.addColorStop(0.5, '#0F172A');
    bg.addColorStop(1, '#9A3412');
  } else if (isBasket) {
    bg.addColorStop(0, '#7C2D12');
    bg.addColorStop(0.42, '#0F172A');
    bg.addColorStop(1, '#0B1120');
  } else {
    bg.addColorStop(0, '#065F46');
    bg.addColorStop(0.42, '#0F172A');
    bg.addColorStop(1, '#0B1120');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Halos y textura sutil tipo líneas de cancha
  const glow = ctx.createRadialGradient(W * 0.82, H * 0.16, 40, W * 0.82, H * 0.16, 620);
  glow.addColorStop(0, isBasket ? 'rgba(249,115,22,0.34)' : 'rgba(16,185,129,0.32)');
  glow.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.52, 420, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, H * 0.52);
  ctx.lineTo(W, H * 0.52);
  ctx.stroke();
  drawRoundedRect(ctx, 84, 84, W - 168, H - 168, 44);
  ctx.stroke();
  ctx.restore();

  // 2. Cabecera de marca RetaViva
  ctx.save();
  drawRoundedRect(ctx, 112, 148, 84, 84, 24);
  ctx.fillStyle = accent;
  ctx.fill();
  drawSportVector(ctx, court.sport, 154, 190, 24, '#0F172A');

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('RetaViva', 222, 190);

  // Chip superior derecho
  ctx.font = '800 28px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const badgeText = isCheckin ? 'SELLO VERIFICADO' : session ? 'RETA ABIERTA' : 'CANCHA ACTIVA';
  const badgeW = ctx.measureText(badgeText).width + 58;
  drawRoundedRect(ctx, W - 112 - badgeW, 158, badgeW, 64, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, W - 112 - badgeW / 2, 190);
  ctx.restore();

  // 3. Tarjeta blanca central (estética Pasaporte RetaViva)
  const cardX = 96;
  const cardY = 300;
  const cardW = W - 192;
  const cardH = 1230;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 24;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 64);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Franja superior de color dentro de la tarjeta
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, 20, 10);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(cardX, cardY, cardW, 20);
  ctx.restore();

  // Contenido interno
  const padX = cardX + 72;
  const maxTextW = cardW - 144;
  let cursorY = cardY + 110;

  // Chip de deporte
  ctx.save();
  ctx.font = '800 30px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const sWidth = ctx.measureText(sportLabel).width + 56;
  drawRoundedRect(ctx, padX, cursorY - 30, sWidth, 60, 30);
  ctx.fillStyle = accentSoft;
  ctx.fill();
  ctx.fillStyle = accentDeep;
  ctx.textBaseline = 'middle';
  ctx.fillText(sportLabel, padX + 28, cursorY);

  if (court.verified) {
    const vText = '✓ Verificada';
    const vWidth = ctx.measureText(vText).width + 44;
    drawRoundedRect(ctx, padX + sWidth + 18, cursorY - 30, vWidth, 60, 30);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillText(vText, padX + sWidth + 40, cursorY);
  }
  ctx.restore();
  cursorY += 116;

  // Nombre de la cancha
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 72px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textBaseline = 'top';
  cursorY = wrapText(ctx, court.name, padX, cursorY, maxTextW, 84, 3);
  cursorY += 16;

  // Colonia
  ctx.fillStyle = '#475569';
  ctx.font = '600 38px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  cursorY = wrapText(
    ctx,
    court.neighborhood || 'Cancha comunitaria',
    padX,
    cursorY,
    maxTextW,
    48,
    2
  );

  if (isCheckin) {
    // Emblema circular grande de sello verificado
    const cx = W / 2;
    const cy = Math.max(cursorY + 230, 960);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 185, 0, Math.PI * 2);
    ctx.fillStyle = accentSoft;
    ctx.fill();

    ctx.setLineDash([18, 14]);
    ctx.lineWidth = 7;
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 162, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    drawCheckIcon(ctx, cx, cy, 112, accent);
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 50px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('¡Asistencia verificada!', cx, cy + 225);

    ctx.fillStyle = '#475569';
    ctx.font = '600 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const who = currentUser?.handle || currentUser?.name || 'Jugador RetaViva';
    ctx.fillText(who, cx, cy + 294);

    if (typeof currentUser?.verifiedCheckIns === 'number') {
      const countText = `${currentUser.verifiedCheckIns} ${
        currentUser.verifiedCheckIns === 1 ? 'check-in real' : 'check-ins reales'
      } en tu Pasaporte`;
      ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      const pillW = ctx.measureText(countText).width + 64;
      drawRoundedRect(ctx, cx - pillW / 2, cy + 362, pillW, 68, 34);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.textBaseline = 'middle';
      ctx.fillText(countText, cx, cy + 396);
    }
    ctx.restore();
  } else {
    // Bloque de horario y cupo para invitar
    const infoY = Math.max(cursorY + 58, 860);
    const attendeeCount = session
      ? (session.attendeeCount ?? session.attendees?.length ?? 0)
      : 0;
    const maxPlayers = session?.maxPlayers || 0;
    const spotsLeft = Math.max(0, maxPlayers - attendeeCount);

    drawRoundedRect(ctx, padX, infoY, maxTextW, 330, 40);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#64748B';
    ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(session ? 'PRÓXIMA RETA' : 'ESTADO EN VIVO', padX + 48, infoY + 46);

    ctx.fillStyle = '#0F172A';
    ctx.font = '900 58px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      session ? `${session.dayLabel} • ${session.time} hrs` : (court.liveStatus || 'Disponible'),
      padX + 48,
      infoY + 94
    );

    if (session && maxPlayers > 0) {
      const barX = padX + 48;
      const barY = infoY + 206;
      const barW = maxTextW - 96;
      const pct = Math.min(1, attendeeCount / maxPlayers);

      drawRoundedRect(ctx, barX, barY, barW, 28, 14);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();

      if (pct > 0) {
        drawRoundedRect(ctx, barX, barY, Math.max(28, barW * pct), 28, 14);
        ctx.fillStyle = accent;
        ctx.fill();
      }

      ctx.fillStyle = '#0F172A';
      ctx.font = '800 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(`${attendeeCount}/${maxPlayers} confirmados`, barX, barY + 48);

      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillStyle = spotsLeft > 0 ? accentDeep : '#64748B';
      ctx.fillText(
        spotsLeft > 0
          ? `Faltan ${spotsLeft} ${spotsLeft === 1 ? 'lugar' : 'lugares'}`
          : 'Cupo lleno',
        barX + barW,
        barY + 48
      );
      ctx.restore();
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = '600 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('Ármate la próxima reta en RetaViva', padX + 48, infoY + 196);
    }

    // Estado en vivo + nota opcional
    const chipY = infoY + 382;
    const statusText = `Estado: ${court.liveStatus || 'Disponible'}`;
    ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const stW = ctx.measureText(statusText).width + 64;
    drawRoundedRect(ctx, padX, chipY, stW, 68, 34);
    ctx.fillStyle = accentSoft;
    ctx.fill();
    ctx.fillStyle = accentDeep;
    ctx.textBaseline = 'middle';
    ctx.fillText(statusText, padX + 32, chipY + 34);

    if (session?.note) {
      ctx.fillStyle = '#475569';
      ctx.font = '600 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.textBaseline = 'top';
      wrapText(ctx, `“${session.note}”`, padX, chipY + 104, maxTextW, 46, 2);
    } else if (currentUser?.name) {
      ctx.fillStyle = '#475569';
      ctx.font = '700 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(`Invita ${currentUser.name}`, padX, chipY + 114);
    }
  }

  // 4. Pie de historia con llamado a la acción
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const ctaW = 680;
  drawRoundedRect(ctx, (W - ctaW) / 2, 1605, ctaW, 96, 48);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 36px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    isCheckin ? 'Colecciona tu sello en RetaViva' : 'Aparta tu lugar en RetaViva',
    W / 2,
    1653
  );

  let shortUrl = 'retaviva';
  try {
    const parsed = new URL(inviteUrl);
    shortUrl = `${parsed.host}${parsed.pathname}`.replace(/\/$/, '');
  } catch {
    shortUrl = 'retaviva';
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 30px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(shortUrl, W / 2, 1756);
  ctx.restore();
}

export default function ShareCardModal({
  isOpen,
  court,
  session,
  currentUser,
  isCheckedIn = false,
  inviteUrl,
  onClose,
}) {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState(isCheckedIn ? 'checkin' : 'invite');
  const [previewUrl, setPreviewUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const safeSlug = useMemo(() => {
    const base = String(court?.name || 'reta')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return `retaviva-${mode}-${base || 'cancha'}.png`;
  }, [court?.name, mode]);

  useEffect(() => {
    if (isOpen) {
      setMode(isCheckedIn ? 'checkin' : 'invite');
      setStatusMsg('');
    }
  }, [isOpen, isCheckedIn]);

  useEffect(() => {
    if (!isOpen || !court || !canvasRef.current) return;
    drawStoryCard(canvasRef.current, {
      court,
      session,
      currentUser,
      mode,
      inviteUrl,
    });
    setPreviewUrl(canvasRef.current.toDataURL('image/png'));
  }, [isOpen, court, session, currentUser, mode, inviteUrl]);

  if (!isOpen || !court) return null;

  function getCanvasBlob() {
    return new Promise((resolve) => {
      if (!canvasRef.current) {
        resolve(null);
        return;
      }
      canvasRef.current.toBlob((blob) => resolve(blob), 'image/png', 1);
    });
  }

  async function handleShareImage() {
    if (isBusy) return;
    setIsBusy(true);
    setStatusMsg('');

    try {
      const blob = await getCanvasBlob();
      if (!blob) {
        setStatusMsg('No se pudo generar la imagen.');
        return;
      }

      const file = new File([blob], safeSlug, { type: 'image/png' });
      const canShareFile =
        typeof navigator.share === 'function' &&
        (typeof navigator.canShare !== 'function' ||
          navigator.canShare({ files: [file] }));

      if (canShareFile) {
        try {
          await navigator.share({
            files: [file],
            title: `RetaViva — ${court.name}`,
            text:
              mode === 'checkin'
                ? `¡Check-in verificado en ${court.name}!`
                : `Reta en ${court.name} — ${inviteUrl}`,
          });
          setStatusMsg('Tarjeta lista para tus historias');
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }

      // Respaldo: descarga directa PNG en escritorio / navegadores sin Share de archivos
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeSlug;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMsg('Imagen 9:16 descargada para subir a tus historias');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDownload() {
    const blob = await getCanvasBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeSlug;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg('Imagen guardada en PNG (1080×1920)');
  }

  async function handleCopyLink() {
    const attendeeCount = session
      ? (session.attendeeCount ?? session.attendees?.length ?? 0)
      : 0;
    const countText = session
      ? ` (${attendeeCount}/${session.maxPlayers} confirmados)`
      : '';
    const text = `Reta en ${court.name}${countText} — RetaViva ${inviteUrl}`;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setStatusMsg('Enlace copiado para WhatsApp');
      } catch {
        setStatusMsg('No se pudo copiar automáticamente');
      }
    } else {
      setStatusMsg('Tu navegador no permite copiar automáticamente');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir tarjeta 9:16"
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-[360px] flex-col overflow-hidden rounded-card border border-outline-soft bg-surface shadow-float"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-outline-soft px-4 py-3">
          <div>
            <h2 className="font-display text-sm font-extrabold text-ink">
              Tarjeta para historias (9:16)
            </h2>
            <p className="text-[11px] text-ink-muted">Lista para Instagram, WhatsApp o descargar</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container text-ink transition active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Selector de modo cuando ya hizo check-in */}
        {isCheckedIn && (
          <div className="grid grid-cols-2 gap-1.5 px-4 pt-3">
            <button
              type="button"
              onClick={() => {
                setMode('checkin');
                setStatusMsg('');
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition ${
                mode === 'checkin'
                  ? 'bg-ink text-white'
                  : 'bg-surface-container text-ink-muted hover:text-ink'
              }`}
            >
              Sello check-in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('invite');
                setStatusMsg('');
              }}
              className={`rounded-full py-1.5 text-xs font-bold transition ${
                mode === 'invite'
                  ? 'bg-ink text-white'
                  : 'bg-surface-container text-ink-muted hover:text-ink'
              }`}
            >
              Invitar reta
            </button>
          </div>
        )}

        {/* Vista previa */}
        <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-3">
          <canvas ref={canvasRef} className="hidden" />
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Vista previa de tarjeta 9:16 RetaViva"
              className="max-h-[44vh] w-auto rounded-2xl border border-outline-soft shadow-soft"
            />
          ) : (
            <div className="flex h-64 w-36 items-center justify-center rounded-2xl bg-surface-container text-xs font-semibold text-ink-muted">
              Generando...
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="space-y-2 border-t border-outline-soft bg-surface-subtle p-3.5">
          {statusMsg && (
            <p className="rounded-xl bg-emerald-tint px-3 py-1.5 text-center text-[11px] font-bold text-emerald-deep">
              {statusMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleShareImage}
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-soccer py-2.5 text-xs font-extrabold text-ink transition active:scale-[0.98] disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[17px]">ios_share</span>
            {isBusy ? 'Preparando...' : 'Compartir imagen 9:16'}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center gap-1 rounded-full border border-outline-soft bg-surface py-2 text-xs font-bold text-ink transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-1 rounded-full border border-outline-soft bg-surface py-2 text-xs font-bold text-ink transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">link</span>
              Copiar enlace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}