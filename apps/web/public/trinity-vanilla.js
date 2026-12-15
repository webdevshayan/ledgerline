"use strict";
(() => {
  // src/vanilla/tokens-generated.css
  var tokens_generated_default = "/*\n * Ledgerline design tokens as CSS custom properties.\n *\n * This file mirrors `src/tokens.ts` exactly. A test\n * (tests/tokens-css.test.ts) parses this file and fails if any value drifts\n * from the TypeScript token source. Import it once at the app shell level:\n *\n *   app/styles/app.css:  (paste or @import these declarations)\n */\n\n:root {\n  /* color.primary */\n  --tl-color-primary-50: #eef4ff;\n  --tl-color-primary-100: #dfe9ff;\n  --tl-color-primary-200: #c5d7ff;\n  --tl-color-primary-300: #a1bcfc;\n  --tl-color-primary-400: #7b99f8;\n  --tl-color-primary-500: #5b77f2;\n  --tl-color-primary-600: #1d4ed8;\n  --tl-color-primary-700: #1e40af;\n  --tl-color-primary-800: #1e3a8a;\n  --tl-color-primary-900: #172554;\n\n  /* color.ink */\n  --tl-color-ink-900: #0f172a;\n  --tl-color-ink-700: #334155;\n  --tl-color-ink-500: #64748b;\n  --tl-color-ink-300: #cbd5e1;\n\n  /* color.surface */\n  --tl-color-surface-page: #f8fafc;\n  --tl-color-surface-raised: #ffffff;\n  --tl-color-surface-sunken: #f1f5f9;\n  --tl-color-surface-border: #e2e8f0;\n\n  /* color.success / warn / danger / info */\n  --tl-color-success-base: #16a34a;\n  --tl-color-success-soft: #dcfce7;\n  --tl-color-success-strong: #166534;\n  --tl-color-warn-base: #d97706;\n  --tl-color-warn-soft: #fef3c7;\n  --tl-color-warn-strong: #92400e;\n  --tl-color-danger-base: #dc2626;\n  --tl-color-danger-soft: #fee2e2;\n  --tl-color-danger-strong: #991b1b;\n  --tl-color-info-base: #1d4ed8;\n  --tl-color-info-soft: #dbeafe;\n  --tl-color-info-strong: #1e3a8a;\n\n  /* space */\n  --tl-space-1: 4px;\n  --tl-space-2: 8px;\n  --tl-space-3: 12px;\n  --tl-space-4: 16px;\n  --tl-space-5: 20px;\n  --tl-space-6: 24px;\n  --tl-space-8: 32px;\n  --tl-space-12: 48px;\n\n  /* radius */\n  --tl-radius-sm: 4px;\n  --tl-radius-md: 8px;\n  --tl-radius-lg: 12px;\n  --tl-radius-full: 9999px;\n\n  /* typography */\n  --tl-font-family: 'Inter', 'Segoe UI', 'Helvetica Neue', Arial, system-ui, -apple-system, sans-serif;\n  --tl-font-family-mono: 'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;\n  --tl-font-size-xs: 12px;\n  --tl-font-size-sm: 13px;\n  --tl-font-size-md: 14px;\n  --tl-font-size-lg: 16px;\n  --tl-font-size-xl: 20px;\n  --tl-font-size-xxl: 24px;\n  --tl-font-weight-regular: 400;\n  --tl-font-weight-medium: 500;\n  --tl-font-weight-semibold: 600;\n  --tl-font-weight-bold: 700;\n  --tl-line-height-tight: 1.25;\n  --tl-line-height-normal: 1.5;\n  --tl-line-height-relaxed: 1.75;\n\n  /* shadow */\n  --tl-shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);\n  --tl-shadow-md: 0 2px 8px rgba(15, 23, 42, 0.08);\n  --tl-shadow-lg: 0 8px 24px rgba(15, 23, 42, 0.12);\n}\n";

  // src/tokens.ts
  var tokens = {
    color: {
      primary: {
        50: "#eef4ff",
        100: "#dfe9ff",
        200: "#c5d7ff",
        300: "#a1bcfc",
        400: "#7b99f8",
        500: "#5b77f2",
        600: "#1d4ed8",
        700: "#1e40af",
        800: "#1e3a8a",
        900: "#172554"
      },
      ink: {
        900: "#0f172a",
        700: "#334155",
        500: "#64748b",
        300: "#cbd5e1"
      },
      surface: {
        page: "#f8fafc",
        raised: "#ffffff",
        sunken: "#f1f5f9",
        border: "#e2e8f0"
      },
      success: {
        base: "#16a34a",
        soft: "#dcfce7",
        strong: "#166534"
      },
      warn: {
        base: "#d97706",
        soft: "#fef3c7",
        strong: "#92400e"
      },
      danger: {
        base: "#dc2626",
        soft: "#fee2e2",
        strong: "#991b1b"
      },
      info: {
        base: "#1d4ed8",
        soft: "#dbeafe",
        strong: "#1e3a8a"
      }
    },
    space: {
      1: "4px",
      2: "8px",
      3: "12px",
      4: "16px",
      5: "20px",
      6: "24px",
      8: "32px",
      12: "48px"
    },
    radius: {
      sm: "4px",
      md: "8px",
      lg: "12px",
      full: "9999px"
    },
    typography: {
      fontFamily: "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, system-ui, -apple-system, sans-serif",
      fontFamilyMono: "'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
      fontSize: {
        xs: "12px",
        sm: "13px",
        md: "14px",
        lg: "16px",
        xl: "20px",
        xxl: "24px"
      },
      fontWeight: {
        regular: 400,
        medium: 500,
        semibold: 600,
        bold: 700
      },
      lineHeight: {
        tight: 1.25,
        normal: 1.5,
        relaxed: 1.75
      }
    },
    shadow: {
      sm: "0 1px 2px rgba(15, 23, 42, 0.06)",
      md: "0 2px 8px rgba(15, 23, 42, 0.08)",
      lg: "0 8px 24px rgba(15, 23, 42, 0.12)"
    }
  };
  function readToken(varName, fallback) {
    if (typeof document !== "undefined" && typeof window !== "undefined") {
      try {
        const value = window.getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
        if (value !== "") return value;
      } catch {
      }
    }
    return fallback;
  }

  // src/vanilla/shared.ts
  var FALLBACKS = {
    primary600: tokens.color.primary[600],
    primary700: tokens.color.primary[700],
    ink900: tokens.color.ink[900],
    ink700: tokens.color.ink[700],
    ink500: tokens.color.ink[500],
    surfaceRaised: tokens.color.surface.raised,
    surfaceSunken: tokens.color.surface.sunken,
    surfaceBorder: tokens.color.surface.border,
    successBase: tokens.color.success.base,
    successSoft: tokens.color.success.soft,
    successStrong: tokens.color.success.strong,
    warnBase: tokens.color.warn.base,
    warnSoft: tokens.color.warn.soft,
    warnStrong: tokens.color.warn.strong,
    dangerBase: tokens.color.danger.base,
    dangerSoft: tokens.color.danger.soft,
    dangerStrong: tokens.color.danger.strong,
    infoBase: tokens.color.info.base,
    infoSoft: tokens.color.info.soft,
    infoStrong: tokens.color.info.strong,
    fontFamily: tokens.typography.fontFamily,
    radiusMd: tokens.radius.md,
    radiusFull: tokens.radius.full,
    space1: tokens.space[1],
    space2: tokens.space[2],
    space4: tokens.space[4],
    shadowSm: tokens.shadow.sm
  };
  var VAR_NAMES = {
    primary600: "--tl-color-primary-600",
    primary700: "--tl-color-primary-700",
    ink900: "--tl-color-ink-900",
    ink700: "--tl-color-ink-700",
    ink500: "--tl-color-ink-500",
    surfaceRaised: "--tl-color-surface-raised",
    surfaceSunken: "--tl-color-surface-sunken",
    surfaceBorder: "--tl-color-surface-border",
    successBase: "--tl-color-success-base",
    successSoft: "--tl-color-success-soft",
    successStrong: "--tl-color-success-strong",
    warnBase: "--tl-color-warn-base",
    warnSoft: "--tl-color-warn-soft",
    warnStrong: "--tl-color-warn-strong",
    dangerBase: "--tl-color-danger-base",
    dangerSoft: "--tl-color-danger-soft",
    dangerStrong: "--tl-color-danger-strong",
    infoBase: "--tl-color-info-base",
    infoSoft: "--tl-color-info-soft",
    infoStrong: "--tl-color-info-strong",
    fontFamily: "--tl-font-family",
    radiusMd: "--tl-radius-md",
    radiusFull: "--tl-radius-full",
    space1: "--tl-space-1",
    space2: "--tl-space-2",
    space4: "--tl-space-4",
    shadowSm: "--tl-shadow-sm"
  };
  function resolvePalette() {
    const palette = {};
    for (const key of Object.keys(FALLBACKS)) {
      palette[key] = readToken(VAR_NAMES[key], FALLBACKS[key]);
    }
    return palette;
  }
  var TONES = ["success", "warn", "danger", "info", "neutral"];
  function parseTone(value) {
    return TONES.includes(value ?? "") ? value : "neutral";
  }
  function applyStyles(el, styles) {
    for (const [property, value] of Object.entries(styles)) {
      el.style.setProperty(property, value);
    }
  }

  // src/vanilla/tl-button.ts
  var VARIANTS = ["primary", "secondary", "ghost", "danger"];
  var SIZES = ["sm", "md", "lg"];
  function parseVariant(value) {
    return VARIANTS.includes(value) ? value : "primary";
  }
  function parseSize(value) {
    return SIZES.includes(value) ? value : "md";
  }
  function buttonVariantStyles(variant, palette) {
    switch (variant) {
      case "primary":
        return {
          background: palette.primary600,
          color: palette.surfaceRaised,
          border: `1px solid ${palette.primary600}`
        };
      case "secondary":
        return {
          background: palette.surfaceRaised,
          color: palette.primary600,
          border: `1px solid ${palette.surfaceBorder}`
        };
      case "ghost":
        return {
          background: "transparent",
          color: palette.ink700,
          border: "1px solid transparent"
        };
      case "danger":
        return {
          background: palette.dangerBase,
          color: palette.surfaceRaised,
          border: `1px solid ${palette.dangerBase}`
        };
      default:
        return {};
    }
  }
  function buttonSizeStyles(size, palette) {
    switch (size) {
      case "sm":
        return { fontSize: "13px", padding: `${palette.space1} ${palette.space2}` };
      case "lg":
        return { fontSize: "16px", padding: `${palette.space2} ${palette.space4}` };
      case "md":
      default:
        return { fontSize: "14px", padding: `${palette.space2} ${palette.space4}` };
    }
  }
  var TlButton = class extends HTMLElement {
    static get observedAttributes() {
      return ["variant", "size", "label", "disabled"];
    }
    connectedCallback() {
      this.render();
    }
    attributeChangedCallback() {
      this.render();
    }
    get variant() {
      return parseVariant(this.getAttribute("variant"));
    }
    set variant(value) {
      this.setAttribute("variant", value);
    }
    get size() {
      return parseSize(this.getAttribute("size"));
    }
    set size(value) {
      this.setAttribute("size", value);
    }
    get label() {
      return this.getAttribute("label") ?? "";
    }
    set label(value) {
      this.setAttribute("label", value);
    }
    get disabled() {
      return this.hasAttribute("disabled");
    }
    set disabled(value) {
      this.toggleAttribute("disabled", value);
    }
    /** Idempotent render into light DOM (no shadow DOM: keeps theming simple). */
    render() {
      this.textContent = "";
      const palette = resolvePalette();
      const button = document.createElement("button");
      button.type = "button";
      applyStyles(button, {
        "font-family": palette.fontFamily,
        "font-weight": "500",
        "border-radius": palette.radiusMd,
        cursor: this.disabled ? "not-allowed" : "pointer",
        opacity: this.disabled ? "0.55" : "1",
        "align-items": "center",
        "justify-content": "center",
        display: "inline-flex",
        "line-height": "1.25",
        transition: "background 120ms ease, border-color 120ms ease",
        ...buttonVariantStyles(this.variant, palette),
        ...buttonSizeStyles(this.size, palette)
      });
      button.textContent = this.label;
      if (this.disabled) {
        button.disabled = true;
        button.setAttribute("aria-disabled", "true");
      }
      this.appendChild(button);
    }
  };
  var registered = false;
  function defineTlButton() {
    if (!registered && typeof customElements !== "undefined" && !customElements.get("tl-button")) {
      customElements.define("tl-button", TlButton);
      registered = true;
    }
    return TlButton;
  }

  // src/vanilla/tl-badge.ts
  var TlBadge = class extends HTMLElement {
    static get observedAttributes() {
      return ["tone", "label", "uppercase"];
    }
    connectedCallback() {
      this.render();
    }
    attributeChangedCallback() {
      this.render();
    }
    get tone() {
      return parseTone(this.getAttribute("tone"));
    }
    set tone(value) {
      this.setAttribute("tone", value);
    }
    get label() {
      return this.getAttribute("label") ?? "";
    }
    set label(value) {
      this.setAttribute("label", value);
    }
    get uppercase() {
      return this.hasAttribute("uppercase");
    }
    set uppercase(value) {
      this.toggleAttribute("uppercase", value);
    }
    render() {
      this.textContent = "";
      const palette = resolvePalette();
      const chip = document.createElement("span");
      const toneStyles = {
        success: { background: palette.successSoft, color: palette.successStrong },
        warn: { background: palette.warnSoft, color: palette.warnStrong },
        danger: { background: palette.dangerSoft, color: palette.dangerStrong },
        info: { background: palette.infoSoft, color: palette.infoStrong },
        neutral: { background: palette.surfaceSunken, color: palette.ink700 }
      };
      applyStyles(chip, {
        display: "inline-flex",
        "align-items": "center",
        padding: `2px ${palette.space2}`,
        "border-radius": palette.radiusFull,
        "font-family": palette.fontFamily,
        "font-size": "12px",
        "font-weight": "600",
        "line-height": "1.25",
        "white-space": "nowrap",
        ...this.uppercase ? { "text-transform": "uppercase", "letter-spacing": "0.04em" } : {},
        ...toneStyles[this.tone]
      });
      chip.textContent = this.label;
      this.appendChild(chip);
    }
  };
  var registered2 = false;
  function defineTlBadge() {
    if (!registered2 && typeof customElements !== "undefined" && !customElements.get("tl-badge")) {
      customElements.define("tl-badge", TlBadge);
      registered2 = true;
    }
    return TlBadge;
  }

  // src/vanilla/tl-stat-card.ts
  var TlStatCard = class extends HTMLElement {
    static get observedAttributes() {
      return ["label", "value", "tone", "delta"];
    }
    connectedCallback() {
      this.render();
    }
    attributeChangedCallback() {
      this.render();
    }
    get label() {
      return this.getAttribute("label") ?? "";
    }
    set label(value) {
      this.setAttribute("label", value);
    }
    get value() {
      return this.getAttribute("value") ?? "";
    }
    set value(value) {
      this.setAttribute("value", value);
    }
    get tone() {
      return parseTone(this.getAttribute("tone"));
    }
    set tone(value) {
      this.setAttribute("tone", value);
    }
    get delta() {
      return this.getAttribute("delta") ?? "";
    }
    set delta(value) {
      if (value === "") this.removeAttribute("delta");
      else this.setAttribute("delta", value);
    }
    render() {
      this.textContent = "";
      const palette = resolvePalette();
      const toneColors = {
        success: palette.successBase,
        warn: palette.warnBase,
        danger: palette.dangerBase,
        info: palette.primary600,
        neutral: palette.ink700
      };
      applyStyles(this, {
        display: "flex",
        "flex-direction": "column",
        gap: palette.space1,
        background: palette.surfaceRaised,
        border: `1px solid ${palette.surfaceBorder}`,
        "border-radius": "12px",
        "box-shadow": palette.shadowSm,
        padding: palette.space4,
        "font-family": palette.fontFamily
      });
      const label = document.createElement("span");
      applyStyles(label, {
        "font-size": "12px",
        "font-weight": "600",
        "text-transform": "uppercase",
        "letter-spacing": "0.04em",
        color: palette.ink500
      });
      label.textContent = this.label;
      const value = document.createElement("span");
      applyStyles(value, {
        "font-size": "24px",
        "font-weight": "700",
        "line-height": "1.25",
        color: toneColors[this.tone],
        "font-variant-numeric": "tabular-nums"
      });
      value.textContent = this.value;
      this.appendChild(label);
      this.appendChild(value);
      if (this.delta !== "") {
        const delta = document.createElement("span");
        applyStyles(delta, {
          "font-size": "13px",
          color: palette.ink500
        });
        delta.textContent = this.delta;
        this.appendChild(delta);
      }
      this.setAttribute("role", "group");
      this.setAttribute("aria-label", `${this.label}: ${this.value}`);
    }
  };
  var registered3 = false;
  function defineTlStatCard() {
    if (!registered3 && typeof customElements !== "undefined" && !customElements.get("tl-stat-card")) {
      customElements.define("tl-stat-card", TlStatCard);
      registered3 = true;
    }
    return TlStatCard;
  }

  // src/vanilla/index.ts
  function injectTokens() {
    if (typeof document === "undefined") return;
    if (typeof tokens_generated_default !== "string" || tokens_generated_default.length === 0) return;
    if (document.querySelector("style[data-trinity-tokens]")) return;
    const style = document.createElement("style");
    style.setAttribute("data-trinity-tokens", "");
    style.textContent = tokens_generated_default;
    document.head.appendChild(style);
  }
  function defineTrinityVanilla() {
    injectTokens();
    defineTlButton();
    defineTlBadge();
    defineTlStatCard();
  }
  if (typeof customElements !== "undefined" && typeof document !== "undefined") {
    defineTrinityVanilla();
  }
})();
