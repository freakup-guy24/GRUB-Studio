import type { PresetInfo } from '../types/theme.ts';

interface PresetMiniPreviewProps {
  preset: PresetInfo;
  wallpaperUrl: string | null;
  accentHex: string;
}

function getSurfaceStyle(preset: PresetInfo) {
  switch (preset.tintMode) {
    case 'mist':
      return {
        bg: 'rgba(232, 230, 238, 0.34)',
        border: 'rgba(255, 255, 255, 0.48)',
        text: '#FFFFFF',
        muted: 'rgba(255, 255, 255, 0.72)',
        divider: 'rgba(255, 255, 255, 0.28)',
      };
    case 'smoke':
      return {
        bg: 'rgba(24, 24, 28, 0.62)',
        border: 'rgba(255, 255, 255, 0.22)',
        text: '#F5F4F8',
        muted: 'rgba(245, 244, 248, 0.56)',
        divider: 'rgba(255, 255, 255, 0.14)',
      };
    case 'plum':
      return {
        bg: 'rgba(30, 20, 40, 0.72)',
        border: 'rgba(216, 180, 254, 0.22)',
        text: '#F7F3FB',
        muted: 'rgba(233, 213, 255, 0.58)',
        divider: 'rgba(255, 255, 255, 0.12)',
      };
    case 'mono':
      return {
        bg: 'rgba(14, 14, 16, 0.78)',
        border: 'rgba(255, 255, 255, 0.18)',
        text: '#FAFAFA',
        muted: 'rgba(255, 255, 255, 0.52)',
        divider: 'rgba(255, 255, 255, 0.12)',
      };
    default:
      return {
        bg: 'rgba(18, 16, 22, 0.74)',
        border: 'rgba(255, 255, 255, 0.16)',
        text: '#F3F1F7',
        muted: 'rgba(243, 241, 247, 0.54)',
        divider: 'rgba(255, 255, 255, 0.1)',
      };
  }
}

export function PresetMiniPreview({ preset, wallpaperUrl, accentHex }: PresetMiniPreviewProps) {
  const s = getSurfaceStyle(preset);
  const pos = preset.position;
  const isRight = pos === 'right';
  const accent = accentHex || preset.accentHex;
  const menuItems = ['Arch Linux', 'Windows', 'Snapshots', 'UEFI'];

  const railAlign = isRight ? 'right-4' : 'left-4';
  const radiusClass =
    preset.defaultOverrides?.pillStyle === 'rounded' ? 'rounded-md' : 'rounded-full';

  return (
    <div className="w-full h-full relative overflow-hidden bg-[#0A090E] select-none">
      {wallpaperUrl && (
        <img
          src={wallpaperUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 35%, rgba(0,0,0,0.06), rgba(8,7,12,0.34))',
        }}
      />

      {/* 1. Obsidian Rail */}
      {preset.archetype === 'obsidian-rail' && (
        <div
          className={`absolute top-3 bottom-3 w-[34%] ${railAlign} rounded-2xl p-2.5 flex flex-col justify-between backdrop-blur-md`}
          style={{
            background: s.bg,
            border: `1px solid ${s.border}`,
            boxShadow: `0 12px 28px rgba(0,0,0,0.45)`,
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 px-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-white/90" />
              <span className="text-[9px] font-semibold tracking-tight" style={{ color: s.text }}>
                GRUB Studio
              </span>
            </div>
            <div className="space-y-1 pt-1">
              {menuItems.map((name, idx) => (
                <div
                  key={name}
                  className={`relative flex items-center gap-1.5 px-2 py-1 ${radiusClass}`}
                  style={
                    idx === 0
                      ? {
                          background: `linear-gradient(90deg, ${accent}38, transparent)`,
                          border: `1px solid ${accent}80`,
                          boxShadow: `0 0 12px ${accent}50`,
                        }
                      : undefined
                  }
                >
                  {idx === 0 && (
                    <span
                      className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-[2px] h-3 rounded-full"
                      style={{ background: accent, boxShadow: `0 0 8px ${accent}` }}
                    />
                  )}
                  <span
                    className="w-2 h-2 rounded-full border"
                    style={{ borderColor: idx === 0 ? '#FFFFFF' : s.muted }}
                  />
                  <span
                    className="text-[8px] truncate"
                    style={{ color: idx === 0 ? '#FFFFFF' : s.muted }}
                  >
                    {name}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-1.5 flex items-center justify-between text-[7px]" style={{ borderTop: `1px solid ${s.divider}`, color: s.muted }}>
            <span>Reboot</span>
            <span>Power Off</span>
          </div>
        </div>
      )}

      {/* 2. Floating Icon Dock + Card */}
      {preset.archetype === 'floating-dock' && (
        <div
          className={`absolute top-3.5 bottom-3.5 flex gap-2 ${
            isRight ? 'right-4 flex-row-reverse' : 'left-4'
          }`}
        >
          <div
            className="w-8 rounded-full py-2.5 flex flex-col items-center justify-between backdrop-blur-md"
            style={{ background: s.bg, border: `1px solid ${s.border}` }}
          >
            <span className="w-2 h-2 rounded-sm bg-white/90" />
            <div className="flex flex-col items-center gap-2">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="w-4 h-4 rounded-full border flex items-center justify-center"
                  style={
                    i === 0
                      ? {
                          borderColor: accent,
                          background: `${accent}30`,
                          boxShadow: `0 0 10px ${accent}80`,
                        }
                      : { borderColor: s.divider }
                  }
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: i === 0 ? '#FFF' : s.muted }} />
                </span>
              ))}
            </div>
            <span className="w-2 h-2 rounded-full" style={{ background: s.muted }} />
          </div>
          <div
            className="w-28 rounded-2xl p-2.5 flex flex-col justify-between backdrop-blur-md"
            style={{ background: s.bg, border: `1px solid ${s.border}` }}
          >
            <div className="space-y-1">
              <div className="text-[8px] font-semibold" style={{ color: s.text }}>
                GRUB Studio
              </div>
              {menuItems.map((name, idx) => (
                <div
                  key={name}
                  className={`px-1.5 py-0.5 text-[7.5px] ${radiusClass}`}
                  style={
                    idx === 0
                      ? {
                          background: `${accent}30`,
                          border: `1px solid ${accent}80`,
                          color: '#FFF',
                        }
                      : { color: s.muted }
                  }
                >
                  {name}
                </div>
              ))}
            </div>
            <div className="h-[2px] rounded-full overflow-hidden" style={{ background: s.divider }}>
              <div className="h-full w-2/3" style={{ background: accent }} />
            </div>
          </div>
        </div>
      )}

      {/* 3. Top Notch Glow Squircle */}
      {preset.archetype === 'top-notch-glow' && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 w-[38%] h-[76%] rounded-3xl p-2.5 flex flex-col justify-between overflow-hidden backdrop-blur-md ${
            pos === 'left' ? 'left-5' : pos === 'right' ? 'right-5' : 'left-1/2 -translate-x-1/2'
          }`}
          style={{
            background: s.bg,
            border: `1px solid ${s.border}`,
            boxShadow: `0 16px 34px rgba(0,0,0,0.52)`,
          }}
        >
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-14 h-[3px] rounded-b-full"
            style={{ background: accent, boxShadow: `0 0 14px 4px ${accent}99` }}
          />
          <div
            className="absolute -top-4 left-1/2 -translate-x-1/2 w-24 h-12 rounded-full blur-xl pointer-events-none"
            style={{ background: `${accent}55` }}
          />
          <div className="flex items-center justify-between relative pt-1">
            <span className="w-3.5 h-3.5 rounded-full border text-[7px] flex items-center justify-center" style={{ borderColor: s.border, color: s.muted }}>
              ‹
            </span>
            <span className="text-[9px] font-semibold" style={{ color: s.text }}>
              GRUB Studio
            </span>
            <span className="w-3.5 h-3.5 rounded-full border text-[7px] flex items-center justify-center" style={{ borderColor: s.border, color: s.muted }}>
              ›
            </span>
          </div>
          <div className="space-y-1.5 relative">
            {menuItems.map((name, idx) => (
              <div key={name} className="flex items-center gap-2 px-1">
                <span
                  className="w-4 h-4 rounded-full text-[7px] font-bold flex items-center justify-center shrink-0"
                  style={
                    idx === 0
                      ? {
                          background: accent,
                          color: '#0C0B10',
                          boxShadow: `0 0 10px ${accent}`,
                        }
                      : { color: s.muted }
                  }
                >
                  {idx + 1}
                </span>
                <span className="text-[8px] truncate" style={{ color: idx === 0 ? '#FFF' : s.muted }}>
                  {name}
                </span>
              </div>
            ))}
          </div>
          <div className="h-[2px] rounded-full" style={{ background: s.divider }}>
            <div className="h-full w-1/2 rounded-full" style={{ background: accent }} />
          </div>
        </div>
      )}

      {/* 4. macOS Frosted Sheet */}
      {preset.archetype === 'macos-frosted' && (
        <div
          className={`absolute top-3 bottom-3 w-[32%] ${railAlign} rounded-xl p-2.5 flex flex-col justify-between backdrop-blur-md`}
          style={{ background: s.bg, border: `1px solid ${s.border}` }}
        >
          <div className="space-y-1.5">
            {preset.defaultOverrides?.showTrafficDots !== false && (
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF5F57]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#FEBC2E]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#28C840]" />
              </div>
            )}
            <div className="text-[9.5px] font-bold tracking-tight" style={{ color: s.text }}>
              GRUB
            </div>
            <div className="pt-1 text-[6.5px] tracking-widest uppercase" style={{ color: s.muted, borderTop: `1px solid ${s.divider}` }}>
              Menu
            </div>
            <div className="space-y-1">
              {menuItems.map((name, idx) => (
                <div key={name} className="relative flex items-center justify-between text-[7.5px] py-0.5 pl-1.5">
                  {idx === 0 && (
                    <span
                      className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-[3px] h-3 rounded-r"
                      style={{ background: accent }}
                    />
                  )}
                  <span style={{ color: idx === 0 ? '#FFFFFF' : s.muted, fontWeight: idx === 0 ? 600 : 400 }}>
                    {name}
                  </span>
                  <span style={{ color: idx === 0 ? s.text : s.muted }}>›</span>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-1.5 flex items-center gap-1.5" style={{ borderTop: `1px solid ${s.divider}` }}>
            <span className="w-4 h-4 rounded-full border flex items-center justify-center text-[6px]" style={{ borderColor: s.border, color: s.text }}>
              L
            </span>
            <div className="leading-none">
              <div className="text-[7px] font-semibold" style={{ color: s.text }}>
                System
              </div>
              <div className="text-[6px]" style={{ color: s.muted }}>
                UEFI
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Liquid Pill Bar + Detached Power Orb */}
      {preset.archetype === 'liquid-pill' && (
        <div className="absolute bottom-4 left-4 right-4 flex items-center gap-2">
          <div
            className="flex-1 h-9 rounded-full px-3 flex items-center justify-between backdrop-blur-lg"
            style={{
              background: s.bg,
              border: `1px solid ${s.border}`,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.26), 0 10px 24px rgba(0,0,0,0.45)',
            }}
          >
            {menuItems.slice(0, 3).map((name, idx) => (
              <span
                key={name}
                className="text-[8px] px-2 py-0.5 rounded-full whitespace-nowrap"
                style={
                  idx === 0
                    ? { background: `${accent}30`, color: '#FFF', border: `1px solid ${accent}80` }
                    : { color: s.muted }
                }
              >
                {name}
              </span>
            ))}
          </div>
          <div
            className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-[10px] backdrop-blur-lg"
            style={{
              background: s.bg,
              border: `1px solid ${s.border}`,
              color: s.text,
            }}
          >
            ⏻
          </div>
        </div>
      )}

      {/* 6. Mist Frost Squircle + Arc Dial */}
      {preset.archetype === 'mist-frost' && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 w-[40%] h-[74%] rounded-3xl p-2.5 flex flex-col justify-between backdrop-blur-xl ${
            pos === 'left' ? 'left-5' : pos === 'right' ? 'right-5' : 'left-1/2 -translate-x-1/2'
          }`}
          style={{
            background: s.bg,
            border: `1px solid ${s.border}`,
            boxShadow: '0 14px 36px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.35)',
          }}
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[9px] font-semibold leading-tight" style={{ color: s.text }}>
                GRUB Studio
              </div>
              <div className="text-[6.5px]" style={{ color: s.muted }}>
                Arch Linux
              </div>
            </div>
            <div className="w-5 h-2.5 rounded-full bg-white/30 p-0.5 flex justify-end">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </div>
          </div>
          <div className="flex flex-col items-center justify-center relative py-1">
            <svg viewBox="0 0 80 42" className="w-16 h-9 overflow-visible">
              <path
                d="M 8 38 A 32 32 0 0 1 72 38"
                fill="none"
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 8 38 A 32 32 0 0 1 48 8"
                fill="none"
                stroke={accent}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <span
              className="absolute bottom-0 w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-semibold"
              style={{
                background: 'rgba(255,255,255,0.24)',
                border: '1px solid rgba(255,255,255,0.45)',
                color: '#FFFFFF',
              }}
            >
              5s
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {['Arch', 'Power'].map((lbl) => (
              <div
                key={lbl}
                className="flex items-center gap-1 px-1 py-0.5 rounded-full"
                style={{ background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.28)' }}
              >
                <span className="w-3 h-3 rounded-full bg-white shrink-0" />
                <span className="text-[6.5px] font-medium truncate text-white">{lbl}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Split Glass */}
      {preset.archetype === 'split-glass' && (
        <>
          <div
            className={`absolute top-3 bottom-11 w-[36%] ${railAlign} rounded-2xl p-2.5 flex flex-col justify-between backdrop-blur-md`}
            style={{ background: s.bg, border: `1px solid ${s.border}` }}
          >
            <div className="space-y-1">
              <div className="text-[8.5px] font-semibold" style={{ color: s.text }}>
                GRUB Studio
              </div>
              {menuItems.slice(0, 3).map((name, idx) => (
                <div
                  key={name}
                  className={`px-2 py-0.5 text-[7.5px] ${radiusClass}`}
                  style={
                    idx === 0
                      ? { background: `${accent}30`, border: `1px solid ${accent}80`, color: '#FFF' }
                      : { color: s.muted }
                  }
                >
                  {name}
                </div>
              ))}
            </div>
            <div className="h-[2px] rounded-full" style={{ background: s.divider }}>
              <div className="h-full w-3/5 rounded-full" style={{ background: accent }} />
            </div>
          </div>
          <div
            className={`absolute bottom-3 w-[36%] ${railAlign} h-6 rounded-xl px-2 flex items-center justify-between text-[7px] backdrop-blur-md`}
            style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.muted }}
          >
            <span>Reboot</span>
            <span>Power Off</span>
          </div>
        </>
      )}

      {/* 8. Minimal Bottom */}
      {preset.archetype === 'minimal-bottom' && (
        <div
          className="absolute bottom-3 left-4 right-4 h-12 rounded-2xl px-3.5 py-2 flex items-center justify-between backdrop-blur-md"
          style={{ background: s.bg, border: `1px solid ${s.border}` }}
        >
          <div className="flex items-center gap-2">
            {menuItems.slice(0, 3).map((name, idx) => (
              <span
                key={name}
                className="text-[8px] px-2 py-1 rounded-full"
                style={
                  idx === 0
                    ? { background: `${accent}30`, border: `1px solid ${accent}80`, color: '#FFF' }
                    : { color: s.muted }
                }
              >
                {name}
              </span>
            ))}
          </div>
          <span className="text-[7px]" style={{ color: s.muted }}>
            5s
          </span>
        </div>
      )}

      {/* 9. Center Card */}
      {preset.archetype === 'center-card' && (
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[48%] h-[72%] rounded-2xl p-3 flex flex-col justify-between backdrop-blur-md"
          style={{ background: s.bg, border: `1px solid ${s.border}` }}
        >
          <div className="space-y-1.5">
            <div className="text-[9px] font-semibold text-center" style={{ color: s.text }}>
              GRUB Studio
            </div>
            {menuItems.slice(0, 3).map((name, idx) => (
              <div
                key={name}
                className={`px-2 py-1 text-[8px] ${radiusClass}`}
                style={
                  idx === 0
                    ? { background: `${accent}30`, border: `1px solid ${accent}80`, color: '#FFF' }
                    : { color: s.muted }
                }
              >
                {name}
              </div>
            ))}
          </div>
          <div className="h-[2px] rounded-full" style={{ background: s.divider }}>
            <div className="h-full w-2/3 rounded-full" style={{ background: accent }} />
          </div>
        </div>
      )}

      {/* 10. Top Island */}
      {preset.archetype === 'top-island' && (
        <div
          className="absolute top-3 left-1/2 -translate-x-1/2 w-[66%] h-9 rounded-full px-3 flex items-center justify-between backdrop-blur-lg"
          style={{ background: s.bg, border: `1px solid ${s.border}` }}
        >
          <span className="text-[8px] font-semibold" style={{ color: s.text }}>
            GRUB
          </span>
          <div className="flex items-center gap-1.5">
            {menuItems.slice(0, 3).map((name, idx) => (
              <span
                key={name}
                className="text-[7px] px-1.5 py-0.5 rounded-full"
                style={
                  idx === 0
                    ? { background: `${accent}35`, color: '#FFF', border: `1px solid ${accent}80` }
                    : { color: s.muted }
                }
              >
                {name.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
