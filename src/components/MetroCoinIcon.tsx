import React from 'react';

interface MetroLogoProps {
  className?: string;
  size?: number;
}

/**
 * 捷運航天站 極簡風官方專屬標誌 (Minimalist Metro Logo)
 * 極簡幾何雙向流線軌道與現代科技捷運符號，乾淨利落、富有速度感
 */
export const MetroLogo: React.FC<MetroLogoProps> = ({ className = 'w-6 h-6', size }) => {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={size ? { width: size, height: size } : undefined}
    >
      <defs>
        <linearGradient id="minimalMetroGrad" x1="10" y1="10" x2="90" y2="90" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="0.6" stopColor="#0070BD" />
          <stop offset="1" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      {/* Outer Sleek Ring */}
      <circle cx="50" cy="50" r="42" stroke="url(#minimalMetroGrad)" strokeWidth="4.5" />

      {/* Minimal Dynamic Twin Interlocking Metro Rails (M Shape) */}
      <path
        d="M28 66V42C28 34 35 28 43 28H45C50 28 54 31 56 35L68 56"
        stroke="url(#minimalMetroGrad)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M72 34V58C72 66 65 72 57 72H55C50 72 46 69 44 65L32 44"
        stroke="#38BDF8"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Central High-Speed Core Node */}
      <circle cx="50" cy="50" r="5.5" fill="#38BDF8" />
    </svg>
  );
};

interface MetroCoinIconProps {
  className?: string;
  size?: number;
  showShadow?: boolean;
}

/**
 * 捷運幣 (Metro Coin) 實體金幣徽章
 * 極簡風金色圓幣，中央壓印極簡捷運航天站鋼印
 */
export const MetroCoinIcon: React.FC<MetroCoinIconProps> = ({
  className = 'w-5 h-5',
  size,
  showShadow = true,
}) => {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={size ? { width: size, height: size } : undefined}
    >
      <defs>
        <linearGradient id="minimalCoinGold" x1="15" y1="15" x2="85" y2="85" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE68A" />
          <stop offset="0.3" stopColor="#F59E0B" />
          <stop offset="0.8" stopColor="#D97706" />
          <stop offset="1" stopColor="#92400E" />
        </linearGradient>

        <linearGradient id="minimalCoinStamp" x1="25" y1="25" x2="75" y2="75" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF3C7" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>

        <filter id="coinMinimalFilter" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="1" dy="1.5" stdDeviation="1" floodColor="#78350F" floodOpacity="0.8" />
        </filter>
      </defs>

      {/* Shadow */}
      {showShadow && <circle cx="50" cy="53" r="44" fill="#000000" opacity="0.3" filter="blur(2px)" />}

      {/* Outer Coin Body */}
      <circle cx="50" cy="50" r="44" fill="url(#minimalCoinGold)" stroke="#FEF3C7" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="38" stroke="#B45309" strokeWidth="1.2" opacity="0.75" />

      {/* Minimalist Embossed Metro Transit Symbol in center */}
      <g filter="url(#coinMinimalFilter)">
        <path
          d="M32 62V44C32 37 38 32 45 32C49 32 52 34 54 38L64 54"
          stroke="url(#minimalCoinStamp)"
          strokeWidth="4.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M68 38V56C68 63 62 68 55 68C51 68 48 66 46 62L36 46"
          stroke="url(#minimalCoinStamp)"
          strokeWidth="4.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="4.2" fill="#FEF3C7" />
      </g>
    </svg>
  );
};
