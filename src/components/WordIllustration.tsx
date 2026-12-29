import React, { useState } from 'react';
import { WordEntry } from '../types/vocab';

interface WordIllustrationProps {
  word: WordEntry;
  compact?: boolean;
  className?: string;
}

const SceneSVG: React.FC<{ sceneKey: string }> = ({ sceneKey }) => {
  const teal = '#0F766E';
  const tealMid = '#14B8A6';
  const tealSoft = '#CCFBF1';
  const amber = '#D97706';
  const amberSoft = '#FEF3C7';
  const ink = '#1E293B';
  const slate = '#64748B';
  const sky = '#E6F2F1';
  const sand = '#F3EFE6';

  switch (sceneKey) {
    case 'apple':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <ellipse cx="200" cy="242" rx="74" ry="12" fill="#E2DCD0" />
          <path d="M200 94 C200 68, 224 56, 246 60" fill="none" stroke="#5C3D2E" strokeWidth="7" strokeLinecap="round" />
          <path d="M206 86 C224 60, 260 64, 264 88 C242 98, 218 96, 206 86 Z" fill={tealMid} />
          <path d="M200 108 C170 84, 122 98, 120 156 C118 206, 152 238, 186 238 C194 238, 198 232, 200 232 C202 232, 206 238, 214 238 C248 238, 282 206, 280 156 C278 98, 230 84, 200 108 Z" fill="#D94848" />
          <path d="M150 132 C142 150, 142 172, 148 188" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <circle cx="158" cy="120" r="5" fill="#fff" opacity="0.65" />
        </svg>
      );
    case 'sunny':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#E8F4F5" />
          <circle cx="200" cy="126" r="68" fill={amberSoft} />
          <circle cx="200" cy="126" r="46" fill="#F59E0B" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
            const rad = (a * Math.PI) / 180;
            return (
              <line
                key={a}
                x1={200 + Math.cos(rad) * 58}
                y1={126 + Math.sin(rad) * 58}
                x2={200 + Math.cos(rad) * 76}
                y2={126 + Math.sin(rad) * 76}
                stroke={amber}
                strokeWidth="7"
                strokeLinecap="round"
              />
            );
          })}
          <path d="M0 226 Q110 190 220 226 T400 218 V300 H0 Z" fill="#5EA69E" />
          <path d="M0 248 Q120 224 250 250 T400 238 V300 H0 Z" fill={teal} />
        </svg>
      );
    case 'brave':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <path d="M220 82 L316 146 L296 226 L208 214 Z" fill={amber} opacity="0.9" />
          <path d="M200 54 L274 86 V158 C274 206, 240 236, 200 252 C160 236, 126 206, 126 158 V86 Z" fill={teal} stroke={ink} strokeWidth="6" strokeLinejoin="round" />
          <path d="M200 76 L252 99 V154 C252 190, 228 214, 200 228 C172 214, 148 190, 148 154 V99 Z" fill="#fff" opacity="0.16" />
          <polygon points="200,108 211,134 239,136 218,154 224,182 200,168 176,182 182,154 161,136 189,134" fill={amberSoft} />
        </svg>
      );
    case 'share':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <g transform="translate(-14, 0)">
            <path d="M200 66 A84 84 0 0 0 200 234 Z" fill={amber} />
            <circle cx="164" cy="126" r="10" fill="#B45309" />
            <circle cx="152" cy="176" r="12" fill="#B45309" />
            <circle cx="182" cy="160" r="8" fill={amberSoft} />
          </g>
          <g transform="translate(14, -4)">
            <path d="M200 66 A84 84 0 0 1 200 234 Z" fill={teal} />
            <circle cx="236" cy="122" r="10" fill={tealSoft} />
            <circle cx="246" cy="174" r="12" fill="#134E4A" />
            <circle cx="218" cy="154" r="8" fill={amberSoft} />
          </g>
          <line x1="200" y1="54" x2="200" y2="246" stroke="#fff" strokeWidth="3" strokeDasharray="6 6" />
        </svg>
      );
    case 'kind':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#FBF5EE" />
          <circle cx="200" cy="138" r="82" fill={amberSoft} opacity="0.8" />
          <path d="M200 184 C156 154, 134 128, 134 102 C134 80, 150 66, 170 66 C184 66, 195 74, 200 84 C205 74, 216 66, 230 66 C250 66, 266 80, 266 102 C266 128, 244 154, 200 184 Z" fill="#E05A5A" />
          <path d="M110 218 Q160 198 200 214 Q240 198 290 218 L272 246 H128 Z" fill={teal} />
          <circle cx="122" cy="86" r="6" fill={amber} opacity="0.7" />
          <circle cx="282" cy="96" r="8" fill={tealMid} opacity="0.6" />
        </svg>
      );
    case 'bloom':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <line x1="200" y1="264" x2="200" y2="152" stroke={teal} strokeWidth="9" strokeLinecap="round" />
          <path d="M200 226 C162 212, 146 226, 156 244 C178 244, 194 238, 200 226 Z" fill={tealMid} />
          <path d="M200 206 C238 192, 254 206, 244 224 C222 224, 206 218, 200 206 Z" fill={teal} />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <ellipse
                key={deg}
                cx={200 + Math.cos(rad) * 38}
                cy={128 + Math.sin(rad) * 38}
                rx="26"
                ry="18"
                transform={`rotate(${deg} ${200 + Math.cos(rad) * 38} ${128 + Math.sin(rad) * 38})`}
                fill={deg % 120 === 0 ? '#F59E0B' : amberSoft}
                stroke={amber}
                strokeWidth="2.5"
              />
            );
          })}
          <circle cx="200" cy="128" r="22" fill={amber} />
        </svg>
      );
    case 'honest':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <rect x="150" y="232" width="100" height="16" rx="8" fill={ink} />
          <line x1="200" y1="86" x2="200" y2="232" stroke={ink} strokeWidth="9" strokeLinecap="round" />
          <line x1="106" y1="102" x2="294" y2="102" stroke={teal} strokeWidth="8" strokeLinecap="round" />
          <circle cx="200" cy="102" r="10" fill={amber} />
          {/* Left pan */}
          <line x1="116" y1="104" x2="96" y2="164" stroke={slate} strokeWidth="3" />
          <line x1="116" y1="104" x2="136" y2="164" stroke={slate} strokeWidth="3" />
          <path d="M84 164 H148 Q116 190 84 164 Z" fill={teal} />
          {/* Right pan */}
          <line x1="284" y1="104" x2="264" y2="164" stroke={slate} strokeWidth="3" />
          <line x1="284" y1="104" x2="304" y2="164" stroke={slate} strokeWidth="3" />
          <path d="M252 164 H316 Q284 190 252 164 Z" fill={teal} />
        </svg>
      );
    case 'journey':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <path d="M36 250 C140 210, 220 264, 364 190" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
          <path d="M36 250 C140 210, 220 264, 364 190" fill="none" stroke={slate} strokeWidth="2.5" strokeDasharray="8 8" opacity="0.5" />
          <rect x="164" y="88" width="72" height="28" rx="10" fill="none" stroke={ink} strokeWidth="8" />
          <rect x="116" y="106" width="168" height="122" rx="18" fill={teal} stroke={ink} strokeWidth="5" />
          <rect x="148" y="108" width="18" height="118" fill="#134E4A" opacity="0.35" />
          <rect x="234" y="108" width="18" height="118" fill="#134E4A" opacity="0.35" />
          <circle cx="200" cy="156" r="18" fill={amber} />
          <rect x="176" y="184" width="44" height="22" rx="4" fill={amberSoft} />
        </svg>
      );
    case 'protect':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#E6EFF1" />
          {[96, 148, 252, 304].map((x, i) => (
            <line key={x} x1={x} y1={38 + (i % 2) * 18} x2={x - 10} y2={70 + (i % 2) * 18} stroke={slate} strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />
          ))}
          <path d="M96 154 C96 86, 304 86, 304 154 Z" fill={teal} />
          <line x1="200" y1="76" x2="200" y2="212" stroke={ink} strokeWidth="7" strokeLinecap="round" />
          <path d="M200 212 C200 232, 224 232, 224 214" fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" />
          {/* Sprout safely underneath */}
          <line x1="158" y1="246" x2="158" y2="196" stroke={amber} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="144" cy="202" rx="14" ry="8" transform="rotate(-24 144 202)" fill={tealMid} />
          <ellipse cx="172" cy="194" rx="14" ry="8" transform="rotate(24 172 194)" fill={amber} />
        </svg>
      );
    case 'patient':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <circle cx="152" cy="154" r="64" fill="#fff" stroke={teal} strokeWidth="6" />
          <line x1="152" y1="154" x2="152" y2="112" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <line x1="152" y1="154" x2="180" y2="164" stroke={amber} strokeWidth="5" strokeLinecap="round" />
          <circle cx="152" cy="154" r="6" fill={ink} />
          {/* Calm warm teacup */}
          <rect x="234" y="156" width="68" height="58" rx="12" fill={amber} />
          <path d="M302 168 H314 A14 14 0 0 1 314 198 H302" fill="none" stroke={amber} strokeWidth="6" />
          <path d="M254 142 Q260 128 254 114 M276 142 Q282 128 276 114" fill="none" stroke={tealMid} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'domino':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <ellipse cx="200" cy="242" rx="145" ry="16" fill="#E2DCD0" />
          {/* Standing dominos */}
          <rect x="268" y="108" width="32" height="130" rx="6" fill={ink} />
          <circle cx="284" cy="142" r="5" fill="#fff" />
          <circle cx="284" cy="202" r="5" fill="#fff" />
          <g transform="rotate(-12 222 238)">
            <rect x="206" y="108" width="32" height="130" rx="6" fill={teal} />
            <circle cx="222" cy="138" r="5" fill="#fff" />
            <circle cx="222" cy="176" r="5" fill="#fff" />
            <circle cx="222" cy="208" r="5" fill="#fff" />
          </g>
          <g transform="rotate(-28 164 238)">
            <rect x="148" y="108" width="32" height="130" rx="6" fill={amber} />
            <circle cx="164" cy="146" r="5" fill="#fff" />
            <circle cx="164" cy="196" r="5" fill="#fff" />
          </g>
          <g transform="rotate(-48 112 238)">
            <rect x="96" y="114" width="32" height="124" rx="6" fill="#334155" />
            <circle cx="112" cy="150" r="5" fill={tealSoft} />
            <circle cx="112" cy="204" r="5" fill={tealSoft} />
          </g>
          <path d="M58 106 C76 92, 92 94, 102 106" fill="none" stroke={amber} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M54 124 L68 118" fill="none" stroke={amber} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'puzzle':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <circle cx="200" cy="150" r="96" fill="#fff" opacity="0.7" />
          {/* Left half */}
          <path
            d="M116 96 H196 V126 A22 22 0 1 1 196 174 V204 H116 Z"
            fill={teal}
            transform="translate(-14, 0)"
          />
          {/* Right complementary half */}
          <path
            d="M204 96 H284 V204 H204 V174 A22 22 0 1 0 204 126 Z"
            fill={amber}
            transform="translate(14, -4)"
          />
          <path d="M180 150 H220" stroke="#fff" strokeWidth="3" strokeDasharray="4 4" />
          <circle cx="132" cy="128" r="7" fill={tealSoft} opacity="0.7" />
          <circle cx="268" cy="176" r="7" fill={amberSoft} opacity="0.85" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <circle cx="200" cy="150" r="98" fill={amber} opacity="0.16" />
          <circle cx="200" cy="150" r="82" fill="#fff" stroke={ink} strokeWidth="6" />
          <circle cx="200" cy="150" r="68" fill="none" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="4 6" />
          <polygon points="200,82 216,150 200,142 184,150" fill={amber} />
          <polygon points="200,218 216,150 200,158 184,150" fill={teal} />
          <circle cx="200" cy="150" r="8" fill={ink} />
          <rect x="188" y="54" width="24" height="14" rx="5" fill={ink} />
          <text x="200" y="99" textAnchor="middle" fill={slate} fontSize="11" fontWeight="700" />
          <path d="M200 72 V80 M200 220 V228 M122 150 H130 M270 150 H278" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'anchor':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#E3F0F1" />
          <rect y="198" width="400" height="102" fill="#B6D8D6" />
          <path d="M0 198 Q50 188 100 198 T200 198 T300 198 T400 198" fill="none" stroke="#fff" strokeWidth="4" opacity="0.8" />
          {/* Stationary boat */}
          <path d="M126 168 H274 L252 204 H148 Z" fill={ink} />
          <polygon points="196,86 196,162 254,162" fill="#fff" />
          <polygon points="190,104 190,162 146,162" fill={amber} />
          {/* Anchor */}
          <path d="M162 202 V252" stroke={ink} strokeWidth="4" strokeDasharray="5 5" />
          <circle cx="162" cy="254" r="7" fill="none" stroke={teal} strokeWidth="4" />
          <path d="M148 262 Q162 276 176 262" fill="none" stroke={teal} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="318" cy="76" r="24" fill={amberSoft} />
        </svg>
      );
    case 'cake':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#FBF4EC" />
          <ellipse cx="200" cy="236" rx="122" ry="20" fill="#E6DED2" />
          <rect x="114" y="168" width="172" height="62" rx="10" fill={amberSoft} stroke={amber} strokeWidth="3" />
          <rect x="136" y="122" width="128" height="48" rx="10" fill="#fff" stroke="#E2E8F0" strokeWidth="3" />
          <path d="M136 142 Q152 158 168 142 T200 142 T232 142 T264 142" fill="none" stroke={tealMid} strokeWidth="6" strokeLinecap="round" />
          <path d="M114 198 H286" stroke="#E11D48" strokeWidth="5" opacity="0.28" />
          {/* Strawberries */}
          <circle cx="176" cy="112" r="14" fill="#BE123C" />
          <circle cx="200" cy="102" r="16" fill="#E11D48" />
          <circle cx="224" cy="112" r="14" fill="#BE123C" />
          <path d="M194 86 Q200 78 206 86" fill="none" stroke={teal} strokeWidth="4" strokeLinecap="round" />
          <circle cx="195" cy="96" r="2" fill="#FECDD3" />
          <circle cx="204" cy="105" r="2" fill="#FECDD3" />
        </svg>
      );
    case 'roundtable':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <circle cx="200" cy="150" r="78" fill={teal} />
          <circle cx="200" cy="150" r="56" fill="#134E4A" opacity="0.2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 200 + Math.cos(rad) * 102;
            const cy = 150 + Math.sin(rad) * 102;
            return (
              <g key={deg}>
                <circle cx={cx} cy={cy} r="18" fill={deg % 120 === 0 ? amber : '#fff'} stroke={ink} strokeWidth="3" />
                <circle cx={200 + Math.cos(rad) * 44} cy={150 + Math.sin(rad) * 44} r="5" fill="#fff" opacity="0.8" />
              </g>
            );
          })}
          <rect x="180" y="138" width="40" height="24" rx="4" fill="#fff" opacity="0.92" />
          <path d="M188 147 H212 M188 154 H204" stroke={teal} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'mountain':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <circle cx="298" cy="78" r="28" fill={amberSoft} />
          <polygon points="30,260 165,112 290,260" fill="#94B4B1" />
          <polygon points="120,260 245,84 378,260" fill={teal} />
          <polygon points="245,84 214,128 240,120 264,136 276,128" fill="#fff" opacity="0.9" />
          {/* Flag at summit */}
          <line x1="245" y1="84" x2="245" y2="48" stroke={ink} strokeWidth="3" />
          <polygon points="245,48 282,58 245,70" fill={amber} />
          {/* Footsteps path */}
          <path
            d="M154 256 C176 232, 168 206, 206 186 C228 174, 224 146, 240 128"
            fill="none"
            stroke="#fff"
            strokeWidth="4"
            strokeDasharray="6 8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'crossroad':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#EAEFF1" />
          <path d="M180 300 V158 Q180 128 80 100 L64 96" fill="none" stroke={ink} strokeWidth="34" strokeOpacity="0.12" />
          <path d="M220 300 V158 Q220 128 320 100 L336 96" fill="none" stroke={ink} strokeWidth="34" strokeOpacity="0.12" />
          {/* Signpost */}
          <rect x="193" y="84" width="14" height="172" rx="4" fill={ink} />
          <polygon points="200,98 296,98 312,116 296,134 200,134" fill={amber} />
          <polygon points="200,144 104,144 88,162 104,180 200,180" fill={teal} />
          <circle cx="200" cy="84" r="9" fill={amberSoft} stroke={ink} strokeWidth="3" />
          <ellipse cx="106" cy="70" rx="34" ry="12" fill="#fff" opacity="0.7" />
          <ellipse cx="300" cy="72" rx="36" ry="12" fill="#fff" opacity="0.7" />
        </svg>
      );
    case 'hourglass':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <rect x="136" y="60" width="128" height="14" rx="7" fill={ink} />
          <rect x="136" y="226" width="128" height="14" rx="7" fill={ink} />
          <path d="M150 74 C150 132, 194 140, 194 150 C194 160, 150 168, 150 226 H250 C250 168, 206 160, 206 150 C206 140, 250 132, 250 74 Z" fill="#fff" stroke={teal} strokeWidth="4" />
          <path d="M164 114 H236 C224 134, 206 140, 200 144 C194 140, 176 134, 164 114 Z" fill={amber} opacity="0.85" />
          <path d="M162 222 H238 L200 182 Z" fill={amber} />
          <line x1="200" y1="146" x2="200" y2="184" stroke={amber} strokeWidth="3" strokeDasharray="3 4" />
        </svg>
      );
    case 'horizon':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#FDEFD8" />
          <circle cx="200" cy="176" r="56" fill={amber} opacity="0.88" />
          <path d="M0 190 Q90 156 190 186 T400 170 V300 H0 Z" fill="#4E9A94" />
          <path d="M0 224 Q110 194 220 220 T400 202 V300 H0 Z" fill={teal} />
          <path d="M0 256 H400 V300 H0 Z" fill={ink} opacity="0.88" />
          <circle cx="106" cy="96" r="14" fill="#fff" opacity="0.55" />
          <circle cx="312" cy="82" r="20" fill="#fff" opacity="0.45" />
          <line x1="60" y1="178" x2="340" y2="178" stroke="#fff" strokeWidth="2" opacity="0.35" />
        </svg>
      );
    case 'checklist':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <rect x="122" y="48" width="156" height="204" rx="14" fill="#fff" stroke="#CBD5E1" strokeWidth="4" />
          <rect x="166" y="36" width="68" height="26" rx="8" fill={ink} />
          {[96, 144, 192].map((y, idx) => (
            <g key={y}>
              <rect x="148" y={y} width="26" height="26" rx="6" fill={idx < 2 ? teal : amberSoft} />
              {idx < 2 && (
                <path d={`M154 ${y + 13} L159 ${y + 18} L168 ${y + 8}`} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              )}
              <rect x="188" y={y + 6} width={idx === 1 ? 66 : 56} height="14" rx="7" fill="#E2E8F0" />
            </g>
          ))}
        </svg>
      );
    case 'magnifier':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <path d="M96 206 C100 130, 160 96, 224 114" fill="none" stroke={teal} strokeWidth="6" strokeLinecap="round" opacity="0.25" />
          {/* Leaf */}
          <path d="M126 174 C150 118, 222 118, 232 168 C196 194, 152 192, 126 174 Z" fill={tealMid} opacity="0.85" />
          {/* Magnifier lens */}
          <line x1="226" y1="186" x2="292" y2="248" stroke={ink} strokeWidth="18" strokeLinecap="round" />
          <circle cx="182" cy="146" r="64" fill="#fff" fillOpacity="0.45" stroke={amber} strokeWidth="10" />
          <path d="M150 120 A40 40 0 0 1 190 102" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#FBF5EE" />
          <circle cx="154" cy="150" r="62" fill={teal} opacity="0.82" />
          <circle cx="246" cy="150" r="62" fill={amber} opacity="0.78" />
          <circle cx="200" cy="150" r="32" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 6" />
          <circle cx="200" cy="150" r="88" fill="none" stroke={ink} strokeWidth="2" opacity="0.12" />
          <circle cx="200" cy="150" r="110" fill="none" stroke={ink} strokeWidth="2" opacity="0.08" />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <polygon points="40,86 356,232 40,232" fill={teal} opacity="0.18" />
          <line x1="40" y1="86" x2="356" y2="232" stroke={ink} strokeWidth="4" />
          <circle cx="244" cy="150" r="30" fill={amber} />
          <path d="M98 86 Q150 96 196 126" fill="none" stroke={teal} strokeWidth="5" strokeLinecap="round" strokeDasharray="8 8" />
          <path d="M290 176 L328 194" stroke={amber} strokeWidth="5" strokeLinecap="round" />
          <path d="M300 156 L338 174" stroke={teal} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'ripple':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#E6F3F2" />
          <ellipse cx="200" cy="158" rx="146" ry="74" fill="none" stroke={teal} strokeWidth="2" opacity="0.18" />
          <ellipse cx="200" cy="158" rx="108" ry="54" fill="none" stroke={teal} strokeWidth="2.5" opacity="0.32" />
          <ellipse cx="200" cy="158" rx="70" ry="34" fill="none" stroke={teal} strokeWidth="3" opacity="0.52" />
          <ellipse cx="200" cy="158" rx="34" ry="16" fill="none" stroke={tealMid} strokeWidth="3.5" opacity="0.82" />
          <circle cx="200" cy="112" r="8" fill={amber} />
          <line x1="200" y1="124" x2="200" y2="148" stroke={amber} strokeWidth="2" strokeDasharray="3 4" />
        </svg>
      );
    case 'lightbulb':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <circle cx="200" cy="134" r="84" fill={amberSoft} />
          <path d="M200 68 C160 68 136 96 136 132 C136 158 156 174 168 196 H232 C244 174 264 158 264 132 C264 96 240 68 200 68 Z" fill={amber} />
          <rect x="172" y="198" width="56" height="14" rx="6" fill={ink} />
          <rect x="178" y="218" width="44" height="12" rx="6" fill={teal} />
          <path d="M182 140 Q200 112 218 140" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          {[0, 45, 90, 135, 180].map((a) => {
            const rad = ((a + 180) * Math.PI) / 180;
            return (
              <line
                key={a}
                x1={200 + Math.cos(rad) * 86}
                y1={132 + Math.sin(rad) * 86}
                x2={200 + Math.cos(rad) * 102}
                y2={132 + Math.sin(rad) * 102}
                stroke={amber}
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.65"
              />
            );
          })}
        </svg>
      );
    case 'origami':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#ECEFF1" />
          <polygon points="200,56 290,148 200,192" fill={teal} />
          <polygon points="200,56 110,148 200,192" fill={tealMid} />
          <polygon points="200,192 290,148 200,248" fill={amber} />
          <polygon points="200,192 110,148 200,248" fill="#F59E0B" />
          <polygon points="200,110 246,154 200,192 154,154" fill="#fff" opacity="0.22" />
        </svg>
      );
    case 'leafcycle':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <circle cx="200" cy="150" r="88" fill="#fff" opacity="0.7" />
          <path d="M128 150 A72 72 0 0 1 258 106" fill="none" stroke={teal} strokeWidth="14" strokeLinecap="round" />
          <path d="M272 150 A72 72 0 0 1 142 194" fill="none" stroke={amber} strokeWidth="14" strokeLinecap="round" />
          <path d="M174 166 C182 126, 224 114, 232 142 C214 166, 188 172, 174 166 Z" fill={tealMid} />
        </svg>
      );
    case 'desk':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <rect x="64" y="198" width="272" height="18" rx="6" fill={ink} />
          <rect x="92" y="216" width="16" height="52" rx="4" fill="#334155" />
          <rect x="292" y="216" width="16" height="52" rx="4" fill="#334155" />
          {/* Open notebook */}
          <rect x="128" y="148" width="114" height="50" rx="6" fill="#fff" stroke={teal} strokeWidth="3" />
          <line x1="185" y1="150" x2="185" y2="196" stroke="#CBD5E1" strokeWidth="2" />
          {/* Lamp */}
          <path d="M286 198 V116 L246 84" fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" />
          <polygon points="222,102 268,74 260,116" fill={amber} />
          <circle cx="110" cy="182" r="14" fill={tealSoft} />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#F1F5F9" />
          <path d="M132 232 C132 108, 268 108, 268 232 Z" fill="#fff" fillOpacity="0.65" stroke={teal} strokeWidth="4" />
          <path d="M200 220 V156" stroke={teal} strokeWidth="6" strokeLinecap="round" />
          <path d="M200 176 C178 156, 166 168, 174 186 C188 186, 196 182, 200 176 Z" fill={tealMid} />
          <path d="M200 166 C222 146, 234 158, 226 176 C212 176, 204 172, 200 166 Z" fill={teal} />
          <path d="M168 126 L184 152 L172 164" fill="none" stroke={amber} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'scissors':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <line x1="120" y1="150" x2="290" y2="150" stroke={teal} strokeWidth="4" strokeDasharray="8 8" />
          <g transform="translate(200,150) rotate(-18)">
            <circle cx="-54" cy="-26" r="24" fill="none" stroke={amber} strokeWidth="10" />
            <circle cx="-54" cy="26" r="24" fill="none" stroke={amber} strokeWidth="10" />
            <line x1="-32" y1="-16" x2="88" y2="26" stroke={ink} strokeWidth="10" strokeLinecap="round" />
            <line x1="-32" y1="16" x2="88" y2="-26" stroke={teal} strokeWidth="10" strokeLinecap="round" />
            <circle cx="8" cy="0" r="6" fill="#fff" />
          </g>
        </svg>
      );
    case 'feather':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <path d="M98 226 C126 116, 218 68, 298 68 C294 148, 240 206, 134 214" fill={tealMid} opacity="0.88" />
          <path d="M84 242 C156 178, 222 130, 298 68" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M110 250 Q198 266 296 248" fill="none" stroke={amber} strokeWidth="3" strokeDasharray="6 6" opacity="0.7" />
        </svg>
      );
    case 'cassette':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#FBF2E6" />
          <rect x="88" y="78" width="224" height="144" rx="18" fill={ink} />
          <rect x="108" y="96" width="184" height="82" rx="8" fill={amberSoft} />
          <rect x="108" y="96" width="184" height="24" rx="6" fill={amber} />
          <circle cx="154" cy="148" r="20" fill={ink} />
          <circle cx="154" cy="148" r="8" fill="#fff" />
          <circle cx="246" cy="148" r="20" fill={ink} />
          <circle cx="246" cy="148" r="8" fill="#fff" />
          <rect x="178" y="138" width="44" height="20" rx="4" fill={teal} />
        </svg>
      );
    case 'prism':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={ink} />
          <line x1="36" y1="168" x2="174" y2="146" stroke="#fff" strokeWidth="8" opacity="0.92" />
          <polygon points="200,72 268,208 132,208" fill="#fff" fillOpacity="0.16" stroke={tealSoft} strokeWidth="4" />
          <line x1="230" y1="138" x2="368" y2="112" stroke="#F59E0B" strokeWidth="6" />
          <line x1="238" y1="152" x2="368" y2="152" stroke="#2DD4BF" strokeWidth="6" />
          <line x1="246" y1="168" x2="368" y2="194" stroke="#60A5FA" strokeWidth="6" />
        </svg>
      );
    case 'sprout':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <circle cx="200" cy="186" r="54" fill="none" stroke={ink} strokeWidth="18" strokeDasharray="24 14" />
          <circle cx="200" cy="186" r="32" fill="#fff" />
          <path d="M200 186 V96" stroke={teal} strokeWidth="7" strokeLinecap="round" />
          <path d="M200 132 C164 102, 146 122, 158 148 C178 148, 192 142, 200 132 Z" fill={tealMid} />
          <path d="M200 112 C236 82, 254 102, 242 128 C222 128, 208 122, 200 112 Z" fill={amber} />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill="#F8FAFC" />
          {[0, 1, 2, 3, 4].map((i) => (
            <React.Fragment key={i}>
              <line x1={80 + i * 60} y1="54" x2={80 + i * 60} y2="246" stroke="#CBD5E1" strokeWidth="2" />
              <line x1="80" y1={54 + i * 48} x2="320" y2={54 + i * 48} stroke="#CBD5E1" strokeWidth="2" />
            </React.Fragment>
          ))}
          <rect x="140" y="102" width="120" height="96" fill={tealSoft} fillOpacity="0.6" stroke={teal} strokeWidth="4" />
          <circle cx="140" cy="102" r="7" fill={amber} />
          <circle cx="260" cy="198" r="7" fill={amber} />
        </svg>
      );
    case 'garden':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <circle cx="300" cy="78" r="34" fill={amberSoft} />
          <polygon points="156,192 244,192 228,250 172,250" fill={amber} />
          <path d="M200 192 V98" stroke={teal} strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="164" cy="144" rx="34" ry="18" transform="rotate(-28 164 144)" fill={tealMid} />
          <ellipse cx="236" cy="136" rx="34" ry="18" transform="rotate(28 236 136)" fill={teal} />
          <ellipse cx="176" cy="104" rx="28" ry="14" transform="rotate(-38 176 104)" fill="#2DD4BF" />
          <ellipse cx="226" cy="96" rx="26" ry="14" transform="rotate(34 226 96)" fill={tealMid} />
        </svg>
      );
    case 'spark':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <path d="M174 62 H226 V114 L276 226 A14 14 0 0 1 263 246 H137 A14 14 0 0 1 124 226 L174 114 Z" fill="#fff" stroke={ink} strokeWidth="4" />
          <path d="M148 184 H252 L268 232 A10 10 0 0 1 258 242 H142 A10 10 0 0 1 132 232 Z" fill={tealMid} />
          <circle cx="182" cy="212" r="10" fill="#fff" opacity="0.6" />
          <circle cx="218" cy="196" r="7" fill={amberSoft} />
          <circle cx="200" cy="152" r="9" fill={amber} />
          <circle cx="200" cy="116" r="5" fill={amber} opacity="0.7" />
        </svg>
      );
    case 'swiss':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <g transform="translate(200,154) rotate(-22)">
            <rect x="-12" y="-110" width="24" height="106" rx="8" fill={tealMid} />
          </g>
          <g transform="translate(200,154) rotate(26)">
            <rect x="-10" y="-112" width="20" height="108" rx="4" fill={amber} />
          </g>
          <rect x="114" y="138" width="172" height="52" rx="26" fill={teal} />
          <circle cx="144" cy="164" r="10" fill="#fff" opacity="0.85" />
          <circle cx="256" cy="164" r="10" fill="#fff" opacity="0.85" />
          <rect x="176" y="158" width="48" height="12" rx="6" fill="#134E4A" opacity="0.4" />
        </svg>
      );
    case 'bridge':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sky} />
          <rect y="206" width="400" height="94" fill="#99D5D0" />
          <path d="M52 152 H348 V184 H52 Z" fill={ink} />
          <path d="M52 184 H116 A84 64 0 0 1 284 184 H348 V224 H270 A70 50 0 0 0 130 224 H52 Z" fill={teal} />
          <line x1="72" y1="138" x2="328" y2="138" stroke={amber} strokeWidth="6" strokeLinecap="round" />
          <line x1="120" y1="138" x2="120" y2="154" stroke={amber} strokeWidth="4" />
          <line x1="200" y1="138" x2="200" y2="154" stroke={amber} strokeWidth="4" />
          <line x1="280" y1="138" x2="280" y2="154" stroke={amber} strokeWidth="4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <rect width="400" height="300" fill={sand} />
          <rect x="92" y="68" width="216" height="164" rx="18" fill="#fff" stroke={teal} strokeWidth="3" />
          <rect x="124" y="102" width="112" height="14" rx="7" fill={tealSoft} />
          <rect x="124" y="132" width="152" height="10" rx="5" fill="#E2E8F0" />
          <circle cx="256" cy="186" r="24" fill={amberSoft} />
          <path d="M124 202 L166 164 L204 196 L236 172 L272 202" fill="none" stroke={teal} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const WordIllustration: React.FC<WordIllustrationProps> = ({
  word,
  compact = false,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (word.imageUrl && !imgError) {
    return (
      <div
        className={`relative overflow-hidden bg-[#F1EFEA] ${compact ? 'rounded-xl aspect-[4/3]' : 'rounded-2xl aspect-[4/3]'} ${className}`}
      >
        <img
          src={word.imageUrl}
          alt={`${word.word} 趣味图解`}
          referrerPolicy="no-referrer"
          loading={compact ? 'lazy' : 'eager'}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#F3EFE6] ${compact ? 'rounded-xl aspect-[4/3]' : 'rounded-2xl aspect-[4/3]'} ${className}`}
      role="img"
      aria-label={`${word.word} 图解`}
    >
      <SceneSVG sceneKey={word.sceneKey} />
    </div>
  );
};
