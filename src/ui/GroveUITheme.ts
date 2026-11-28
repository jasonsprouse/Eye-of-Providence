import * as xb from 'xrblocks';

/**
 * Shared museum-grade Obsidian & Burnished Brass visual tokens for all XR Blocks
 * spatial UI surfaces (overlays, floating Grove Menu, wrist menu, and exhibition cards).
 */
export const GROVE_UI = {
  surfaceBg: 'rgba(11, 14, 19, 0.91)',
  surfaceElevatedBg: 'rgba(18, 23, 31, 0.94)',
  subtleFill: 'rgba(255, 255, 255, 0.055)',
  subtleHoverFill: 'rgba(255, 255, 255, 0.12)',
  hairline: 'rgba(255, 255, 255, 0.11)',
  hairlineSoft: 'rgba(255, 255, 255, 0.07)',
  textPrimary: '#f8fafc',
  textBody: '#cbd5e1',
  textMuted: '#94a3b8',
  accentGold: '#d4a24c',
  accentGoldSoft: 'rgba(212, 162, 76, 0.22)',
  accentGoldBorder: 'rgba(212, 162, 76, 0.55)',
  accentGoldText: '#0b0e13',
  accentEmerald: '#34d399',
  accentEmeraldSoft: 'rgba(16, 185, 129, 0.24)',
  accentEmeraldBorder: 'rgba(52, 211, 153, 0.55)',
} as const;

/**
 * Applies the unified Obsidian & Burnished Brass theme to XR Blocks' built-in
 * spatial UI renderer so every card, overlay, button, and slider shares crisp
 * proportions, hairline borders, and balanced contrast.
 */
export function applyGroveUITheme(): void {
  xb.ui.setTheme({
    borderRadius: 16,
    colors: {
      surface: GROVE_UI.surfaceBg,
      raisedSurface: GROVE_UI.surfaceElevatedBg,
      primary: GROVE_UI.accentGold,
      primaryText: GROVE_UI.accentGoldText,
      text: GROVE_UI.textPrimary,
      secondaryText: GROVE_UI.textMuted,
      outline: GROVE_UI.hairline,
      sliderTrack: 'rgba(255, 255, 255, 0.16)',
      disabledSurface: 'rgba(255, 255, 255, 0.03)',
      disabledText: 'rgba(148, 163, 184, 0.45)',
    },
    styles: {
      surface: {
        backgroundColor: GROVE_UI.surfaceBg,
        borderWidth: 1,
        borderColor: GROVE_UI.hairline,
        borderRadius: 18,
      },
      button: {
        height: 40,
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 14,
        paddingRight: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: GROVE_UI.hairline,
        backgroundColor: GROVE_UI.subtleFill,
        color: GROVE_UI.textPrimary,
        fontSize: 13,
        fontWeight: 'medium',
        ':hover': {
          backgroundColor: GROVE_UI.subtleHoverFill,
          borderColor: GROVE_UI.accentGoldBorder,
        },
        ':active': {
          backgroundColor: GROVE_UI.accentGoldSoft,
          borderColor: GROVE_UI.accentGold,
        },
      },
      text: {
        color: GROVE_UI.textPrimary,
      },
      slider: {
        height: 36,
        borderRadius: 10,
      },
    },
  });
}

/** Creates a quiet 1px architectural hairline divider for spatial panels. */
export function createHairlineDivider(): xb.UIPanel {
  return new xb.UIPanel({
    pointerEvents: 'none',
    style: {
      width: '100%',
      height: 1,
      backgroundColor: GROVE_UI.hairlineSoft,
    },
  });
}
