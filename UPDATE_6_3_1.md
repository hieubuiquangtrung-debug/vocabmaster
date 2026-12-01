# VocabMaster 6.3.1 — Focused Avatar Studio
Based on 6.3 FULL Recovery. Replace src and public from this complete package after backup, retaining .git, .env, .vercel, node_modules and current Firebase configuration. No new dependency or rule change.
- Nine icon tabs, single focused category, hair colors next to hair styles, facial choices with seven real thumbnail crops, free clothing colors in corresponding tab.
- All 40 catalog items retained; no collection filter; wardrobe still filters by actual ownership. Purchase confirmation and preview kept; final save blocked until unpaid previews are removed or purchased.
- Scrollable category panel, fixed preview beside it on desktop; stacked compact preview on phones. No new asset designs.
- tsc -b --force and avatar-profile-test.mjs PASS. Vite production build blocked by macOS-only native dependency in supplied source; browser harness blocked by environment policy. Test on Mac and iPad before deployment.
