# News topics implementation plan

Goal: let the user load Portuguese technology, concursos, AI, cars, motorcycles and streaming headlines inside the existing news widget.

Architecture: fixed source IDs map to verified public HTTPS RSS endpoints in Rust. The existing network capability is retained; no arbitrary native proxy, cookies, credentials, redirects or background polling. Each manually requested feed has an 8-second timeout and a 2 MiB decoded body limit. XML is parsed inertly in the WebView, never rendered as HTML; DTDs are rejected. Optional custom JSON Feed remains available with its existing restrictions.

- [x] Test fixed-source resolution/rejection and request bounds; implement news_feed command with disabled-module check.
- [x] Test RSS/Atom headline extraction, unsafe links, malformed XML, DTD, deduplication and mixed-topic ordering. Use the real browser DOMParser for XML checks.
- [x] Add NewsWidget topic selector with all six themes as default, source/date attribution, manual refresh, partial failure state, stale-reply invalidation and remembered topic choice. Preserve news ID, sizes and categories; leave Camera untouched.
- [x] Run frontend checks/build and Windows Rust/tests/build; package updated isolated ZIP, verify hashes and update PR. Real sources checked without bypassing TLS or site protections.

Sources verified 2026-12-08: Tecnoblog, Notícias Concursos (concursos públicos), Olhar Digital AI, Motor1 Brasil, Motonline, Olhar Digital Cinema e Streaming. Concurso headlines are discovery; official edital remains authoritative.

Validation ruling: browser access was declined, so XML/component tests use an offline DOM implementation and deterministic hooks. Visual browser validation is explicitly unverified; no alternate browser route is used. Windows CI/package completion is reported in PR #1.
