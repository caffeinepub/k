# Specification

## Summary
**Goal:** Automatically redirect users from the app’s main page to an external URL on load, without removing the existing main page code.

**Planned changes:**
- Add a client-side redirect on initial mount of the main page (App) to `https://tr7r6-xyaaa-aaaau-ac3ga-cai.icp0.io/`.
- Include a guard to prevent infinite redirect loops by skipping the redirect when the current location is already the target URL (including when hosted on that same origin).
- Keep the existing main page UI/logic intact, implementing the redirect as an additive change only.

**User-visible outcome:** When users open the app on the main page, they are automatically taken to `https://tr7r6-xyaaa-aaaau-ac3ga-cai.icp0.io/` without repeated reload/redirect loops.
