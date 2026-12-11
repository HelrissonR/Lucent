# Widget improvements: support and validation

All changes are on the fork's `feature/widget-improvements` branch. Existing widget IDs, default layouts, storage keys, backend permissions and shell remain unchanged.

## Storage
Uses existing Windows telemetry (`GetDiskFreeSpaceExW`) and the existing fixed-drive list. Shows free/total, used space/percentage, and low space above 90% usage. Invalid/zero-capacity samples show unavailable instead of a misleading zero. No folder scan, deletion, SMART/health/temperature claims or extra sampler.

## Launcher and devices
Search invalidates stale results on edits, clearing, dismissal and unmount, including whitespace-only edits. Native launch/path validation and destructive-action confirmations remain in place. Radio and USB actions share a synchronous lock between mounted consumers in the same WebView; the existing backend remains authoritative across separate windows. Controls show busy state. USB adds manual refresh and clears recovered errors; preview mode cannot eject devices.

## Optional News
`news` remains in Social with 1x1/2x1/3x1 sizes. The default "All six topics" mixes technology, public job exams, AI, cars, motorcycles and cinema/streaming. Choose a single topic or all, then press Refresh; the topic preference is saved per widget instance. Source names and publication dates are displayed. Up to 20 deduplicated headlines are interleaved across selected sources, so a busy technology feed cannot displace the others. Failures are partial and visible.

Verified public feeds (2026-12-08):
- Technology: https://tecnoblog.net/feed/
- Concursos: https://noticiasconcursos.com.br/concursos-publicos/feed/
- AI: https://olhardigital.com.br/editorias/inteligencia-artificial/feed/
- Cars: https://motor1.uol.com.br/rss/news/all/
- Motorcycles: https://motonline.com.br/noticia/feed/
- Cinema/streaming: https://olhardigital.com.br/editorias/cinema-e-streaming/feed/

Native requests accept fixed source IDs only, never caller-provided URLs. HTTPS certificate verification stays enabled, redirects/cookies/credentials are not used, requests time out in 8 seconds and decoded bodies are bounded to 2 MiB while reading. XML is parsed inertly, rejects DTD/entity declarations, extracts only plain title/date/HTTPS link and never renders feed HTML. No new runtime dependencies or Tauri capabilities; @xmldom/xmldom is a development-only parser test dependency. The disabled News module refuses native fetches. Closing/changing topics invalidates replies; already started native requests may finish within the 8-second bound. There is no background polling.

Custom JSON Feed 1/1.1 remains available with the prior direct-WebView HTTPS/CORS requirements and 512 KiB cap; its endpoint remains session-only. The built-in feeds require no CORS permission or external conversion proxy. Concurso headlines are discovery: deadlines and requirements must be confirmed in the official notice.

## Optional IP camera snapshot
`ip-camera` is in Media, with 1x1/2x1 sizes. This is a manual still-image viewer, not a live-video implementation. It requires a credential-free HTTPS JPEG/PNG endpoint with a valid trusted certificate and CORS enabled. Images are labelled with the last manual retrieval time.

Exact blockers for broader camera support: no camera model or compatible endpoint supplied; no tested hardware; existing architecture has no RTSP decoder/transcoder, ONVIF client or camera credential flow. RTSP, plain HTTP, self-signed certificates, authentication, PTZ, audio and live streaming are unsupported. Do not disable camera authentication or expose a camera publicly to make this widget work. Use only an endpoint already intended to be accessible without credentials in a trusted environment.

## Remote request boundaries
No credentials/cookies, query strings, URL fragments, redirects, background requests or polling. Addresses are session-only and never persisted. Requests time out after 8 seconds and abort when the flyout closes or widget unmounts. Feed responses are capped while streaming at 512 KiB; images at 4 MiB. Only JPEG/PNG image MIME types are accepted, no remote HTML/iframe/script rendering. Object URLs are revoked on replacement and unmount. Existing Tauri capabilities and CSP are unchanged.

## Localization
New text is supplied in English and Portuguese. Other dictionaries currently use English for new strings. Also repairs the initial PR's missing latency keys in 11 dictionaries, which previously failed TypeScript compilation.

## Validation (local Windows)
- All `scripts/check-*.mjs` passed, including new storage/request, remote boundary and Search component lifecycle checks.
- `npm run build`: passed (TypeScript + Vite).
- `npm ci --ignore-scripts`: passed using Windows trusted CAs (`NODE_OPTIONS=--use-system-ca`); TLS validation retained.
- Isolated Rust stable 1.100.1 installed under the task work directory, without changing system PATH.
- `cargo test --manifest-path src-tauri/Cargo.toml --lib --locked`: blocked downloading crates by Schannel `CRYPT_E_NO_REVOCATION_CHECK`; stopped repeated failures. No Rust test pass claimed.
- Windows Tauri build and CI results are recorded in PR #1 after execution. No release/package signing or installation is performed.
- Real device operations and camera/provider interoperability require hardware/configuration and remain unverified.

The new `widget-checks.yml` runs frontend checks, Rust library tests and a Windows Tauri build without packaging. It has read-only repository permissions and no release/upload steps. The existing tag-triggered release workflow is untouched.

### Browser smoke check
A temporary browser harness with Tauri IPC and network fixtures verified Portuguese Storage rendering, manual News loading, camera PNG decoding and timestamp, and HTTP rejection. This is a frontend smoke test, not real provider/camera or native Windows validation. The harness was removed after testing.

### Local Tauri attempt
`npm run tauri -- build --no-bundle` with the isolated Rust toolchain and offline mode passed its frontend phase but could not compile native code: `no matching package named base64 found` because crate downloads were blocked. No Windows executable or installer was produced locally.


### First Windows CI result
Run 47957846408 compiled the Rust library and ran 237 tests: 224 passed, 1 failed, 12 ignored. The pre-existing live Control Panel probe failed because the hosted Windows Server AppsFolder did not expose that desktop item. It is now explicitly ignored as a desktop integration probe, with a deterministic localized-name ranking test added. The Tauri build step runs even if tests fail, so build and test outcomes stay separately visible. Native desktop integration remains unverified.

## Portable real-test delivery
A separate opt-in `isolated-test` build is packaged as a GitHub Actions artifact, not a release. It requires the supplied launcher, uses a separate SQLite/media/log/state root, skips legacy migration, disables login registration and self-update installation, and uses WebView identifier `com.helrissonr.lucent.widgettest`. Original APPDATA/LOCALAPPDATA remain intact for real installed-app search. The seed profile uses Portuguese, native taskbar and top position. Close the installed Lucent normally before testing; the launcher never stops it. New widgets stay optional in the catalog. The batch launcher avoids requiring changes to PowerShell execution policy. See the included LEIA-ME for exact test steps and storage locations.


### News topic validation
All six verified source responses were parsed with the actual frontend parser using a local DOM implementation: 50 technology, 10 concursos, 10 AI, 20 cars, 10 motorcycle and 10 streaming entries; every parsed entry had a valid publication date. Round-robin merging produced 20 headlines. Node tests cover RSS/Atom, CDATA/entities, dates, invalid XML, DTD rejection, unsafe links, limits and deduplication. Browser visual validation of this extension was not performed because browser access was declined; no alternate browser route was attempted. Windows CI and updated test artifact status are recorded in PR #1.

Deterministic News component lifecycle checks additionally cover manual-only loading, all-six selection, stale replies after topic changes/close, partial failure, retry and preview-mode refusal. These use hook/IPC mocks and are not a visual browser test.


## Expanded news reader and dock organization
The user's follow-up explicitly expands scope to dock organization. News now opens a separate local Lucent window at the selected monitor's full work-area height. Selecting a headline expands the same window with an adjacent plain-text reader. Native article fetching is restricted to the six existing publishers, HTTPS/443, no query/fragment/credentials/redirects, eight seconds and 2 MiB. Public article/main text is extracted inertly; failed/blocked/unrecognized pages fall back to feed text, with a publisher link. No iframe, script insertion, cookie flow, paywall bypass or arbitrary backend URL fetch. Only the local `news` window is added to existing capabilities. HTTPS raster illustrations use anonymous CORS/no-referrer and fall back to an original topic illustration. Opacity, text size and left/right placement persist.

Categories use optional settings/layout fields; original widget instance IDs and state keys stay intact. Existing settings deserialize with empty groups/original icons. Removing a category restores its members. Missing/disabled folder tiles restore root access. Stateful widget children stay mounted when a folder closes; Search shortcuts are routed through the root palette. Folder members expose the existing widget context menu. App grouping explicitly pins unpinned apps in Lucent so they remain launchable. Reordering preserves hidden group members. Original/iOS/HyperOS/OneUI/macOS are inspired icon finishes over existing artwork, globally or per app, not proprietary replacement icon packs. Pins always precede running-only apps with an automatic divider; running pins retain their execution indicator without duplication.

Local frontend checks include group validation/removal compatibility, section/reorder invariants, rich feed/article plain-text extraction, invalidated article replies on topic/back actions and matching-instance native panel opening. TypeScript/Vite build passed. Windows CI results will be recorded in PR #1 after this commit. No new visual/native interaction validation was performed: prior browser/executable policy blocks were respected. Real DPI/multi-monitor layout, translucency, grouping and hardware remain test-package checks.


## Offline icon library and stronger dock sections
The follow-up adds a pinned dev-only Ionicons 8.1.1 dependency (MIT). No Ionicons web component/runtime is loaded. `scripts/generate-icon-library.mjs` curates 43 glyphs into 172 committed local SVGs with four Lucent variants inspired by iOS/macOS/One UI/HyperOS. These are not official OS artwork packs. MIT notice is included in app resources and the portable ZIP. All variants are allowlisted, inert, offline assets; no remote URL/markup customization. Tests check every SVG and variant completeness. Existing artwork remains default and fallback. Eleven exact executable mappings use known brand glyphs automatically when a style is enabled; unknown executables keep their actual icon. A searchable per-app picker supports explicit glyph selection, automatic matching and native-icon reset. Selection changes only presentation, never launch targets.

Categories preserve optional allowlisted icon IDs through settings and use accent-insensitive exact theme-word suggestions when Automatic is selected. Manual selections survive renaming; legacy groups without icons remain valid. Settings normalize path-like IDs, oversized maps and invalid values. App icon choices transfer when an unpinned app is pinned by grouping.

Pinned and running-only apps now have labeled, counted, separately surfaced sections and a heavier separator. Running-only uses an accent surface; pin/running state is also communicated by text and existing indicators. Vertical dock keeps labels horizontal. Order/drag/hit targets remain app-ID based. New visuals remain pending real native interaction validation; previous tool-policy limitations are respected. Native CI results and verified package hash are recorded in PR #1.


## Corrective follow-up: independent artwork, intrinsic sizing and current profile
The user correctly identified that the previous Ionicons variants largely changed a shared glyph's background. That pipeline and all 172 generated variants are removed. The new source manifest vendors unchanged independent artwork: ColorfulOS (37, iOS theme, AGPL-3.0), WhiteSur (29, macOS-style, GPL-3.0), Not OneUI Icons (86, MIT), and MonoIcon's bundled Lawnicons raster masks (77, Apache-2.0). HyperOS is explicitly a monochrome library used by the native HyperOS module, not a stock-color pack. Stock HyperOS asset repositories inspected did not provide clear redistribution terms; their app installers' licenses do not license the downloaded artwork. None of those unlicensed collections were bundled. No third-party installer/APK/root code runs. Each collection retains its asset license, source commit, original path and SHA-256. The preferred-form assets, licenses and provenance are supplied in public/licenses/icon-pack-sources.zip and in the portable package. App code remains separately licensed as before.

Picker coverage follows real availability; no unavailable app glyph is represented by a recolored substitute. Category IDs/selections remain stable with plain Lucent symbols as category-only fallbacks. App native fallback has no style frame. The HyperOS masks render using their unchanged alpha artwork and theme text color. PNGs load lazily. Tests hash every original asset and compare shared app artwork across four source packs.

Only visual section captions/counts are removed. Accessible group names, distinct surfaces, divider, order and execution indicators remain. DockContainer measures intrinsic child extents, gaps and chrome using ResizeObserver/MutationObserver, independently of current constrained scroll size, so adding AND removing icons changes the capsule extent. Monitor constraints retain scrolling. dockAutoFit defaults true; the stored fullWidth preference is preserved, while an explicit full-width choice in Settings disables adaptive fit. Native is_full_width and relayout detection honor the same switch. Tray glyphs are 16px within existing 24px hit targets.

The currently running isolated test profile was identified and backed up using SQLite's online read-only backup API, without stopping Lucent or logging content. The machine-local path and database are outside the repo. The generic launcher can read a machine-local profile pointer, validates it before interpolating it into batch file operations, and refuses missing/invalid existing profiles instead of resetting. Local delivery points to the SAME active profile directory; no data is embedded in public builds, commits or the PR. Existing-profile selection never copies the seed over an existing database. A file update does not terminate the installed/running app. New native visual/resize interaction remains for real user testing; prior tool-policy denials are respected.
