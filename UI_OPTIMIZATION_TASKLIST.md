# UI Optimization Task List

Date: 2026-04-20
Goal: Make BrieflyAI feel calm, premium, future-proof, and deployable without breaking current feature behavior.

## Phase 1 - Design System Foundation (In Progress)

- [x] Audit existing theme tokens, component styles, and motion usage
- [x] Identify inconsistent UI regions and native browser UX fallbacks
- [x] Remove native confirm/alert prompts from core UX flows
- [x] Define optimization roadmap and implementation checklist
- [x] Align notification/invitation panel with dashboard visual language
- [x] Improve baseline global visual comfort (background depth, focus, scrollbar)

## Phase 2 - Core Shell UX (Planned)

- [ ] Refine Sidebar micro-interactions and active state hierarchy
- [ ] Improve Navbar responsive behavior (mobile search + action clustering)
- [ ] Add page-level transition consistency utilities
- [ ] Standardize card spacing rhythm and heading scale across pages

## Phase 3 - Feature Surface Polishing (Planned)

- [ ] Dashboard: stronger information hierarchy + contextual empty states
- [ ] Meetings: streamline status banners and action prominence
- [ ] Projects: harmonize tab content cards and destructive action UX
- [ ] Settings: group intent by safety levels and improve feedback clarity
- [ ] Auth: simplify cognitive load and improve first-run confidence cues

## Phase 4 - Reliability and Deployability (Planned)

- [ ] Add visual regression checklist for key pages
- [ ] Add component-level accessibility pass (keyboard + focus + contrast)
- [ ] Ensure reduced-motion behavior across all animated surfaces
- [ ] Run full build/lint/test pass and verify no hydration/style regressions

## Phase 5 - Future-Proofing (Planned)

- [ ] Consolidate color/motion decisions into reusable design tokens
- [ ] Document UI conventions for future contributors
- [ ] Create reusable feedback primitives (success/error/empty/loading patterns)
- [ ] Define theme extension strategy (brand variants without code churn)
