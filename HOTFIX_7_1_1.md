# Hotfix 7.1.1 — StudentArea login render
Move showLoginCode state from App to StudentArea, where both state and setter are used. No changes to login API, Firebase rules, wallet, roster or dependencies.

Preferred update: replace src/App.tsx only. Restart Vercel dev (npm run dev:account).
Regression: node tests/student-login-render-test.mjs (real React render, mocked children and Firebase); node tests/phase711-test.mjs; tsc -b. Browser and live Firebase not tested. App.tsx still has @ts-nocheck.
