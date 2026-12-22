# Keylight web development preview (P01)

**Status:** static infrastructure only. Not a browser compatibility
certification, offline PWA, production release or official public build.
See WEB-IMPLEMENTATION.md and WEB-COMPATIBILITY.md for the remaining patches.

## Build and run

Node.js >=22.12 and Python 3.9+ are sufficient for these commands. No Electron,
Emscripten, npm dependencies, network downloads or model conversion required.
From the repository root:

```sh
npm run web:build
npm run web:serve -- --port 8080
```

Open http://127.0.0.1:8080/ in a desktop browser. Stop with Ctrl+C.
The server binds loopback only; the preview is not intended for LAN access,
public hosting or normal use with physical keyboards. On Windows where
python3 is not installed as a command alias, use
`py -3 port/web/serve.py --port 8080`.

To test a subdirectory deployment locally:

```sh
npm run web:stage
npm run web:serve -- --directory dist/pages/play --base /play/ --port 8080
# http://127.0.0.1:8080/play/
```

The staging command writes only to dist/pages/play, and performs **no network
publishing** or changes to site-next, wrangler, GitHub Pages, or production
domains. The generated _headers is an example for a host serving this whole
artifact as its root; nested hosting requires correctly scoped headers at the
host root. Do not deploy P01 publicly. P02 and P04 must first implement actual
browser host detection, user intent and safe MIDI ownership. P15 owns public
deployment and rollback, with authorisation and branding/licence review.

## Artifact contract

- dist/web contains exact paths declared in port/web/runtime-files.json, the
  applicable repository licence and notice files, a preview bootstrap,
  _headers and asset-manifest.json. The existing renderer source remains
  untouched; only the staged index and notice URL literals are adapted.
- Preview bootstrap removes untrusted query flags and explicitly marks the
  web host. P04 enables browser MIDI through an explicit Connect MIDI action;
  the desktop daemon and native bridge remain disabled. P05 adds opt-in
  experimental temporary RGB and generic lights (see WEB-IMPLEMENTATION.md).
  This is a development preview, not a public release.
- Notice paths in the staged info-dialogs.js point inside the artifact,
  rather than above the native page. The existing native-only About-dialog
  licence button is not enabled by P01. Direct URLs such as
  THIRD_PARTY_NOTICES.md, LICENSE and LICENSES/mutopia-songs.md work now.
- Explicit allowlist, no implicit recursive copy of new files. New runtime
  assets require a reviewed inventory update. Nonregular files and symlinks
  in allowed source/target paths are rejected; no native .cjs helpers,
  maintenance/debug entry pages, profile data, node_modules, tool cache,
  original archives or unresolved ONNX weights. Some shared JS includes
  native-adapter and self-test source pending P02; it is not a production
  hardening boundary.
- Manifest format 1 records package version, preview marker, sorted asset
  paths, raw byte counts, SHA-256, logical pack, and content-derived release
  identifier. Manifest is not a cryptographic signature. It checks integrity
  against the recorded bytes, not authenticity against an attacker controlling
  the source and manifest. Do not accept artifacts from an untrusted source.
- Asset packs are descriptive only: no service worker or downloads manager
  yet. Optional models and vendored libraries are staged locally but neither
  downloaded from upstream nor pre-cached; P07 handles offline packs.
- Same inputs produce identical manifest bytes and release ID without
  timestamps. The static dependency scanner validates literal local
  HTML/CSS/JS references and Basic Pitch model shards; dynamic asset routing
  is covered by the pinned list and later browser tests.
- Build and stage use validated sibling staging directories and a per-output
  lock. An existing destination must be an intact preview; unrelated or
  tampered directories are refused. Old output is renamed aside before
  promoting new output; on promotion failure the old directory is restored.
  There can be a brief interval between renames when the path is absent;
  this is not hot production deployment. Stop the dev server before rebuilding.
  A crash can leave an output.lock directory with previous/ inside; inspect
  it and recover manually rather than removing a lock while another process
  is active. An intentionally damaged build must be moved aside manually.
- Python server verifies manifest hashes and exact inventory on startup,
  checks the staged policy against the current local policy, serves only
  listed files plus the manifest, refuses symbolic links/traversal,
  directory listing and unknown files. GET and HEAD only; no API endpoints.
  Source directory is not web-accessible. Treat build directory as
  immutable while serving; no concurrent untrusted writers.
- Development policy: COOP same-origin, COEP require-corp, CORP same-origin,
  CSP same-origin with local blob/data allowances and WASM compilation,
  nosniff, no-store, deny frames, no unrelated cross-origin fetches, and
  allow MIDI only for self; deny camera/mic/Bluetooth/geolocation via Permissions-Policy.
  P01 intentionally does not enable the Electron daemon or external metadata
  services. API availability and CSP behaviour still need real browser tests.
  P04/P09/P11 will selectively enable required capabilities and test permission
  denial. P10 may add cross-origin-isolated advanced model handling.

## Checks

```sh
npm run test:web
npm test
```

Web tests create an isolated temporary copy, build twice, exercise
missing files/symlinks/unknown dependencies, refusal to replace unrelated
directories, staging/integrity failure, preview guard, and GET/HEAD at root
and /play/ with asset MIME, headers, WASM signature, and traversal/private
path rejection. Tests use loopback HTTP only.

P01 execution (2026-12-19): Node 24.24.0, Python 3.12.16, Linux x86-64.
9 web test runner checks passed (including parent test), 85 chained
existing test commands passed with P00's existing internal skips.
A working local Chromium binary, Electron and physical devices were
unavailable: no interactive page, audio, camera, native self-test or MIDI
hardware verification claimed. P02/P03 should add a real browser boot
test when a runner is available. The P01 artifact is a guarded development
preview rather than a supported application release.

### Publish the sookyboo fork on GitHub Pages

In the fork's Settings → Pages, set Source to **GitHub Actions**. From the
default branch, run **Publish Keylight web preview** under Actions. The job
tests and builds the web app, stages it at `/play/`, and deploys the existing
download page and browser preview as one artifact. The root has a link to
the preview. Builds and deploys run only when manually requested on the
sookyboo fork's default branch.

GitHub Pages does not apply the generated `_headers`. The preview embeds
a Content Security Policy in its HTML to maintain same-origin script and
connection rules. Header-only controls such as cross-origin isolation and
frame-ancestors are absent on Pages. The Docker preview retains the full
response policy.
