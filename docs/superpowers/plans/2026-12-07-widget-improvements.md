# Widget improvements implementation plan

Goal: extend Lucent widgets on feature/widget-improvements only.
Architecture: reuse telemetry, existing IPC, registry, categories and visual primitives. No shell changes, migrations, permissions or backend network proxy.
Spec: user request and existing draft PR #1.

- [x] Storage: src/lib/storage.ts derives validated used/free space; SystemWidgets shows unavailable samples honestly, used percentage and low-space state from existing fixed-drive data. Test zero, invalid, full and normal samples.
- [x] Search: invalidate requests on clear, change, dismiss and unmount; clear stale results immediately; keep confirmation and launch rules. Test request generation invalidation.
- [x] Devices: serialize radio/eject actions, prevent preview operations, retain failed-load feedback and allow manual USB refresh. Test single-flight guard, including rejection recovery.
- [x] News: optional Social registry widget, manual HTTPS JSON Feed load, bounded response and timeout, plain text titles and validated article links. No background polling, cookies or stored endpoints. Test URL filtering, payload validation and limits.
- [x] Camera: optional Media registry widget, manual HTTPS JPEG/PNG snapshot only, bounded response, credentials omitted, no redirects, revoke object URLs. No RTSP/ONVIF/PTZ, credentials, discovery or automatic refresh. Document CORS/certificate/model blockers.
- [x] Validation: run existing Node checks and new checks, TypeScript/Vite build, attempt Windows Rust/Tauri checks. Add non-release Windows CI if local toolchain absent. Update draft PR with actual results and blockers; never merge/tag/release.

Review focus: stale asynchronous responses; unavailable disk samples; duplicate device actions; untrusted remote URLs/payloads; widget removal during fetch. Preserve all existing IDs, default layouts and saved data. New strings include Portuguese.
