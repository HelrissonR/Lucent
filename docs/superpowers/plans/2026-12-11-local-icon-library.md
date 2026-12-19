# Local icon library and clearer dock sections

**Goal:** Make pinned/running sections unmistakable and ship an offline, selectable app/category icon library.
**Architecture:** Bundle curated MIT Ionicons artwork as local SVG assets in four Lucent variants inspired by iOS/macOS/One UI/HyperOS. These are not official operating-system icon packs. Original app icons remain default/fallback. Add explicit per-app glyph selection and category automatic-by-name/manual selection; no downloaded executable plugins, remote icon requests or permission changes.
**Constraints:** Existing branch/PR only; preserve IDs/data/layout; no merge/release; respect prior declined browser/executable execution.

- [x] Add a reproducible asset generator, pinned dev-only icon dependency, licenses and four real SVG sets. Map exact executable names conservatively, support manual selection/reset, never change launch targets.
- [x] Extend optional settings with per-app glyph IDs and category icon IDs; normalize invalid values and preserve old settings. Add focused resolution/compatibility tests.
- [x] Add searchable local library picker and themed category suggestions (Jogos, Trabalho, Estudos, etc.) with preview, automatic and manual choices.
- [x] Render labeled, separately surfaced pinned/running sections with prominent divider on horizontal/vertical dock; preserve ordering, drop/hit/drag and running indicators.
- [ ] Review, run frontend checks/build, run Windows CI tests/builds, verify isolated ZIP and update PR truthfully. Native interactive validation remains for user.


Local verification: all 14 scripts/check-*.mjs passed; TypeScript/Vite production build passed; diff checks clean. Review caught a direct-child drag selector broken by the section wrappers. Corrected it and added a real local DOM/handler regression (LinkeDOM dev-only); the former selector fails the test and the corrected selector reorders pins while preserving running-only order. Labels sit beside icons horizontally to preserve all dock-size icon heights. Native visual interaction is unverified. Windows CI/package/PR completion is tracked in PR #1 to avoid regenerating a build solely for status text.
