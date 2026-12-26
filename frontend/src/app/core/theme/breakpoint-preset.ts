import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

// Only maps PrimeNG's tokens to the colour variables of styles.css.
const focusRing = { width: '2px', style: 'solid', color: 'var(--bp-focus)', offset: '2px' };
const plain = { hoverBackground: 'var(--bp-selected)', activeBackground: 'var(--bp-selected)' };
const field = {
  background: 'var(--bp-panel)',
  disabledBackground: 'var(--bp-panel)',
  filledBackground: 'var(--bp-panel)',
  filledHoverBackground: 'var(--bp-panel)',
  filledFocusBackground: 'var(--bp-panel)',
  borderColor: 'var(--bp-field-border)',
  hoverBorderColor: 'var(--bp-outline)',
  focusBorderColor: 'var(--bp-focus)',
  invalidBorderColor: 'var(--bp-danger)',
  color: 'var(--bp-text)',
  disabledColor: 'var(--bp-muted)',
  placeholderColor: 'var(--bp-muted)',
  invalidPlaceholderColor: 'var(--bp-danger)',
  floatLabelColor: 'var(--bp-muted)',
  floatLabelFocusColor: 'var(--bp-accent)',
  floatLabelActiveColor: 'var(--bp-muted)',
  floatLabelInvalidColor: 'var(--bp-danger)',
  iconColor: 'var(--bp-muted)',
  shadow: 'none',
};
const overlay = {
  background: 'var(--bp-dialog)',
  borderColor: 'var(--bp-dialog-border)',
  color: 'var(--bp-text)',
};
const dark = {
  primary: {
    color: 'var(--bp-accent)',
    contrastColor: 'var(--bp-bg)',
    hoverColor: 'var(--bp-accent)',
    activeColor: 'var(--bp-accent)',
  },
  highlight: {
    background: 'var(--bp-selected)',
    focusBackground: 'var(--bp-selected)',
    color: 'var(--bp-text)',
    focusColor: 'var(--bp-text)',
  },
  formField: field,
  text: {
    color: 'var(--bp-text)',
    hoverColor: 'var(--bp-text)',
    mutedColor: 'var(--bp-muted)',
    hoverMutedColor: 'var(--bp-text)',
  },
  content: {
    background: 'var(--bp-bg)',
    hoverBackground: 'var(--bp-selected)',
    borderColor: 'var(--bp-line)',
    color: 'var(--bp-text)',
    hoverColor: 'var(--bp-text)',
  },
  overlay: { select: overlay, popover: overlay, modal: overlay },
};

const button = {
  colorScheme: {
    dark: {
      outlined: {
        primary: { ...plain, borderColor: 'var(--bp-outline)', color: 'var(--bp-accent)' },
      },
      text: {
        primary: { ...plain, color: 'var(--bp-accent)' },
        secondary: { ...plain, color: 'var(--bp-muted)' },
        danger: { ...plain, color: 'var(--bp-danger)' },
      },
    },
  },
  root: { paddingX: '1.5rem' },
};

const message = {
  colorScheme: {
    dark: {
      error: { simple: { color: 'var(--bp-danger)' } },
      warn: { simple: { color: 'var(--bp-warning)' } },
    },
  },
  text: { fontWeight: '600' },
};

export const BreakPointPreset = definePreset(Aura, {
  semantic: {
    focusRing,
    formField: { paddingX: '1rem', paddingY: '0.6875rem', borderRadius: '6px' },
    colorScheme: { dark },
  },
  components: { button, message },
});
