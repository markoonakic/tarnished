# Changelog

## [Unreleased]

## [0.3.17] - 2026-12-21

### Fixed

- Every "Extract with AI" and "Run again" button for an extraction now asks first, with the same message as the job lead card ("Send this posting to the configured AI service?"). Before, the buttons in the Profile match and Review extracted data sections started the extraction directly.
- While a transcription runs, the round page shows its step ("Transcribing …" or "Assigning parts and roles …") also when the transcription panel is closed. "Read transcript" and "Interview feedback" wait until the speakers are assigned, so the transcript no longer opens with every part as "Unknown".
- When a transcription ends after you closed its panel, the round page loads the new transcript without a manual reload.
- Profile lists reach the AI as plain text ("Python, PostgreSQL, pytest"), so quotes in profile match and interview preparation no longer show a list literal such as ['Python', 'PostgreSQL']. Saved profile matches and preparations made before this change show as out of date once; run them again.

## [0.3.16] - 2026-12-21

### Fixed

- Interview feedback now selects evidence by integer key, as the other AI tasks do. The server inserts the original passage. The answer can select only candidate speech, the question only interviewer speech, and the finding needs one job requirement. A model that follows the schema cannot link a wrong passage.
- When the server rejects an AI answer, it sends one correction request that names the failed rule and where. The second answer goes through the same checks. If it fails again, the job fails as before. The repair is logged as a validation event.
- AI requests (reports and automatic transcript sections) send no output-token limit. Reasoning tokens no longer cut off answers. The byte limits and time limits stay. If the service still stops early, the message tells you to try again or to choose a model with a larger output limit.
- A provider failure with HTTP 429 or 5xx, a timeout or a connection error is tried up to two more times (after 2 s and 6 s), inside the same time limit. Other 4xx failures are not tried again.

## [0.3.15] - 2026-12-14

### Fixed

- Count cancelled interview rounds in the interview outcomes chart. The round form saves the outcome "cancelled", but the chart counted a "withdrew" value that is never saved, so cancelled rounds showed as Pending. The chart legend and help text now say Cancelled, in English and Serbian.

### Changed

- Update dependencies with published security advisories: axios 1.22.0, react-router-dom 7.18.7, litellm 1.106.12, aiohttp 3.14.5, filelock 4.5.3 and other indirect backend packages. Declared package ranges are unchanged.

### Added

- Add a regression test that counts each saved round outcome once.
- Make the audio gap test independent of the FFmpeg version.

## [0.3.14] - 2026-10-12

### Fixed

- Generate pipeline feedback at full data size with compact, complete record citations and retained evidence. Keep source, quote, ownership and report-size checks strict.
- Use structured output contracts and exact source selections for extraction, profile comparison, preparation and feedback. Keep verified extraction fields when another proposal has an invalid quote, and show omitted items for review.
- Capture the main job posting before applying text limits. Preserve original Serbian and Cyrillic text, candidate requirements and application deadlines without treating employer benefits or dates as requirements.
- Keep saved report content and job status consistent while generation completes. Refresh expiring browser sessions before requests, and let sign-in replace an old session without renewing it first.
- Wait for available interview round types before saving, and show the selected analytics period with the existing button styles.

### Added

- Add regression coverage for full-size pipeline evidence, exact citations, extraction field contracts, Unicode text, deadline capture, archive verification, report publication and session expiry.

## [0.3.13] - 2026-10-12

### Fixed

- Keep saved application and interview feedback after extracting a different job lead or application. Only reports that use changed evidence become stale; pipeline feedback still updates when its inputs change.
- Keep unrelated feedback generations unchanged after automatic saves, reviewed saves, requirement confirmation and profile edits. Changes to shared skills or work history still invalidate reports that use that evidence and remove unsafe saved quotes.
- Preserve archive import and export behavior, including report validation and shared profile evidence cleanup.

### Added

- Add regression tests for extraction scope, converted leads, profile input changes, saved report contents and generation counters.

## [0.3.12] - 2026-10-12

### Added

- Add the per-user “Review AI extraction before saving” switch in Settings > Personalization > Features. It is off by default and is included in preferences, JSON and ZIP exports, and Replace imports.
- Save validated extraction fields, responsibilities, confirmed requirements and the matched or new company automatically when review is off. The server finishes the save even after the page is closed. Saved summaries keep the source quotes and accepted items.

### Fixed

- Accept all now selects an existing company by its trimmed name without case sensitivity, or creates a new company when Save reviewed is used. The company row shows its status and uses the existing company picker for edits.
- Explain blocked Save reviewed actions in translated help tips. Failed company lookups can be retried without losing review choices or creating duplicate companies.
- Keep proposals available for review if an automatic save finds a changed target or a conflict. Keep owner isolation, revision checks and quote validation.
- Keep feedback guidance in one title help tip for application, interview and pipeline feedback.

## [0.3.11] - 2026-10-12

### Fixed

- Stop a crash on self-hosted installs opened over plain HTTP (for example a LAN or VPN address). Request keys no longer need `crypto.randomUUID`, which browsers offer only on HTTPS or localhost. A lint rule keeps the call out of the app.

## [0.3.10] - 2026-10-11

### Added

- Use the same Media Files and transcript controls in New and Edit Round as on the round card. Queue recordings and pasted or file transcripts, then upload them after the round is saved.
- Add regression coverage for ten QA rounds, including concurrent edits, lost responses, pending writes, uploads, account settings, archive restore and both interface languages.

### Fixed

- Keep the complete application round card, including playback, transcript editing and interview feedback. Restore the field background on shared dropdowns.
- Keep drafts and upload queues after errors. Recover retried creates and recording uploads without duplicates, reject stale edits and deletes, and protect all pending writes with one shared exit guard.
- Lock competing editors and actions during saves. Keep failed participant names, appearance changes and security drafts ready for retry, and translate request errors in English and Serbian.
- Preserve archive links, preferences and supported evidence while keeping account authority and other owners unchanged. Return a temporary busy response when the database pool is exhausted.
- Correct search limits, contact labels, default settings, action hover states, navigation links, card spacing and help tips without removing existing functions.

## [0.3.9] - 2026-10-09

### Fixed

- Restore profile city and country from ZIP archives in Replace mode. Keep account identity, credentials and other owners unchanged.
- Disable decision and reset controls on converted job leads. Explain the existing application link in an English or Serbian help tip.
- Put ZIP import, theme, accent color and empty interview feedback instructions in help tips. Add these phrases to the UI audit in both languages.

### Added

- Archive round-trip and owner-isolation checks for profile location, plus converted-lead decision and translated help-tip regression tests.

## [0.3.8] - 2026-10-09

### Fixed

- Use shared Button and TextLink components on every screen. Keep action hover backgrounds, navigation hover colors, pointer cursors, focus rings and a 14px body font consistent.
- Place dropdowns, menus and help tips in one opaque native popover layer above cards and modal forms. Keep participant options reachable with a pointer.
- Ask for the sent date when a status move leaves an undated Preparing application. Default to today and use the same dialog on the board, detail page and edit form.
- Restore the complete Add/Edit Round form, including optional times, completion, outcome, notes, transcript and recording uploads, summaries and safe upload retries. Put the added interview fields in a separate section.
- Show an explicit next step in Profile match. Confirm existing requirements with a visible list, or start extraction before comparison. Keep permission checks and archive support.
- Align task deadline dates, use one dashboard quick-action component, make whole board cards clickable, show status transitions in activity, and expose full requirement labels on focus.
- Move remaining transcript, import, export and empty-chart explanations into help tips.

### Added

- A local Playwright UI audit for hover rules, fonts, cursors, popover layers, card gaps and help text in English and Serbian at desktop and mobile widths.
- Regression tests for every built-in status pair, round file uploads and retry, explicit requirement confirmation, owner isolation, archive round trips and shared controls. Lint prevents new handwritten buttons and links outside the shared components.

## [0.3.7] - 2026-10-09

### Fixed

- Restore complete interview round cards on application pages, including media, transcript editing, feedback, scheduled and completed times, and summary notes. Keep the interview detail page and its new fields.
- Use the existing button, link, card and hover styles across the account, profile, company, contact, lead, application, interview and task screens. Fix gaps between detail and analytics cards.
- Put analytics, board, profile, document and review explanations in translated help tips instead of footnotes. Keep disabled-action guidance in tooltips.
- Group tasks inside cards and collapse deadlines without reminders into one closed group.

### Added

- Optional browser notifications for due reminders while the app is open. Ask permission only when enabled, check each minute, remember notified IDs per account in this browser, and open Tasks when a notification is selected. No push service or background server is required.
- Tests for complete round cards, notification permission and polling, duplicate prevention, reminder owner isolation, collapsed deadlines and help tips.

## [0.3.6] - 2026-10-09

### Fixed

- Retain bounded original interview and application feedback inputs so later record changes do not prevent archive restore. Keep citation, checksum, size and same-owner reference checks.
- Skip only saved reports whose content cannot be verified, including older stale reports, and show a translated import summary. Invalid archive structure still rejects the complete import.
- Translate interview and pipeline feedback request accessible names in Serbian.
- Test stale three-scope report round trips, replaced transcript input, skipped legacy reports and tampered quotes on SQLite and PostgreSQL.

## [0.3.5] - 2026-10-09

### Fixed

- Select profile permission-count forms from the total number of items, including Serbian singular and few forms.
- Use singular English proposal and legacy pagination labels, with complete Serbian count-form coverage.
- Test profile totals in the page and include all inflected count labels in the shared language tests.

## [0.3.4] - 2026-10-09

### Fixed

- Restore ZIP archives with saved pipeline feedback, including stale reports and saved profile comparisons. Keep the original bounded input snapshot, exact citation checks and owner-scoped references; imported results remain unverified and inactive.
- Verify older pipeline reports against recorded historical status data instead of changed live statuses.
- Use correct English and Serbian preparation, pipeline and posting count forms. Check all Serbian count labels for one, few and other forms.
- Add archive round-trip coverage for saved interview, application and pipeline feedback, reviewed extraction, profile comparisons and preparation drafts.

## [0.3.3] - 2026-10-09

### Fixed

- Preserve unknown sent dates when restoring Preparing applications from an archive.
- Show explicit extraction and feedback retry dialogs instead of browser confirmation prompts.
- Keep edited and rejected proposals when accepting the remaining extraction rows.
- Refresh contact-link revisions after extraction and use only reviewed requirements after review.
- Use consistent localized dates and the selected time zone for record timestamps.
- Translate profile evidence, import phases, key presets and current extraction values; fix Serbian plurals and person labels.
- Open Questions & answers when adding a question and keep reminder shortcuts inside their card.
- Tell feedback models to use bounded exact citations instead of oversized source objects; keep the strict 2000-character validator.

## [0.3.2] - 2026-10-09

### Fixed

- Interview preparation schemas now require confirmed requirement references for
  review topics, technical topics, practice questions and profile gaps, and profile
  evidence for personal examples. Prompts use these same constraints, so missing
  citations are not presented as valid output. Source checks stay strict.

## [0.3.1] - 2026-10-08

### Fixed

- Reviewed extraction prompts now include the canonical work-mode, employment-type
  and pay-period values required by validation, while keeping original source quotes.
- Application timestamps and board interview times keep their UTC offsets on SQLite,
  so local-time displays and recent-activity ages remain correct.
- Company activity timestamps retain their offsets without changing date-only values.

## [0.3.0] - 2026-10-08

### Added

- Account requests with administrator approval, last-login information and account deletion.
- Professional profiles with per-section and per-item AI permissions.
- Companies and contacts linked to leads, applications and interviews.
- Private notes, seven reminder kinds and a Tasks page.
- Interview detail pages, preparation lists and a month/week calendar.
- Application boards, Preparing records, archives, status reasons and expanded filters.
- Lead decisions, priorities, tags, deadlines and additional document attachments.
- Dashboard pipeline, upcoming interviews, tasks and recent activity.
- Response and stage statistics, source outcomes, activity history and requirement summaries.
- Reviewed AI extraction, profile evidence comparisons and selected preparation drafts.
- English and Serbian (Latin script) interface languages.

## [0.2.5] - 2026-10-05

### Fixed

- Saved feedback no longer displays internal fallback text or per-finding limitation notes.

## [0.2.4] - 2026-10-05

### Added

- Application sorting by applied date, company, status and last update, with
  stable pagination and URL state.

### Fixed

- Unknown model-output fields are dropped in every feedback scope, with safe
  diagnostic categories. Required fields, types and grounding checks stay strict.
- Independent pipeline sections run up to three at a time. Findings and durable
  checkpoints keep their source order, deadlines and safe interruption handling.
- Feedback always shows its saved period. Starting and running labels use the
  requested period, not a later chart selection.
- Job extraction preserves stated net/gross pay, pay period, employment terms
  and conditions such as no initial on-call duty.
- Later report sections retain saved round dates and outcomes. Advice treats
  completed rounds as past and distinguishes future practice from a next round.
- The settings guide explains that some models on OpenAI-compatible proxies
  require Chat Completions even when the proxy also offers the Responses API.

## [0.2.3] - 2026-10-05

### Fixed

- Pipeline feedback accepts JSON citations with equal values despite differences in
  spacing, key order, Unicode escaping or number format. Fabricated values and
  records outside the selected sources remain rejected (#85).
- Feedback reports can use one JSON code fence or plain surrounding text. Invalid
  JSON still fails with a safe parse error category (#85).
- Each pipeline section keeps original metric context, and the prompt requires a
  metric citation in every finding (#85).
- Extra feedback findings, citations and coaching items are reduced to display
  limits only after validation. Kept citation pointers are remapped safely.
- Queued feedback panels keep checking status when another round or browser tab
  has focus, so completed reports appear without a reload.
- Provider reasoning metadata has a separate bounded response allowance. Report
  text keeps its 100 KB limit, and pipeline sections have a five-minute deadline.

## [0.2.2] - 2026-10-04

### Fixed

- Clearer password rules and speech presets that keep the selected option (#80).
- Automatic recovery of saved data after connection failures (#81).
- Job-lead save notifications, untitled leads, a transcription dialog and shorter
  feedback panels (#82).
- More reliable feedback with valid source checks and plain error messages (#83).

## [0.2.1] - 2026-10-03

### Added

- Browser first-run admin setup with one-time, race-safe account creation.
- Password confirmation and automatic sign-in after first-run setup.

### Fixed

- The setup page no longer shows an incorrect command. After setup, it explains
  that accounts are managed by an administrator.
- Quick-start instructions use browser setup; the manage CLI remains available
  for account recovery.

## [0.2.0] - 2026-10-02

### Added

- Save job leads without AI, edit their fields and convert them into applications
  from the web app, CLI or browser extension.
- Interview audio/video transcription with separate speech configuration and an
  optional local English speech service.
- Editable transcripts with speaker roles and passage references.
- Saved interview, application and pipeline feedback with source citations,
  explicit generation and outdated-result indicators.
- Compatible text services using Chat Completions or the Responses API.
- Admin-managed accounts, password changes, session controls and host-only owner
  setup and recovery.
- Device and manual time zones, plus optional dashboard sections.

### Changed

- Dashboard and analytics use consistent local-day calculations and recorded
  application evidence. Missing history remains distinct from confirmed outcomes.
- Application documents, response facts and status history can be corrected with
  revision checks through the web app and CLI.
- API-key scopes apply to reports, transcript processing and structured archives.
- Compose installs use a pinned image and prepare storage before startup.
- CI checks SQLite and PostgreSQL, extension packages and documentation builds.
- Dependency and GitHub Actions versions were updated.

### Fixed

- Theme and user preference updates no longer overwrite each other.
- Dashboard data refreshes after related changes; analytics does not substitute
  sample data when an API request fails.
- Zero-baseline KPI changes show `New`; unchanged values show neutral `0%`.
- Helm migration containers receive the configured environment sources.
- Helm-only release publication works when container publication is disabled.

## [0.1.7] - 2026-04-11

### Fixed

- CLI help output works with Homebrew smoke tests and styled terminal output.

## [0.1.6] - 2026-04-11

### Added

- CLI `auth init`, `auth whoami` and `auth doctor` for API-key authentication.
- Backend `/api/auth/whoami` identity endpoint.

### Fixed

- Audio MIME detection during ZIP import/export.

## [0.1.5] - 2026-04-11

### Changed

- Durable import and ZIP-export jobs with progress and failure information.
- Shared analytics queries and scoped API access across clients.

### Fixed

- Import rollback, file-path safety and PostgreSQL foreign-key parity.
- Job-lead conversion and archive relationships across database modes.

## [0.1.4] - 2026-04-09

### Changed

- Separate JWT browser sessions and scoped API keys for machine clients.
- API-key presets, canonical job descriptions and normalized reference names.

### Fixed

- PostgreSQL migrations, default seeding and imported application relationships.
- Axios security update.

## [0.1.3] - 2026-03-30

### Added

- Deployment-configured trusted hosts and matching Helm values.

## [0.1.2] - 2026-03-28

### Added

- Standalone CLI package and release distributions.

### Fixed

- WAV MIME aliases and profile-scoped CLI keyring storage.

## [0.1.1] - 2026-03-28

### Changed

- Smaller import services, extension modules and frontend state helpers.
- Frontend and extension test coverage in CI.

### Fixed

- Admin search pagination, modal state, import errors and iframe data isolation.
- ZIP handling and dependency security updates.
