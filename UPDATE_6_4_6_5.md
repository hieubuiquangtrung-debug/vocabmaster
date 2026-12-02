# VocabMaster 6.5 — Living Avatar & My Little World

Based on the complete 6.3.2 Pet Studio source. No new npm dependency or Firebase rules change. Keep the original project, Git, .env, node_modules, and Vercel configuration. Back up first; replace src and public with the complete folders in this package (and copy tests/ if desired). Run `npm run build` and `npm run dev` before deploying.

## Living Avatar
- Shared lesson-completion celebration uses the student's saved avatar, outfit and pet, not a generic image. Brief jump, happy face, Yay bubble, local synthesized voice clip, fireworks, stars, flowers and leaves. Dismiss or continue; auto-dismiss after 4.8s. Respects reduced motion and the shared Arcade sound setting. Browser autoplay policy can block sound, especially after an asynchronous save.
- Graded vocabulary learning celebrates on completion, not on the subsequent Save Result button. Flashcards get a completion reward without claiming a 100% test score. Word Café/Treasure Hunt solo rounds celebrate on the results transition; team rounds celebrate without personal coins. Arcade mini-games and NomNom use the existing completion callback. Vocabulary tests and Grammar Practice/Arcade celebrate after successful save. Grammar views now show the profile bar. Practice/arcade answer feedback triggers a small avatar reaction; formal tests do not reveal correctness before submission.
- Original score-saving flow retained. Rewards can be earned locally before scored vocabulary results are saved; the existing result Save button remains required when shown. A repeated completion can celebrate but does not earn a duplicate reward.

## Reward changes
- New scored activities earn 8 + round(percentage/10) + 5 for 100% (8–23 coins). Flashcards and all-manual grammar submissions: 8 coins, no perfect badge. XP formula and food reward unchanged. One claim per student/day/set/mode. Legacy queued operations retain the old reward policy. Old coin balance, item prices and ID retained. Client-side anti-repeat only, not a server-authoritative economy. Linked Firebase accounts sync using existing journal; unlinked accounts remain local-only.

## My Little World
- Six backgrounds including pastel bedroom and space; avatar and accessorized pet present. Nine new furniture/decor items using emoji illustrations and CSS scene elements. No paid background assets.
- Buy with existing wallet, place or hide owned items, drag in edit mode on mouse/touch, or use arrows. Position is saved in profile.roomPositions in percentages, bounded to the scene; currently one layout shared across backgrounds. Pet play has no reward, feeding retains existing food rules.

## Validation
- `node node_modules/typescript/bin/tsc -b --pretty false`: passes, existing App.tsx uses @ts-nocheck.
- `node tests/avatar-profile-test.mjs` and `node tests/pet-studio-test.mjs`: pass, including 8–23 reward, daily claim duplicate, legacy operation, room position bounds, existing 40 fashion assets, 34 pets.
- Full Vite build blocked by missing Linux @rolldown/binding-linux-x64-gnu (original dependencies are macOS ARM). No live Firebase or browser/iPad verification. Test on Mac before deploying. No backend anti-cheat redesign in this release.
