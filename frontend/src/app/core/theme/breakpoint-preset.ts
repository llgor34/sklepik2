import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// Only maps PrimeNG's tokens to the colour variables of styles.css and to its own palette.
const primary = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => [step, `{blue.${step}}`]),
);

// Aura builds fields, text, panels, dialogs and the secondary severity from these.
const surface = {
  0: 'var(--bp-text)',
  50: 'var(--bp-text)',
  100: 'var(--bp-text)',
  200: 'var(--bp-text)',
  300: 'var(--bp-muted)',
  400: 'var(--bp-muted)',
  500: 'var(--bp-muted)',
  600: 'var(--bp-field-border)',
  700: 'var(--bp-line)',
  800: 'var(--bp-selected)',
  900: 'var(--bp-panel)',
  950: 'var(--bp-bg)',
};

const dark = {
  surface,
  highlight: {
    background: 'var(--bp-selected)',
    focusBackground: 'var(--bp-selected)',
    color: 'var(--bp-text)',
    focusColor: 'var(--bp-text)',
  },
  formField: { invalidBorderColor: 'var(--bp-danger)', shadow: 'none' },
};

// Aura's hover on outlined and text buttons is too faint to be seen on a panel.
const tint = (color: string) => ({
  hoverBackground: `color-mix(in srgb, ${color}, transparent 88%)`,
  activeBackground: `color-mix(in srgb, ${color}, transparent 82%)`,
});
const hover = {
  primary: tint('{primary.color}'),
  secondary: tint('{surface.400}'),
  success: tint('{green.400}'),
  info: tint('{sky.400}'),
  warn: tint('{orange.400}'),
  danger: tint('{red.400}'),
};

const button = {
  colorScheme: { dark: { outlined: hover, text: hover } },
  root: { paddingX: '1.5rem' },
};

// Aura's messages are yellow for a warning and blue for information; the statuses are not.
const message = {
  colorScheme: {
    dark: {
      success: { simple: { color: 'var(--bp-success)' } },
      info: { simple: { color: '{sky.400}' } },
      warn: { simple: { color: 'var(--bp-warning)' } },
      error: { simple: { color: 'var(--bp-danger)' } },
    },
  },
  text: { fontWeight: '600' },
};

export const BreakPointPreset = definePreset(Aura, {
  semantic: {
    primary,
    focusRing: { width: '2px', style: 'solid', color: 'var(--bp-accent)', offset: '2px' },
    formField: { paddingX: '1rem', paddingY: '0.6875rem', borderRadius: '6px' },
    colorScheme: { dark },
  },
  components: { button, message },
});
