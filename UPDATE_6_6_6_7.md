# VocabMaster 6.7 — Fashion World & Rewards Economy
Base: FULL 6.5. Replace src and public from this complete archive; retain your existing .git, .env and node_modules. Run npm run build and npm run dev. No dependency or Firestore rule changes.

- 100 fashion entries: 40 originals unchanged, 60 recolored editions of 20 fitted items across four themes. Geometry is reused; these are not 60 unique silhouettes. Three existing free recolorable basics remain free. New prices are proposed.
- Pet accessories: combine one hat, one eyewear, one bow and one badge; tap again to remove, or choose no accessory to clear all. Existing accessory string remains compatible; multiple items use a pipe-separated string.
- Wardrobe: up to six named outfit presets, including colors. Apply a preset then press Hoàn tất to save the active outfit.
- Rewards: 6.5 base 8–23 coins remains; new eligible completion operations (policy 3) automatically add 10 coins on third eligible activity of the day, 15 per newly crossed level, 5 per newly unlocked achievement. Legacy operations replay using their original formulas. Flashcards remain eligible. Same activity/set/day deduplication remains.
- Thành tích & Xu tab: collection book, daily progress, latest 100 balance-changing operations. No retroactive reconstruction of historical transactions; pending old operations replayed during sync may appear.
- Existing UID-bound Firebase sync carries the new profile fields without a schema migration. This remains client-trusted, not server-authoritative. Teacher grants deferred to Phase 6.8 and secure backend. Presets use last-write-wins for concurrent edits. Existing capped claim/operation histories and anonymous identity constraints remain; not fraud-proof.

Checks: tsc -b succeeded (existing App.tsx ts-nocheck retained), avatar-profile and pet-studio tests passed including new bonuses, presets, multi-accessory and catalog paths. Vite build blocked by missing Linux rolldown binding in supplied macOS dependencies. Browser/iPad and live Firebase not tested. All new variants use existing geometry and are not visually reviewed in every combination.
