# Mobile Batch Collection Intake and Ownership Check

## Problem Statement

The Collection Owner needs to add many physical collectibles from a phone without creating each Collection Item manually. The current single-item flow uploads a photo before the Collection Item exists, which makes the pre-save preview unreadable, and it does not recognize descriptive fields. The owner also needs a separate, disposable camera check to learn whether a collectible may already be in the museum without creating or retaining anything.

Because the museum's existing management APIs are public, adding a paid AI endpoint without a separate protection boundary would let any visitor consume the owner's OpenAI budget. Batch work must also tolerate individual recognition failures, interrupted mobile sessions, and legitimate duplicate holdings without losing completed work or making destructive decisions automatically.

## Solution

Add a password-protected mobile Batch Collection Intake workflow. The owner selects one existing Collection Category and up to 20 photos. The browser normalizes each photo to a correctly oriented JPEG with an approximately 88 percent quality setting and a maximum 2048-pixel edge. Each photo is processed independently with `gpt-5.6-luna` image analysis at original detail, saved immediately as one Collection Item in the chosen category, and marked as a Pending Details Collection Item. Recognition supplies the name, brand, series, model number, possible year, short description, and tags. A failed recognition still saves the accepted photo under a deterministic pending-recognition name and remains available for retry or later editing.

Show per-photo progress and preserve every completed Collection Item when the page closes or the network fails. Unfinished photos stop without background processing or further AI spend. After the batch, place each new Possible Match beside its existing candidates in Duplicate Review Groups. The owner may keep both items independently, link a legitimate duplicate holding, or delete only the accidental new upload and its unreferenced image.

Add a separate password-protected Ownership Check action that opens the phone camera, normalizes one photo to the same 2048-pixel JPEG profile, recognizes descriptive fields with `gpt-5.6-luna`, computes its image hash, and compares it with existing Collection Items. It displays at most three Possible Matches with scores, reasons, existing photos, and a clear likely-owned or no-match conclusion. The check never stores the captured photo, AI output, comparison history, or a Collection Item.

Keep the OpenAI API key and management-authentication secrets server-side. Public Gallery browsing remains public. AI-backed actions require a reusable device session established with the management password.

## User Stories

1. As the Collection Owner, I want to start Batch Collection Intake from my phone, so that I can catalog many collectibles efficiently.
2. As the Collection Owner, I want AI-backed actions protected by a management password, so that anonymous visitors cannot spend my API budget.
3. As the Collection Owner, I want a successful management login to persist on the same device, so that I do not re-enter the password for every photo.
4. As a public visitor, I want the Public Gallery to remain accessible without the management password, so that browsing remains frictionless.
5. As the Collection Owner, I want to choose one existing Collection Category before selecting photos, so that AI never guesses where the batch belongs.
6. As the Collection Owner, I want every photo in one batch placed in the selected Collection Category, so that category assignment is predictable.
7. As the Collection Owner, I want to upload at most 20 photos in one batch, so that mobile memory and network use remain bounded.
8. As the Collection Owner, I want each selected photo to create one Collection Item, so that different collectibles are never merged automatically.
9. As the Collection Owner, I want phone photos automatically oriented, resized, and compressed, so that recognition retains useful detail without uploading oversized originals.
10. As the Collection Owner, I want the normalized photo to have a maximum 2048-pixel edge, so that small labels and product details remain visible to AI.
11. As the Collection Owner, I want the same normalized photo stored in R2, so that the museum does not retain a second full-resolution original.
12. As the Collection Owner, I want each photo processed independently, so that one failure does not stop the whole batch.
13. As the Collection Owner, I want visible queued, resizing, uploading, recognizing, saving, completed, and failed states, so that I know what the phone is doing.
14. As the Collection Owner, I want completed items saved immediately, so that progress survives a later interruption.
15. As the Collection Owner, I want unfinished work to stop when I leave the page, so that the site does not continue spending AI budget in the background.
16. As the Collection Owner, I want failed photos to be retryable individually, so that I do not repeat successful work.
17. As the Collection Owner, I want `gpt-5.6-luna` to recognize the Collection Item name, so that the saved record is identifiable.
18. As the Collection Owner, I want AI to recognize brand, series, model number, and possible year, so that common descriptive fields are prefilled.
19. As the Collection Owner, I want AI to write a short description and suggested tags, so that the new Collection Item is useful before manual editing.
20. As the Collection Owner, I want uncertain fields omitted instead of invented, so that generated metadata does not look authoritative.
21. As the Collection Owner, I want a recognition failure to save the photo with a pending-recognition name, so that no accepted collectible is lost.
22. As the Collection Owner, I want every batch-created record marked as a Pending Details Collection Item, so that I can find unfinished records later.
23. As the Collection Owner, I want a Pending Details badge and filter, so that I can work through incomplete records efficiently.
24. As the Collection Owner, I want to mark a Collection Item's details complete after editing, so that it leaves the pending queue.
25. As the Collection Owner, I want the uploaded photo preview to work before and after the Collection Item is saved, so that a successful upload is visually clear.
26. As the Collection Owner, I want Possible Matches calculated from image hash and recognized metadata, so that repeated photos and similar collectibles are surfaced.
27. As the Collection Owner, I want new and existing candidates placed together in a Duplicate Review Group, so that comparison is easy on a phone.
28. As the Collection Owner, I want to keep two candidates independently, so that similar but distinct collectibles are not linked.
29. As the Collection Owner, I want to link a legitimate duplicate holding, so that owning two of the same collectible remains documented.
30. As the Collection Owner, I want to remove an accidental new duplicate upload, so that the extra record and its unreferenced photo do not remain.
31. As the Collection Owner, I want no duplicate action taken automatically, so that AI cannot merge or delete my collection.
32. As the Collection Owner, I want a dedicated Ownership Check button, so that I can check an item without adding it.
33. As the Collection Owner, I want Ownership Check to open the phone camera directly, so that the check requires minimal taps.
34. As the Collection Owner, I want Ownership Check to use the same 2048-pixel normalization and `gpt-5.6-luna` recognition, so that comparison quality is consistent.
35. As the Collection Owner, I want Ownership Check to compare image hash and recognized metadata with existing Collection Items, so that results use both visual and descriptive evidence.
36. As the Collection Owner, I want at most three Ownership Check candidates with scores and reasons, so that the result is focused and explainable.
37. As the Collection Owner, I want a clear likely-owned or no-match conclusion, so that I can decide whether to proceed with a later intake.
38. As the Collection Owner, I want Ownership Check to avoid saving the photo, so that a disposable check does not become part of my collection.
39. As the Collection Owner, I want Ownership Check to avoid saving AI output or history, so that closing the result leaves no retained check record.
40. As the Collection Owner, I want an AI or network failure in Ownership Check to show a retryable error without side effects, so that the museum remains unchanged.
41. As the Collection Owner, I want API keys and management secrets hidden from the browser and source repository, so that visitors cannot extract them.
42. As the Collection Owner, I want readable errors for unsupported or unreadable phone images, so that I know which photos need replacement.
43. As the Collection Owner, I want JPEG, PNG, WebP, GIF, and common phone HEIC/HEIF inputs normalized in the browser when supported, so that selecting from the phone library works naturally.
44. As the Collection Owner, I want safe fallback guidance when the browser cannot decode a selected format, so that the rest of the batch can continue.

## Implementation Decisions

- Introduce two explicit workflows: Batch Collection Intake persists Collection Items, while Ownership Check is ephemeral and side-effect free.
- Require a management-authentication session for all OpenAI-backed endpoints. Public Gallery reads remain anonymous. Authentication uses server-side secret verification and an HTTP-only, secure, same-site session rather than exposing the management password to client code after login.
- Keep the OpenAI API key and authentication secrets in GPT Sites runtime configuration and ignored local environment files only.
- Use the OpenAI Responses API with `gpt-5.6-luna`, an image input at original detail, and a strict structured response for name, brand, series, model number, possible year, description, tags, per-field uncertainty, and an overall recognition confidence.
- Do not send a publicly fetchable R2 image URL to OpenAI. Send the normalized image bytes from a server boundary so that unreferenced uploads do not need public read access.
- Normalize images before network transfer: honor encoded orientation, preserve aspect ratio, cap the longest edge at 2048 pixels, and encode JPEG near 88 percent quality. Do not retain the original full-resolution phone file.
- Limit one Batch Collection Intake to 20 photos. Orchestrate the batch from the browser with bounded concurrency and independent per-photo state so completed items commit immediately and closing the page stops unfinished work.
- Treat one batch photo as one Collection Item. Apply the user-selected existing Collection Category to every item in that batch.
- Persist recognized descriptive fields only when the model supplies supported values. Leave uncertain fields empty and retain recognition confidence for review.
- Add a dedicated lifecycle field for Pending Details rather than overloading the existing collection-condition status. Existing Collection Items remain complete by default.
- When recognition fails after a valid photo is accepted, persist a Pending Details Collection Item with a unique pending-recognition name and the uploaded image. Preserve a retryable recognition state without blocking the rest of the batch.
- Make pre-save preview independent of the referenced-image read policy. Continue restricting permanent same-origin image reads to referenced R2 objects after save.
- Extend Possible Match computation to return stable, explainable candidate groups for batch-created items. Keep the existing score weights and thresholds unless test evidence demonstrates an incompatibility.
- Duplicate Review Group actions are explicit: retain separately, mark and link a duplicate holding, or delete only the newly created accidental upload. Every destructive action requires the existing user confirmation behavior and server-side reference cleanup.
- Ownership Check sends one normalized image for recognition and computes its image hash without first writing R2 or D1. It returns no more than three candidates and never persists the photo, recognition result, candidates, or history.
- The Ownership Check camera input should request the environment-facing camera on capable mobile browsers while preserving a file-picker fallback.
- Unsupported or undecodable phone formats fail per file with a readable message. The batch remains usable for the other photos.
- Return structured, Traditional Chinese API errors without exposing upstream credentials, raw prompts, or sensitive provider details.
- Bound AI request duration and output size, reject oversized payloads after normalization, and avoid automatic provider retries that could duplicate charges. User-initiated retry remains available.

## Testing Decisions

- Prefer observable behavior at the browser and HTTP boundaries. The primary seam is the complete mobile workflow running against isolated D1/R2 bindings and a deterministic OpenAI HTTP substitute.
- Browser tests cover management login, existing-category selection, the 20-photo limit, photo state transitions, interruption semantics, per-file retry, working previews, pending-details filtering, and Ownership Check camera/file fallback.
- Worker/API tests cover authenticated and unauthenticated calls, session expiry, input validation, structured recognition parsing, uncertain and malformed AI output, timeouts, non-persistence guarantees, and safe Traditional Chinese errors.
- Image-normalization tests use representative portrait, landscape, rotated, transparent, oversized, and unsupported fixtures and verify dimensions, orientation, MIME type, and size without asserting encoder-internal bytes.
- Data tests cover the Pending Details lifecycle, immediate per-item persistence, recognition-failure placeholders, selected-category enforcement, and backward compatibility for existing Collection Items.
- Possible Match tests cover image-hash and recognized-metadata scoring, at most three Ownership Check results, group construction, and each explicit Duplicate Review Group action.
- A non-persistence test takes snapshots of D1 and R2 before and after Ownership Check and requires no differences.
- Existing unit and Worker tests remain the regression baseline. The new highest-level test closes the current gap where upload and referenced-image reads pass independently but pre-save preview fails.
- Final verification includes type checking, linting, all unit and Worker tests, production build, desktop and mobile browser checks, and one controlled live OpenAI smoke test with a non-sensitive fixture.

## Out of Scope

- Automatically choosing or creating a Collection Category.
- Combining multiple photos into one Collection Item during Batch Collection Intake.
- Retaining original full-resolution phone photos.
- Background processing after the browser page closes.
- More than 20 photos in one batch.
- Automatically merging, linking, or deleting Possible Matches.
- Persisting Ownership Check photos, AI output, candidates, or history.
- Replacing the Public Gallery with an authenticated site.
- Researching market price, purchase source, release date, or external product facts from the web.
- Automatically filling purchase date, purchase location, price, quantity, or collection-condition status.
- Retrospectively recognizing all existing Collection Items.
- Resolving pre-existing dependency audit findings unrelated to this feature.

## Further Notes

- OpenAI image analysis is token-billed. Normalization and bounded output keep cost predictable, but the UI should describe that retries consume additional usage.
- Vision output can be wrong. Recognized fields are suggestions on a Pending Details Collection Item and never proof of identity or ownership.
- The current repository intentionally removed external AI in the Sites migration. ADR 0005 records why this narrower, protected reintroduction is now accepted.
- The local baseline before this work passed type checking, linting, 26 tests, and a Vinext production build. The dependency install reported 4 moderate and 8 high pre-existing audit findings.
