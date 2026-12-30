# Keylight website

This is a static site with no build step. Cloudflare serves this directory using
the root Wrangler configuration. Keep canonical URLs, social previews,
`robots.txt` and `sitemap.xml` in sync with the public site.
`/terms` and `/terms/` redirect to Apple's standard licence agreement.

- `index.html` is the product page. Its hero is one cursor-reactive piano stage
  (`stage.js`, no libraries, about 6 KB gzipped) that replaced the old slogan hero
  and the boxed demo: light rises from the key under the pointer, click, tap, drag
  or A to K play, and the Free play | Wait mode toggle plays Twinkle Twinkle.
  The HTML links directly to the published Mac and Windows installers.
  `main.js` updates both buttons and the version label together only when
  GitHub lists a newer stable release with both expected files. When bumping
  the desktop version, update the pins and metadata in `index.html`. Publish
  and verify the downloads before deploying this directory.
  The course rail and Apple TV handoff use the shared visibility observer.
- `guide.html` is the user guide. Update `docs/SITE-GUIDE-FACTS.md` along with it.
- `iphone.html` is the App Store Support URL. Keep its exact in-app labels and
  see the support-page checks in `scripts/test-ios-page.js`.
- `privacy.html` is the privacy policy. All four pages share `style.css`.
- The look is "Illuminated Studio" (`docs/DESIGN-ILLUMINATED-STUDIO.md`): charcoal
  ebony background with a faint warm/cool glow near the hero keys, a static
  grain texture (`img/grain.png`), ivory primary buttons, and amber and cobalt used
  only as light. The site's CSP has no `unsafe-inline`: no inline scripts, `style`
  attributes or event handlers. Script-set `element.style` is fine.

## Preview

```bash
node scripts/serve-site.mjs
```

Open http://localhost:4173. For the reading pages use `/guide.html`,
`/iphone.html` and `/privacy.html`. Run `npm test` from the repository root.

## Landing page demos

The hero keeps its original canvas drawing code. All demos share the visibility
observer and frame scheduler in `loop.js`. Keyboard focus takes priority over
pointer hover in `keys.js`. Sound starts with a visitor gesture.

The TV room uses one song clock for its screen and remote. The TV, practice and
Wait demos use `key-light-engine.js`, copied from the renderer. Run
`node scripts/sync-key-light-engine.js --check` to check for drift.

Course level titles, lesson count and example lesson titles are static HTML.
Update them from `renderer/course/index.js` when the course changes. The second
practice game follows the app's pitch-class matching, so any octave counts.

The example recording uses Alexander Holm's Salamander Grand Piano (CC BY 3.0).
From the repository root, run `node scripts/build-recording-demo.js` with FFmpeg
to rebuild the M4A and measure its waveform peaks and attack times. The
`--check` flag only compares the clip's SHA-256 with the hash in its JSON.

## Screenshots

The Wait band uses the iPad Pro 13-inch screenshot from the 2026-11-26 Mac
Simulator run, with `-KeylightMuted 1 -KeylightScreenshotMode 1`. The score
band crops the single-frame Sheet only capture from that Mac Simulator run. Serve
WebP and JPEG at matching dimensions and put those dimensions on the image.

Before going live, confirm platform availability and beta feature copy.
