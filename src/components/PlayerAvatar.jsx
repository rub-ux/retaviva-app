import { useId } from 'react';
import {
  DEFAULT_AVATAR_CONFIG,
  DEFAULT_AVATAR_MAP,
  normalizeAvatarConfig,
} from '../data/avatarCatalog.js';

function getStyle(itemId, fallbackId, catalogMap) {
  return (
    catalogMap?.[itemId]?.style ||
    DEFAULT_AVATAR_MAP[itemId]?.style ||
    DEFAULT_AVATAR_MAP[fallbackId]?.style ||
    {}
  );
}

export default function PlayerAvatar({
  config = null,
  size = 48,
  catalogMap = null,
  className = '',
  label = 'Avatar deportivo',
}) {
  const rawId = useId();
  const clipId = `rv-av-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const cfg = normalizeAvatarConfig(config);
  const bg = getStyle(cfg.bg, DEFAULT_AVATAR_CONFIG.bg, catalogMap);
  const skin = getStyle(cfg.skin, DEFAULT_AVATAR_CONFIG.skin, catalogMap);
  const hair = getStyle(cfg.hair, DEFAULT_AVATAR_CONFIG.hair, catalogMap);
  const jersey = getStyle(cfg.jersey, DEFAULT_AVATAR_CONFIG.jersey, catalogMap);
  const acc = getStyle(cfg.accessory, DEFAULT_AVATAR_CONFIG.accessory, catalogMap);

  const skinColor = skin.color || '#E8B896';
  const skinShadow = skin.shadow || '#CFA07E';
  const hairColor = hair.color || '#1E293B';
  const jerseyColor = jersey.color || '#10B981';
  const jerseyTrim = jersey.trim || '#0F172A';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className={`block shrink-0 select-none ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="49" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* 1. Fondo y líneas sutiles de cancha */}
        <rect width="100" height="100" fill={bg.color || '#E2E8F0'} />
        <circle
          cx="50"
          cy="50"
          r="34"
          fill="none"
          stroke={bg.accent || '#94A3B8'}
          strokeWidth="2"
          opacity="0.22"
        />
        <line
          x1="0"
          y1="50"
          x2="100"
          y2="50"
          stroke={bg.accent || '#94A3B8'}
          strokeWidth="1.5"
          opacity="0.16"
        />

        {/* Coleta trasera si aplica */}
        {hair.shape === 'ponytail' && (
          <g>
            <circle cx="71" cy="36" r="10.5" fill={hairColor} />
            <circle cx="67" cy="34" r="3.2" fill="#10B981" />
          </g>
        )}

        {/* 2. Hombros y Jersey */}
        <path
          d="M14 102 C16 74 30 65 50 65 C70 65 84 74 86 102 Z"
          fill={jerseyColor}
        />

        {jersey.variant === 'stripe' && (
          <g opacity="0.9">
            <rect x="26" y="70" width="5" height="32" fill={jerseyTrim} />
            <rect x="69" y="70" width="5" height="32" fill={jerseyTrim} />
          </g>
        )}

        {jersey.variant === 'tricolor' && (
          <g>
            <rect x="40" y="66" width="6.5" height="36" fill="#FFFFFF" />
            <rect x="46.5" y="66" width="7" height="36" fill="#DC2626" />
            <rect x="53.5" y="66" width="6.5" height="36" fill="#FFFFFF" />
          </g>
        )}

        {/* Cuello de la playera */}
        <path
          d="M37 66 Q50 79 63 66"
          fill="none"
          stroke={jerseyTrim}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* 3. Cuello y sombra */}
        <rect x="42" y="56" width="16" height="15" rx="6" fill={skinColor} />
        <ellipse cx="50" cy="60.5" rx="8" ry="3.2" fill={skinShadow} opacity="0.55" />

        {/* Medalla sobre jersey */}
        {acc.type === 'medal' && (
          <g>
            <path d="M40 65 L50 83 L60 65" fill="none" stroke={acc.ribbon || '#10B981'} strokeWidth="4.5" strokeLinejoin="round" />
            <circle cx="50" cy="86" r="7.5" fill={acc.color || '#F59E0B'} stroke="#FEF3C7" strokeWidth="1.5" />
            <circle cx="50" cy="86" r="3" fill="#FEF3C7" />
          </g>
        )}

        {/* 4. Orejas y Cabeza */}
        <circle cx="31" cy="45" r="4.5" fill={skinShadow} />
        <circle cx="69" cy="45" r="4.5" fill={skinShadow} />
        <ellipse cx="50" cy="43" rx="19" ry="21" fill={skinColor} />

        {/* 5. Rostro minimalista */}
        <ellipse cx="38.5" cy="48.5" rx="3.5" ry="2" fill="#F43F5E" opacity="0.16" />
        <ellipse cx="61.5" cy="48.5" rx="3.5" ry="2" fill="#F43F5E" opacity="0.16" />

        <circle cx="43" cy="44" r="2.2" fill="#0F172A" />
        <circle cx="57" cy="44" r="2.2" fill="#0F172A" />
        <circle cx="43.8" cy="43.2" r="0.7" fill="#FFFFFF" />
        <circle cx="57.8" cy="43.2" r="0.7" fill="#FFFFFF" />

        <path
          d="M44.5 51.5 Q50 56 55.5 51.5"
          fill="none"
          stroke="#1E293B"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* 6. Cabello */}
        {(hair.shape === 'short' || hair.shape === 'ponytail') && (
          <path
            d="M30 41 C29 24 41 19 50 19 C60 19 71 24 70 41 C67 34 62 30 50 30 C39 30 33 34 30 41 Z"
            fill={hairColor}
          />
        )}

        {hair.shape === 'fade' && (
          <g>
            <path
              d="M31 39 C30 24 41 20 50 20 C59 20 70 24 69 39 L66 36 C63 30 57 28 50 28 C43 28 37 30 34 36 Z"
              fill={hairColor}
            />
            <path
              d="M31 39 C31 35 33 32 34 30"
              fill="none"
              stroke={hairColor}
              strokeWidth="2.2"
              opacity="0.35"
            />
            <path
              d="M69 39 C69 35 67 32 66 30"
              fill="none"
              stroke={hairColor}
              strokeWidth="2.2"
              opacity="0.35"
            />
          </g>
        )}

        {hair.shape === 'curly' && (
          <g fill={hairColor}>
            <circle cx="35" cy="30" r="7.5" />
            <circle cx="43" cy="23" r="8" />
            <circle cx="52" cy="22" r="8.5" />
            <circle cx="61" cy="25" r="7.5" />
            <circle cx="66" cy="32" r="7" />
            <circle cx="32" cy="37" r="5" />
            <circle cx="68" cy="37" r="4.8" />
          </g>
        )}

        {/* 7. Accesorios */}
        {acc.type === 'headband' && (
          <path
            d="M30 33 Q50 28 70 33 L70 37.5 Q50 32.5 30 37.5 Z"
            fill={acc.color || '#F8FAFC'}
            stroke={acc.stroke || '#CBD5E1'}
            strokeWidth="0.9"
          />
        )}

        {acc.type === 'cap' && (
          <g>
            <path
              d="M29 36 C28 21 40 16 50 16 C61 16 72 21 71 36 Z"
              fill={acc.color || '#0F172A'}
            />
            <path
              d="M27 35 Q50 28.5 76 34.5 Q74 39.5 64 38.5 Q50 33 27 36.5 Z"
              fill={acc.brim || '#1E293B'}
            />
            <circle cx="50" cy="25.5" r="2.5" fill="#FFFFFF" opacity="0.25" />
          </g>
        )}

        {acc.type === 'glasses' && (
          <g>
            <rect x="34.5" y="39.5" width="13.5" height="9" rx="3" fill={acc.lens || '#38BDF8'} stroke={acc.color || '#0F172A'} strokeWidth="2.2" opacity="0.92" />
            <rect x="52" y="39.5" width="13.5" height="9" rx="3" fill={acc.lens || '#38BDF8'} stroke={acc.color || '#0F172A'} strokeWidth="2.2" opacity="0.92" />
            <line x1="48" y1="43" x2="52" y2="43" stroke={acc.color || '#0F172A'} strokeWidth="2.4" />
            <line x1="36.5" y1="42" x2="40" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
            <line x1="54" y1="42" x2="57.5" y2="46.5" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />
          </g>
        )}

        {acc.type === 'headphones' && (
          <g>
            <path
              d="M29 44 C28 19 72 19 71 44"
              fill="none"
              stroke={acc.color || '#0F172A'}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <rect x="25" y="39" width="7.5" height="14" rx="3.5" fill={acc.color || '#0F172A'} />
            <rect x="29" y="41" width="2.2" height="10" rx="1" fill={acc.pad || '#10B981'} />
            <rect x="67.5" y="39" width="7.5" height="14" rx="3.5" fill={acc.color || '#0F172A'} />
            <rect x="68.8" y="41" width="2.2" height="10" rx="1" fill={acc.pad || '#10B981'} />
          </g>
        )}
      </g>

      {/* Borde limpio tipo sticker */}
      <circle
        cx="50"
        cy="50"
        r="48.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3"
        opacity="0.9"
      />
    </svg>
  );
}