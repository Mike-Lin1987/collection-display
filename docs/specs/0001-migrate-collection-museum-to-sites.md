# Migrate the Collection Museum to GPT Sites

## Problem Statement

The Collection Owner needs to keep the personal collection museum available without consuming another Supabase free project. The current application depends on Vercel, Supabase Postgres, Vercel Blob, a shared admin password, and an external OpenAI image-recognition flow. The Public Gallery and the 36 existing Collection Items must move without data loss, while management remains private and duplicate checking remains useful without an external AI API.

## Solution

Run the collection museum on GPT Sites. Store structured collection data in D1 and image bytes in R2, keep the Public Gallery anonymously readable, and protect every management page and write operation with ChatGPT sign-in plus the Owner Allowlist. Preserve the museum presentation and existing collection workflows, remove the retired AI-recognition workflow, and retain advisory Possible Match checks based on image hash and collection metadata.

Migrate the two Collection Categories, 36 Collection Items, descriptions, images, tags, settings, and duplicate relationships as a verified copy. Keep the legacy deployment available until record counts, image availability, public browsing, owner management, and access control have passed verification. Export a complete backup before any separately approved Legacy Service Retirement.

## User Stories

1. As a public visitor, I want to open the collection museum without signing in, so that I can browse the owner's collection.
2. As a public visitor, I want to see each Collection Category with its cover, item count, and latest addition, so that I can understand the collection at a glance.
3. As a public visitor, I want to browse all Collection Categories, so that I can choose an area of interest.
4. As a public visitor, I want to open a Collection Category by its stable slug, so that bookmarks and shared links continue to work.
5. As a public visitor, I want Collection Items displayed in a responsive image grid, so that the gallery works well on phones and desktops.
6. As a public visitor, I want to search Collection Items by their descriptive fields, so that I can find a specific collectible.
7. As a public visitor, I want to filter by tag, year, and status, so that I can narrow a category without leaving the page.
8. As a public visitor, I want each Collection Item card to show its main image and key metadata, so that I can compare items quickly.
9. As a public visitor, I want to open a Collection Item detail page, so that I can see all images, complete metadata, notes, and tags.
10. As a public visitor, I want duplicate records to link to the original Collection Item, so that the relationship is understandable.
11. As a public visitor, I want unavailable images to fail gracefully, so that one missing object does not break the gallery.
12. As the Collection Owner, I want management routes to initiate ChatGPT sign-in, so that I no longer need a shared password.
13. As the Collection Owner, I want only my stable ChatGPT user ID to pass authorization, so that another signed-in visitor cannot manage my collection.
14. As the Collection Owner, I want every write request checked on the server, so that hiding buttons is not the only protection.
15. As the Collection Owner, I want to add a Collection Item with the existing metadata fields, so that the migrated site remains a complete catalog.
16. As the Collection Owner, I want to upload a main image and supporting images from a phone or desktop, so that new photos are stored in R2.
17. As the Collection Owner, I want image hashes generated before saving, so that Possible Match checks can compare new photos with the collection.
18. As the Collection Owner, I want to edit Collection Item fields, replace the main image, and add or remove supporting images, so that records stay current.
19. As the Collection Owner, I want deleted or replaced image objects removed when they are no longer referenced, so that R2 does not accumulate avoidable orphaned files.
20. As the Collection Owner, I want to delete a Collection Item only through an authenticated management action, so that public visitors cannot modify data.
21. As the Collection Owner, I want to create, edit, order, and delete Collection Categories, so that the museum organization remains manageable.
22. As the Collection Owner, I want category deletion to report when associated items prevent or affect the operation, so that I do not lose records unexpectedly.
23. As the Collection Owner, I want to manage common tags, brands, and collection statuses, so that item entry stays consistent.
24. As the Collection Owner, I want a Possible Match check before saving a new item, so that I can see whether it may already be cataloged.
25. As the Collection Owner, I want Possible Match candidates ranked by score with readable reasons, so that I can make the final decision.
26. As the Collection Owner, I want a Possible Match warning to remain advisory, so that I can still create a legitimate duplicate record.
27. As the Collection Owner, I want to mark a new record as a duplicate and link it to an existing Collection Item, so that duplicate holdings remain documented.
28. As the Collection Owner, I want duplicate scoring to retain the established field weights and thresholds, so that migrated behavior remains familiar.
29. As the Collection Owner, I want the retired OpenAI recognition pages and calls removed, so that the site has no external AI key or usage dependency.
30. As the Collection Owner, I want all 36 existing Collection Items and their descriptions retained, so that no research work is lost.
31. As the Collection Owner, I want every existing main and supporting image copied to R2, so that the new gallery does not depend on Vercel Blob.
32. As the Collection Owner, I want existing identifiers and duplicate relationships preserved where possible, so that internal links remain stable.
33. As the Collection Owner, I want a migration report comparing source and destination counts, identifiers, metadata, and image availability, so that I can verify completeness.
34. As the Collection Owner, I want the legacy site to remain available during verification, so that migration problems do not interrupt access.
35. As the Collection Owner, I want a complete export before old services are retired, so that I retain a recoverable copy.
36. As the Collection Owner, I want the first release published at a Sites-provided address, so that migration can be verified before configuring a custom domain.
37. As a maintainer, I want GitHub and Pull Requests to remain the source review workflow, so that application changes stay traceable.

## Implementation Decisions

- Preserve the existing public information architecture and museum-style interface: home, all collections, category gallery, and item detail routes remain stable.
- Preserve the existing management capabilities for items, categories, and settings while replacing shared-password authentication with dispatch-owned ChatGPT sign-in.
- Authorize management access by comparing the trusted, server-provided ChatGPT user ID with a single private Owner Allowlist value. Treat sign-in and ownership as separate checks.
- Protect management page rendering, API routes, server actions, uploads, image deletion, and migration operations on the server. Anonymous requests receive an authentication response; authenticated non-owner requests receive a forbidden response.
- Replace Postgres and Prisma runtime access with D1-compatible storage. Use a typed D1 data layer with prepared statements, explicit transactions or batches where supported, and checked SQL migrations.
- Preserve the relational model for Collection Categories, Collection Items, item images, tags, item-tag joins, settings, and duplicate relationships.
- Exclude AI-recognition run records and duplicate-check activity logs from the destination schema. Possible Match checks are computed when requested and do not require a history table.
- Remove the AI-specific item fields because the migrated product no longer performs external AI identification.
- Represent timestamps and dates as normalized ISO text in D1, booleans as constrained integers, JSON settings as validated text, and prices in a lossless decimal representation rather than floating-point arithmetic.
- Keep stable string identifiers for migrated records and generate collision-resistant string identifiers for new records.
- Replace Vercel Blob with R2. Store image metadata and stable object keys in D1, serve images through a same-origin route, validate content type and size, and prevent arbitrary object-key access.
- Generate the existing 64-bit average image hash in the browser for interactive uploads and provide a server-side equivalent for migration verification.
- Retain the established duplicate score weights: name 35, category 15, brand 10, series 15, model number 20, image hash 25, and year 5, capped at 100.
- Retain the established thresholds: 90 or above is highly likely owned, 70-89 requires confirmation, 50-69 is low similarity, and below 50 is normally considered new.
- Return no more than the highest-ranked relevant Possible Match candidates with their score, level, and field-based reasons. The result never blocks a create operation.
- Validate every item, category, settings, and duplicate-check payload at the server boundary and return readable Traditional Chinese errors.
- Keep public reads efficient with D1 indexes for category, creation time, name, brand, series, model number, year, status, image hash, and relation keys.
- Adapt the application to the Sites-supported Vinext and Cloudflare Worker runtime while preserving the TypeScript, React, App Router-style route organization, Tailwind styling, and reusable UI components where compatible.
- Remove Vercel-, Supabase-, Prisma-, Postgres-, password-authentication-, and external OpenAI-specific runtime dependencies after their replacements are working.
- Build a repeatable migration utility that reads a source export, uploads image bytes to R2, writes related D1 records in dependency order, can be safely retried, and emits a reconciliation report.
- The migration includes two Collection Categories, 36 Collection Items, descriptions, all item images, tags, settings, and valid duplicate links. Existing IDs are preserved where possible.
- Do not switch off or delete the legacy deployment during implementation. Legacy Service Retirement requires successful verification, a complete backup, and a separate explicit approval.
- Publish the initial verified build to the Sites Preview Address. Keep GitHub as the Source Repository and use a Pull Request for review and integration.

## Testing Decisions

- Prefer tests that exercise observable behavior rather than internal implementation details. The primary seam is the browser-visible application plus its HTTP boundaries running against an isolated D1/R2 test environment.
- Browser tests cover anonymous public browsing, responsive category and detail pages, search and filters, ChatGPT sign-in entry, owner-only management, non-owner rejection, item CRUD, image upload and replacement, category/settings management, and the advisory Possible Match workflow.
- API and authorization tests cover unauthenticated responses, authenticated non-owner responses, owner success, invalid payloads, missing records, duplicate links, and image-object access controls.
- Migration verification compares source and destination category/item/image/tag/setting counts, stable identifiers, descriptive fields, duplicate relationships, and image readability. The expected minimum is exactly two categories and 36 Collection Items.
- Existing unit-test seams for text normalization, search/filter behavior, image-hash distance, and duplicate scoring remain in use and are adapted only where their public types change.
- D1 query tests run against an isolated SQLite-compatible database and cover relational writes, cascading or guarded deletes, ordering, filtering, and serialization of dates, prices, booleans, and JSON.
- R2 tests use a controlled object-storage substitute and verify accepted image types, size limits, stable retrieval, replacement cleanup, and deletion only after reference checks.
- Final verification includes type checking, linting, unit and integration tests, a production Sites build, generated migration inspection, browser checks on phone and desktop viewports, and a post-publish smoke test.
- The legacy site remains untouched if any reconciliation, authorization, image, build, or browser acceptance check fails.

## Out of Scope

- External OpenAI Vision, product research, web search, model-generated metadata, and any `OPENAI_API_KEY` dependency.
- Migrating historical AI-recognition runs or duplicate-check activity logs.
- Automatic duplicate decisions or blocking new Collection Item creation based on similarity.
- Multi-owner roles, public account registration, social login providers other than ChatGPT, and a general user-management system.
- E-commerce, checkout, inventory sales, lending workflows, public comments, and visitor uploads.
- A custom domain during the first migration release.
- Immediate deletion of Supabase, Vercel, or Vercel Blob resources.
- Unrelated visual redesign or expansion beyond the existing collection museum workflows.

## Further Notes

- The current source of truth contains 36 Collection Items in two populated Collection Categories; the destination also includes an empty TOMICA Category requested during rollout. Prefer a fresh source export taken close to cutover. If the legacy database cannot be restored without deleting or pausing another user project, a locally validated 36-photo export may be used only after explicit user confirmation; the reconciliation report and final handoff must disclose that IDs and timestamps could not be preserved.
- The Owner Allowlist value is configured privately after the Collection Owner signs in once and the stable ChatGPT user ID is known. It must never be committed to GitHub or sent to the browser as authorization data.
- The existing deployment remains the rollback path until the Collection Owner accepts the Sites version.
- The dependency audit currently reports pre-existing moderate and high findings; remediation is tracked separately unless a dependency is removed as part of this migration.
