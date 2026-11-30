import React, { useState } from 'react';
import type { VisualKind } from '../types.ts';

interface ProductVisualProps {
  imageUrl?: string;
  visualKind: VisualKind;
  name: string;
  brand?: string;
  className?: string;
}

const IllustrationSvg: React.FC<{ kind: VisualKind }> = ({ kind }) => {
  switch (kind) {
    case 'laje':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F8FAFC" />
          <g transform="translate(24,36)">
            <rect x="0" y="64" width="192" height="22" rx="3" fill="#94A3B8" />
            <rect x="10" y="34" width="54" height="30" rx="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <rect x="68" y="34" width="54" height="30" rx="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <rect x="126" y="34" width="54" height="30" rx="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <path d="M12 34 L22 10 L32 34 M34 34 L44 10 L54 34 M70 34 L80 10 L90 34 M92 34 L102 10 L112 34 M128 34 L138 10 L148 34 M150 34 L160 10 L170 34" stroke="#DC2626" strokeWidth="2.5" fill="none" />
            <line x1="18" y1="10" x2="174" y2="10" stroke="#18181B" strokeWidth="3" />
            <rect x="0" y="88" width="192" height="8" rx="2" fill="#FACC15" />
          </g>
        </svg>
      );
    case 'tinta':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(52,28)">
            <rect x="18" y="26" width="100" height="96" rx="8" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="2.5" />
            <rect x="14" y="18" width="108" height="14" rx="4" fill="#DC2626" />
            <rect x="18" y="56" width="100" height="38" fill="#FACC15" />
            <rect x="36" y="66" width="64" height="8" rx="2" fill="#18181B" />
            <rect x="44" y="79" width="48" height="6" rx="2" fill="#DC2626" />
            <path d="M22 24 C22 -2, 114 -2, 114 24" fill="none" stroke="#71717A" strokeWidth="3.5" />
          </g>
        </svg>
      );
    case 'jet':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(54,24)">
            <rect x="20" y="42" width="42" height="92" rx="6" fill="#DC2626" />
            <rect x="26" y="26" width="30" height="16" rx="3" fill="#18181B" />
            <rect x="35" y="16" width="12" height="10" rx="2" fill="#FACC15" />
            <rect x="20" y="70" width="42" height="36" fill="#FFFFFF" />
            <circle cx="41" cy="88" r="10" fill="#FACC15" />
            <rect x="74" y="42" width="42" height="92" rx="6" fill="#18181B" />
            <rect x="80" y="26" width="30" height="16" rx="3" fill="#FACC15" />
            <rect x="89" y="16" width="12" height="10" rx="2" fill="#FFFFFF" />
            <rect x="74" y="70" width="42" height="36" fill="#FACC15" />
            <circle cx="95" cy="88" r="10" fill="#DC2626" />
          </g>
        </svg>
      );
    case 'cimento':
    case 'saco_argamassa':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F8FAFC" />
          <g transform="translate(46,28)">
            <rect x="8" y="24" width="132" height="96" rx="10" fill="#D6B98C" stroke="#B08D57" strokeWidth="2.5" />
            <rect x="8" y="54" width="132" height="38" fill={kind === 'cimento' ? '#DC2626' : '#18181B'} />
            <rect x="28" y="65" width="92" height="8" rx="2" fill="#FFFFFF" />
            <rect x="44" y="78" width="60" height="6" rx="2" fill="#FACC15" />
            <line x1="20" y1="36" x2="128" y2="36" stroke="#B08D57" strokeWidth="2" strokeDasharray="6 4" />
          </g>
        </svg>
      );
    case 'barril_argamassa':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F8FAFC" />
          <g transform="translate(64,22)">
            <rect x="14" y="24" width="84" height="106" rx="12" fill="#DC2626" />
            <rect x="8" y="16" width="96" height="14" rx="4" fill="#18181B" />
            <rect x="14" y="52" width="84" height="48" fill="#FFFFFF" />
            <rect x="26" y="64" width="60" height="10" rx="2" fill="#18181B" />
            <rect x="34" y="80" width="44" height="8" rx="2" fill="#FACC15" />
            <rect x="10" y="42" width="92" height="5" rx="2" fill="#991B1B" />
            <rect x="10" y="106" width="92" height="5" rx="2" fill="#991B1B" />
          </g>
        </svg>
      );
    case 'pedra':
    case 'areia':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#F8FAFC" />
          <path
            d="M28 138 L86 58 C98 42, 142 42, 154 58 L212 138 Z"
            fill={kind === 'areia' ? '#EAB308' : '#94A3B8'}
          />
          <path
            d="M46 138 L94 72 C104 58, 136 58, 146 72 L194 138 Z"
            fill={kind === 'areia' ? '#FACC15' : '#64748B'}
          />
          <rect x="24" y="138" width="192" height="10" rx="3" fill="#18181B" />
          <rect x="78" y="120" width="84" height="22" rx="4" fill="#DC2626" />
          <text x="120" y="135" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
            1 m³
          </text>
        </svg>
      );
    case 'assento':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <ellipse cx="120" cy="94" rx="64" ry="52" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="4" />
          <ellipse cx="120" cy="96" rx="36" ry="30" fill="#E2E8F0" />
          <rect x="84" y="34" width="72" height="14" rx="4" fill="#18181B" />
        </svg>
      );
    case 'maquita':
    case 'ferramenta':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(38,34)">
            <rect x="16" y="38" width="96" height="44" rx="10" fill="#DC2626" />
            <path d="M36 38 L52 14 L100 14 L108 38" fill="none" stroke="#18181B" strokeWidth="10" strokeLinejoin="round" />
            <circle cx="116" cy="78" r="34" fill="#E2E8F0" stroke="#475569" strokeWidth="4" />
            <circle cx="116" cy="78" r="10" fill="#FACC15" />
            <rect x="20" y="98" width="136" height="10" rx="3" fill="#18181B" />
          </g>
        </svg>
      );
    case 'alicate':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(52,24)">
            <path d="M54 14 L64 46 L76 46 L86 14 L74 12 L69 34 L64 12 Z" fill="#64748B" />
            <circle cx="70" cy="52" r="12" fill="#475569" />
            <path d="M62 60 C52 84, 42 108, 34 134" stroke="#DC2626" strokeWidth="14" strokeLinecap="round" fill="none" />
            <path d="M78 60 C88 84, 98 108, 106 134" stroke="#FACC15" strokeWidth="14" strokeLinecap="round" fill="none" />
          </g>
        </svg>
      );
    case 'chave_fenda':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(56,22)">
            <rect x="28" y="18" width="22" height="54" rx="8" fill="#DC2626" />
            <rect x="28" y="42" width="22" height="14" fill="#FACC15" />
            <rect x="36" y="72" width="6" height="62" fill="#64748B" />
            <rect x="80" y="18" width="22" height="54" rx="8" fill="#FACC15" />
            <rect x="80" y="42" width="22" height="14" fill="#DC2626" />
            <rect x="88" y="72" width="6" height="62" fill="#64748B" />
          </g>
        </svg>
      );
    case 'lixa_parede':
    case 'lixa_ferro':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-full" aria-hidden="true">
          <rect width="240" height="180" fill="#FAFAFA" />
          <g transform="translate(46,24)">
            <rect
              x="16"
              y="18"
              width="104"
              height="104"
              rx="4"
              fill={kind === 'lixa_parede' ? '#FDE047' : '#3F3F46'}
              stroke="#18181B"
              strokeWidth="2"
            />
            <rect
              x="32"
              y="30"
              width="104"
              height="104"
              rx="4"
              fill={kind === 'lixa_parede' ? '#DC2626' : '#18181B'}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text x="84" y="84" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="700">
              {kind === 'lixa_parede' ? 'LIXA PAREDE' : 'LIXA FERRO'}
            </text>
            <text x="84" y="102" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="600">
              FOLHA ABRA.
            </text>
          </g>
        </svg>
      );
  }
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  visualKind,
  name,
  brand,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-zinc-100 ${className}`}>
        <img
          src={imageUrl}
          alt={brand ? `${name} — ${brand}` : name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-50 flex items-center justify-center ${className}`}>
      <IllustrationSvg kind={visualKind} />
    </div>
  );
};
