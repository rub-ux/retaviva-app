export const DEFAULT_AVATAR_CONFIG = {
  bg: 'bg_slate',
  skin: 'skin_warm',
  hair: 'hair_short_dark',
  jersey: 'jersey_emerald',
  accessory: 'acc_none',
};

export const AVATAR_CATEGORIES = [
  { id: 'bg', label: 'Fondo', icon: 'palette' },
  { id: 'skin', label: 'Piel', icon: 'face' },
  { id: 'hair', label: 'Cabello', icon: 'content_cut' },
  { id: 'jersey', label: 'Jersey', icon: 'checkroom' },
  { id: 'accessory', label: 'Accesorio', icon: 'workspace_premium' },
];

// Respaldo visual inmediato (sincronizado con public.avatar_items en Supabase)
export const DEFAULT_AVATAR_ITEMS = [
  // Fondos
  { id: 'bg_slate', category: 'bg', name: 'Gris Estadio', price: 0, isDefault: true, style: { color: '#E2E8F0', accent: '#94A3B8' } },
  { id: 'bg_emerald', category: 'bg', name: 'Cancha Verde', price: 0, isDefault: true, style: { color: '#D1FAE5', accent: '#10B981' } },
  { id: 'bg_orange', category: 'bg', name: 'Duela Basket', price: 60, isDefault: false, style: { color: '#FFEDD5', accent: '#F97316' } },
  { id: 'bg_navy', category: 'bg', name: 'Noche Nocturna', price: 80, isDefault: false, style: { color: '#0F172A', accent: '#10B981' } },
  { id: 'bg_sunset', category: 'bg', name: 'Atardecer', price: 120, isDefault: false, style: { color: '#FDE68A', accent: '#F97316' } },
  { id: 'bg_gold', category: 'bg', name: 'Campeón Dorado', price: 200, isDefault: false, style: { color: '#FEF3C7', accent: '#D97706' } },
  // Piel
  { id: 'skin_light', category: 'skin', name: 'Claro', price: 0, isDefault: true, style: { color: '#F5D0B5', shadow: '#E2B495' } },
  { id: 'skin_warm', category: 'skin', name: 'Cálido', price: 0, isDefault: true, style: { color: '#E8B896', shadow: '#CFA07E' } },
  { id: 'skin_tan', category: 'skin', name: 'Trigueño', price: 0, isDefault: true, style: { color: '#D19B71', shadow: '#B8835B' } },
  { id: 'skin_brown', category: 'skin', name: 'Moreno', price: 0, isDefault: true, style: { color: '#A97149', shadow: '#8F5D3A' } },
  { id: 'skin_deep', category: 'skin', name: 'Oscuro', price: 0, isDefault: true, style: { color: '#6D432B', shadow: '#573420' } },
  // Cabello
  { id: 'hair_none', category: 'hair', name: 'Rapado', price: 0, isDefault: true, style: { color: 'transparent', shape: 'none' } },
  { id: 'hair_short_dark', category: 'hair', name: 'Corto Negro', price: 0, isDefault: true, style: { color: '#1E293B', shape: 'short' } },
  { id: 'hair_short_brown', category: 'hair', name: 'Corto Castaño', price: 0, isDefault: true, style: { color: '#5C3A21', shape: 'short' } },
  { id: 'hair_curly', category: 'hair', name: 'Chino Deportivo', price: 50, isDefault: false, style: { color: '#1E293B', shape: 'curly' } },
  { id: 'hair_ponytail', category: 'hair', name: 'Coleta Activa', price: 50, isDefault: false, style: { color: '#3B2314', shape: 'ponytail' } },
  { id: 'hair_buzz_fade', category: 'hair', name: 'Fade Urbano', price: 70, isDefault: false, style: { color: '#0F172A', shape: 'fade' } },
  { id: 'hair_platinum', category: 'hair', name: 'Rubio Platino', price: 110, isDefault: false, style: { color: '#EAB308', shape: 'short' } },
  // Jerseys
  { id: 'jersey_emerald', category: 'jersey', name: 'Verde Reta', price: 0, isDefault: true, style: { color: '#10B981', trim: '#0F172A', variant: 'solid' } },
  { id: 'jersey_white', category: 'jersey', name: 'Blanco Clásico', price: 0, isDefault: true, style: { color: '#F8FAFC', trim: '#0F172A', variant: 'solid' } },
  { id: 'jersey_orange', category: 'jersey', name: 'Naranja Duela', price: 70, isDefault: false, style: { color: '#F97316', trim: '#FFFFFF', variant: 'stripe' } },
  { id: 'jersey_navy', category: 'jersey', name: 'Azul Marino Pro', price: 90, isDefault: false, style: { color: '#0F172A', trim: '#10B981', variant: 'stripe' } },
  { id: 'jersey_red', category: 'jersey', name: 'Furia Roja', price: 90, isDefault: false, style: { color: '#DC2626', trim: '#FFFFFF', variant: 'stripe' } },
  { id: 'jersey_stripes_mex', category: 'jersey', name: 'Tricolor Local', price: 150, isDefault: false, style: { color: '#15803D', trim: '#FFFFFF', variant: 'tricolor' } },
  { id: 'jersey_gold', category: 'jersey', name: 'Dorado Leyenda', price: 220, isDefault: false, style: { color: '#F59E0B', trim: '#0F172A', variant: 'stripe' } },
  // Accesorios
  { id: 'acc_none', category: 'accessory', name: 'Sin accesorio', price: 0, isDefault: true, style: { type: 'none' } },
  { id: 'acc_headband_white', category: 'accessory', name: 'Cinta Blanca', price: 60, isDefault: false, style: { type: 'headband', color: '#F8FAFC', stroke: '#CBD5E1' } },
  { id: 'acc_headband_orange', category: 'accessory', name: 'Cinta Basket', price: 80, isDefault: false, style: { type: 'headband', color: '#F97316', stroke: '#C2410C' } },
  { id: 'acc_cap_navy', category: 'accessory', name: 'Gorra Marino', price: 110, isDefault: false, style: { type: 'cap', color: '#0F172A', brim: '#1E293B' } },
  { id: 'acc_cap_emerald', category: 'accessory', name: 'Gorra RetaViva', price: 120, isDefault: false, style: { type: 'cap', color: '#10B981', brim: '#047857' } },
  { id: 'acc_glasses', category: 'accessory', name: 'Lentes Deportivos', price: 150, isDefault: false, style: { type: 'glasses', color: '#0F172A', lens: '#38BDF8' } },
  { id: 'acc_headphones', category: 'accessory', name: 'Audífonos Pre-Reta', price: 160, isDefault: false, style: { type: 'headphones', color: '#0F172A', pad: '#10B981' } },
  { id: 'acc_medal', category: 'accessory', name: 'Medalla Check-in', price: 240, isDefault: false, style: { type: 'medal', color: '#F59E0B', ribbon: '#10B981' } },
];

export const DEFAULT_AVATAR_MAP = Object.fromEntries(
  DEFAULT_AVATAR_ITEMS.map((item) => [item.id, item])
);

export function normalizeAvatarConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    bg: typeof src.bg === 'string' && src.bg ? src.bg : DEFAULT_AVATAR_CONFIG.bg,
    skin: typeof src.skin === 'string' && src.skin ? src.skin : DEFAULT_AVATAR_CONFIG.skin,
    hair: typeof src.hair === 'string' && src.hair ? src.hair : DEFAULT_AVATAR_CONFIG.hair,
    jersey: typeof src.jersey === 'string' && src.jersey ? src.jersey : DEFAULT_AVATAR_CONFIG.jersey,
    accessory:
      typeof src.accessory === 'string' && src.accessory
        ? src.accessory
        : DEFAULT_AVATAR_CONFIG.accessory,
  };
}