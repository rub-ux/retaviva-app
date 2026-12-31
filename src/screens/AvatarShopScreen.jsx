import { useEffect, useMemo, useState } from 'react';
import PlayerAvatar from '../components/PlayerAvatar.jsx';
import {
  AVATAR_CATEGORIES,
  DEFAULT_AVATAR_ITEMS,
  normalizeAvatarConfig,
} from '../data/avatarCatalog.js';
import {
  equipAvatarConfig,
  fetchAvatarShopData,
  fetchPointTransactions,
  purchaseAvatarItem,
} from '../services/retavivaApi.js';

function formatTxDate(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return '';
  }
}

export default function AvatarShopScreen({
  isOpen,
  currentUser,
  onClose,
  onProfileUpdated,
}) {
  const [tab, setTab] = useState('tienda');
  const [category, setCategory] = useState('jersey');
  const [items, setItems] = useState(DEFAULT_AVATAR_ITEMS);
  const [ownedIds, setOwnedIds] = useState([]);
  const [pointsBalance, setPointsBalance] = useState(
    currentUser?.pointsBalance ?? 0
  );
  const [draftConfig, setDraftConfig] = useState(() =>
    normalizeAvatarConfig(currentUser?.avatarConfig)
  );
  const [savedConfig, setSavedConfig] = useState(() =>
    normalizeAvatarConfig(currentUser?.avatarConfig)
  );
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [buyingId, setBuyingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen || !currentUser?.id) return;
    let active = true;

    const initialCfg = normalizeAvatarConfig(currentUser.avatarConfig);
    setDraftConfig(initialCfg);
    setSavedConfig(initialCfg);
    setPointsBalance(currentUser.pointsBalance ?? 0);
    setFeedback(null);
    setIsLoading(true);

    Promise.all([
      fetchAvatarShopData(currentUser.id),
      fetchPointTransactions(currentUser.id),
    ])
      .then(([shop, txList]) => {
        if (!active) return;
        if (shop.items?.length) setItems(shop.items);
        setOwnedIds(shop.ownedIds || []);
        if (typeof shop.pointsBalance === 'number') {
          setPointsBalance(shop.pointsBalance);
        }
        setTransactions(txList || []);
      })
      .catch((err) => {
        console.error('Error cargando tienda:', err);
        if (active) {
          setFeedback({
            type: 'warn',
            text: 'No pudimos sincronizar la tienda con Supabase.',
          });
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, currentUser?.id]);

  const catalogMap = useMemo(
    () => Object.fromEntries(items.map((item) => [item.id, item])),
    [items]
  );

  const ownedSet = useMemo(() => new Set(ownedIds), [ownedIds]);

  const categoryItems = useMemo(
    () => items.filter((item) => item.category === category),
    [items, category]
  );

  const hasUnsavedChanges = useMemo(
    () =>
      AVATAR_CATEGORIES.some(
        (cat) => draftConfig[cat.id] !== savedConfig[cat.id]
      ),
    [draftConfig, savedConfig]
  );

  if (!isOpen || !currentUser) return null;

  function isItemUnlocked(item) {
    return item.isDefault || ownedSet.has(item.id);
  }

  async function handleSelectItem(item) {
    setFeedback(null);

    if (isItemUnlocked(item)) {
      setDraftConfig((prev) => ({ ...prev, [item.category]: item.id }));
      return;
    }

    if (buyingId) return;
    if (pointsBalance < item.price) {
      setFeedback({
        type: 'warn',
        text: `Te faltan ${item.price - pointsBalance} pts para "${item.name}". Haz check-in GPS en canchas para ganar más.`,
      });
      return;
    }

    setBuyingId(item.id);
    try {
      const res = await purchaseAvatarItem(item.id);
      const nextBalance =
        typeof res?.points_balance === 'number'
          ? res.points_balance
          : pointsBalance - item.price;

      setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      setPointsBalance(nextBalance);
      setDraftConfig((prev) => ({ ...prev, [item.category]: item.id }));
      setTransactions((prev) => [
        {
          id: `local-${Date.now()}`,
          amount: -item.price,
          reason: 'shop_purchase',
          description: `Compra: ${item.name}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      onProfileUpdated?.({ pointsBalance: nextBalance });
      setFeedback({
        type: 'success',
        text: `¡Compraste "${item.name}"! Pulsa "Guardar avatar" para aplicarlo.`,
      });
    } catch (err) {
      setFeedback({
        type: 'warn',
        text: err?.message || 'No se pudo completar la compra.',
      });
    } finally {
      setBuyingId(null);
    }
  }

  async function handleSaveAvatar() {
    if (!hasUnsavedChanges || isSaving) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const cleanConfig = await equipAvatarConfig(draftConfig);
      setSavedConfig(cleanConfig);
      setDraftConfig(cleanConfig);
      onProfileUpdated?.({ avatarConfig: cleanConfig, pointsBalance });
      setFeedback({
        type: 'success',
        text: 'Avatar guardado en tu Pasaporte.',
      });
    } catch (err) {
      setFeedback({
        type: 'warn',
        text: err?.message || 'No pudimos guardar tu avatar.',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="absolute inset-0 z-[60] flex flex-col bg-surface-subtle"
    >
      {/* Cabecera */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-outline-soft bg-surface px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar tienda"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-ink transition active:scale-95"
        >
          <span className="material-symbols-outlined text-[20px]">
            arrow_back
          </span>
        </button>

        <h1 className="font-display text-base font-extrabold text-ink">
          Avatar y Tienda
        </h1>

        <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-mono text-xs font-extrabold text-amber-900">
          <span className="material-symbols-outlined filled text-[14px] text-amber-600">
            stars
          </span>
          {pointsBalance} pts
        </div>
      </header>

      {/* Vista previa */}
      <div className="shrink-0 border-b border-outline-soft bg-surface px-4 pb-4 pt-3">
        <div className="flex items-center gap-4">
          <div className="relative">
            <PlayerAvatar
              config={draftConfig}
              size={104}
              catalogMap={catalogMap}
              className="drop-shadow-sm"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate font-display text-lg font-extrabold text-ink">
              {currentUser.name}
            </p>
            <p className="truncate font-mono text-xs font-semibold text-ink-muted">
              {currentUser.handle}
            </p>
            <p className="text-[11px] leading-snug text-ink-muted">
              Gana <strong className="text-ink">+50 pts</strong> por check-in en
              reta y <strong className="text-ink">+100 pts</strong> por cancha
              nueva.
            </p>
          </div>
        </div>

        {/* Switch Tienda / Historial */}
        <div className="mt-3 flex rounded-full bg-surface-container p-1">
          <button
            type="button"
            onClick={() => setTab('tienda')}
            className={`flex-1 rounded-full py-1.5 text-xs font-extrabold transition ${
              tab === 'tienda'
                ? 'bg-surface text-ink shadow-soft'
                : 'text-ink-muted'
            }`}
          >
            Personalizar y tienda
          </button>
          <button
            type="button"
            onClick={() => setTab('historial')}
            className={`flex-1 rounded-full py-1.5 text-xs font-extrabold transition ${
              tab === 'historial'
                ? 'bg-surface text-ink shadow-soft'
                : 'text-ink-muted'
            }`}
          >
            Movimientos
          </button>
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div className="shrink-0 px-4 pt-3">
          <p
            className={`rounded-xl px-3 py-2 text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-tint text-emerald-deep'
                : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
            }`}
          >
            {feedback.text}
          </p>
        </div>
      )}

      {/* Contenido */}
      <div className="flex-1 overflow-y-auto p-4 pb-28">
        {isLoading ? (
          <div className="py-12 text-center text-xs font-semibold text-ink-muted">
            Cargando catálogo y puntos...
          </div>
        ) : tab === 'tienda' ? (
          <div className="space-y-4">
            {/* Categorías */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {AVATAR_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-ink text-white shadow-soft'
                        : 'border border-outline-soft bg-surface text-ink-muted'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {cat.icon}
                    </span>
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Cuadrícula de opciones */}
            <div className="grid grid-cols-2 gap-2.5">
              {categoryItems.map((item) => {
                const unlocked = isItemUnlocked(item);
                const selected = draftConfig[item.category] === item.id;
                const isBuying = buyingId === item.id;
                const previewConfig = {
                  ...draftConfig,
                  [item.category]: item.id,
                };

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={Boolean(buyingId)}
                    onClick={() => handleSelectItem(item)}
                    className={`flex flex-col items-center gap-2 rounded-card border p-3 text-center transition active:scale-[0.98] disabled:opacity-70 ${
                      selected
                        ? 'border-emerald-soccer bg-emerald-tint/40 ring-1 ring-emerald-soccer'
                        : 'border-outline-soft bg-surface shadow-soft'
                    }`}
                  >
                    <PlayerAvatar
                      config={previewConfig}
                      size={64}
                      catalogMap={catalogMap}
                    />
                    <div className="w-full">
                      <p className="truncate text-xs font-extrabold text-ink">
                        {item.name}
                      </p>
                      <div className="mt-1 flex items-center justify-center">
                        {selected ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-soccer px-2 py-0.5 text-[10px] font-extrabold text-ink">
                            <span className="material-symbols-outlined filled text-[12px]">
                              check_circle
                            </span>
                            Puesto
                          </span>
                        ) : unlocked ? (
                          <span className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-bold text-ink-muted">
                            {item.isDefault ? 'Gratis' : 'Tuyo'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-amber-900">
                            <span className="material-symbols-outlined filled text-[11px] text-amber-600">
                              stars
                            </span>
                            {isBuying ? 'Comprando...' : `${item.price} pts`}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {transactions.length === 0 ? (
              <div className="rounded-card border border-dashed border-slate-300 bg-surface p-6 text-center">
                <span className="material-symbols-outlined text-3xl text-ink-muted">
                  receipt_long
                </span>
                <p className="mt-2 font-display text-sm font-bold text-ink">
                  Aún no tienes movimientos
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Haz tu primer check-in GPS en una cancha para sumar puntos.
                </p>
              </div>
            ) : (
              transactions.map((tx) => {
                const isGain = tx.amount > 0;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-outline-soft bg-surface px-3.5 py-3 shadow-soft"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-ink">
                        {tx.description || tx.reason}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {formatTxDate(tx.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-extrabold ${
                        isGain ? 'text-emerald-deep' : 'text-red-600'
                      }`}
                    >
                      {isGain ? `+${tx.amount}` : tx.amount} pts
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Barra fija para guardar cambios */}
      {tab === 'tienda' && (
        <div className="absolute inset-x-0 bottom-0 border-t border-outline-soft bg-surface/95 p-4 backdrop-blur">
          <button
            type="button"
            disabled={!hasUnsavedChanges || isSaving}
            onClick={handleSaveAvatar}
            className="w-full rounded-full bg-emerald-soccer py-3 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-ink-muted"
          >
            {isSaving
              ? 'Guardando avatar...'
              : hasUnsavedChanges
              ? 'Guardar avatar'
              : 'Sin cambios por guardar'}
          </button>
        </div>
      )}
    </div>
  );
}