# ProgressX changelog

Production: root `index.html`. Version labels identify frontend releases; they do not approve commercial launch or change data formats. Exact commits and CI/deployment evidence are recorded in `docs/DEVELOPMENT-LOG.md`.

## 2.3.4 — 2026-12-30 — compact weather card

- Show the highest remaining rain estimate for the forecast location’s local day, with its hour. Compare models beyond the first six hours.
- Move source attribution, forecast diagnostics and location controls to Weather & Alerts.

## 2.3.3 — 2026-12-29 — rain model comparison

- Compare rain odds from NOAA GFS, DWD ICON and ECMWF IFS at the selected point and aligned hour. Show the range, time and a rain-jacket suggestion for high estimates, including disagreement.

## 2.3.2 — 2026-12-29 — current rain and location

- Show the rain-jacket warning when the weather model indicates current rain or showers, independently of the hourly probability.
- Label the hourly probability and add a direct location settings shortcut on Home.

## 2.3.1 — 2026-12-29 — weather layout and rain warning

- Move weather to the top of Home, improve the compact readings and keep hourly scrolling inside the card.
- Show a red rain-jacket recommendation when rain probability exceeds 70% in the next 24 hours and rain alerts are enabled.

## 2.3.0 — 2026-12-28 — weather and alerts

- Add an opt-in Home forecast with next-24-hour details and editable rain, heat, cold and wind warnings.
- Add a dedicated Settings category with manual city search, permission-based device location, units and browser alerts while the app is open.
- Cache forecasts for 30 minutes and mark saved offline forecasts as outdated. Weather preferences and cache stay on the device, scoped to the signed-in account and separate from fitness data and sync.
- Forecast data comes from Open-Meteo’s free non-commercial service. Revert the weather release commit to roll back the frontend.

## 2.2.1 — 2026-12-24 — data protection update

- Reject stale snapshot writes on the server and retain edits on the device when sync conflicts occur. See [PR #105](https://github.com/3bHussein/ProgressXX-Web/pull/105).
- Keep earlier versions of account snapshots and supported records when they are updated or deleted.
- Place the editable workout note above the last saved note. See [PR #104](https://github.com/3bHussein/ProgressXX-Web/pull/104).

## 2.2.0 — 2026-12-10 — frontend release

- Expose the weekly workout report on Home and at the top of Progress, independently of the collapsed calendar. Retain PDF print and HTML export.
- Make recent releases reachable via Settings → What’s new. Replace the legacy static feature inventory with dated, user-facing release notes and links.
- Add an offline Egyptian reference view to the existing Food Library search, with Egyptian baladi bread and a plain boiled fava bean reference. Saving a product uses the existing confirmation flow.
- Simplify duplicate Home and Food controls while preserving the Calculator in More and the existing Food workflows.

## 2.1.1 — 2026-11-19 — frontend release candidate

- Compact the mobile Food summary and show Quick add when requested. Add direct recent, favorite and barcode actions, collapsible meals and keyboard focus return after editing.
- Retain the Food portions, history, offline queues and account storage contracts. Expand synthetic browser coverage for Arabic and English mobile widths and Food actions.
- Pin Playwright CI and the Pages smoke job to Ubuntu 24.04. See [PR #53](https://github.com/3bHussein/ProgressXX-Web/pull/53) and the [development notes](docs/COMPACT-FOOD-NAVIGATION.md#november-19-verification) for the release checks and deployment status.

## 2.1.0 — 2026-10-14 — verified frontend release

- Preserve Food portion metadata across confirmed refreshes; show explicit calorie units and whole-entry quantities when a physical portion is unknown.
- Manage training-day names and future exercise plans without deleting saved history.
- Readable Settings categories with device-level Arabic/English selection, RTL layout and protected user/protocol values across eight pages.
- Add regression coverage for Food refresh/editing, training-plan recovery, language persistence and category keyboard access.
- No production database migration or commercial launch approval.

## 2.0.1 — 2026-10-14 — frontend release candidate

- Main navigation now identifies its current page for assistive technology; keyboard selection retains button focus.
- Fix the mock full-UI logout harness to explicitly handle only the expected pending-sync confirmation; production sign-out behavior is unchanged.
- Establish frontend version/changelog policy. Diagnostics and backup metadata use the same APP_VERSION; backup format remains version 3.
- Verified preceding work carried into this candidate: Food priority/collapsible layout and alphabetical quick-add ([PR #29](https://github.com/3bHussein/ProgressXX-Web/pull/29)); sanitized local Diagnostics and operations runbook ([#30](https://github.com/3bHussein/ProgressXX-Web/pull/30)); independent Insights error recovery ([#31](https://github.com/3bHussein/ProgressXX-Web/pull/31)); named anatomy/Insights controls and keyboard focus/scroll retention ([#32](https://github.com/3bHussein/ProgressXX-Web/pull/32)).
- Local full suite78/78 PASS, including a deterministic one-confirmation mock logout and preserved synthetic records. [PR #33](https://github.com/3bHussein/ProgressXX-Web/pull/33) merged as6615fe6; all eight PR/four matching main checks SUCCESS and deployed bytes verified. Full UI PR/main/deploy each logged one expected pending confirmation. See [Development Log](docs/DEVELOPMENT-LOG.md) for exact runs and limits. Existing data and sync contracts unchanged; database experiments remain paused. Full accessibility/physical-device and P0 acceptance remain open. Commercial launch NOT APPROVED.

## 2.0.0 — previous frontend baseline

Historical runtime label used before version/changelog policy was introduced. Multiple earlier commits share this label; use their recorded commit SHAs to distinguish them. This entry does not invent a release date or retroactively certify earlier deployments.

