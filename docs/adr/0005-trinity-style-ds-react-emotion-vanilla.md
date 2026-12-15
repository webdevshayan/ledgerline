# ADR 0005 — Trinity-style design system: React + Emotion components and vanilla web components from one token source

Status: Accepted · Date: 2026-12

## Context

The JD names three frontend craft signals: Skylab Design System components, **Emotion for styling**, and the **Trinity Design System** for consistent UI. Trademarked internal systems cannot be replicated in a public repo — but the *practices* they encode can be demonstrated honestly.

## Decision

- `packages/trinity-ds` is a **Trinity-style** design system (stated as such, never claiming the trademark): design tokens (`tokens.ts` + generated `tokens.css` + CSS custom properties) are the single source of truth.
- Two consumption surfaces, one source:
  1. **React + Emotion** components (`Button`, `Input`, `Badge`, `Card`, `Table`, `StatCard`) — styled exclusively from tokens, `forwardRef`, a11y attributes, tested with Testing Library.
  2. **Vanilla web components** (`tl-button`, `tl-badge`, `tl-stat-card`) — zero dependencies, resolved from CSS custom properties with bundled fallbacks (`src/vanilla/shared.ts`), bundled once with esbuild (`dist/trinity-vanilla.iife.js`) and consumed by the **Ember** app via a plain `<script>` tag.
- A regression test (`tests/tokens-css.test.ts`) guarantees the generated CSS never drifts from the TS tokens.

## Consequences

- The same tokens drive React, Ember and any future surface — exactly the consistency promise design systems exist for.
- jsdom normalises hex colours to `rgb()`, so tests compare through the same pipeline (`cssValue` helper) instead of asserting raw strings.
- Rejected: CSS-in-JS in the Ember app (Emotion is React-scoped; web components keep Ember dependency-free), duplicating styles per framework (drift risk is the failure mode this architecture eliminates).
