# Collection Museum

A personal collection catalog with a public gallery and, by explicit owner choice, public management actions.

## Language

**Collection Item**:
A single recorded collectible, including its descriptive metadata, images, tags, and duplicate relationship.
_Avoid_: Product, asset

**Collection Category**:
A named grouping used to organize collection items for public browsing and management.
_Avoid_: Folder

**Public Gallery**:
The anonymous experience where visitors browse collection categories and items.
_Avoid_: Storefront

**Public Management**:
The unauthenticated management experience where anyone with the URL can create, edit, delete, upload, and change collection settings.
_Avoid_: Owner-only management, authenticated admin

**Possible Match**:
An existing collection item suggested by image-hash and metadata comparison as potentially representing the same collectible. It is advisory and never blocks creation.
_Avoid_: Confirmed duplicate, AI identification

**Migration Cutover**:
The controlled transition from the existing Vercel, Supabase, and Vercel Blob deployment to Sites, D1, and R2 after all 36 collection items and their images have been copied and verified.
_Avoid_: Immediate shutdown, destructive migration

**Source Repository**:
The GitHub repository that remains the reviewable source of truth for code and Pull Requests while Sites runs the application.
_Avoid_: Deployment platform

**Migrated Collection Data**:
The categories, 36 collection items, item images, tags, settings, and duplicate relationships copied to Sites. Historical AI recognition runs and duplicate-check activity logs are excluded.
_Avoid_: Full database clone

**Sites Preview Address**:
The Sites-provided `chatgpt.site` address used for migration verification before any custom domain is configured.
_Avoid_: Final custom domain

**Legacy Service Retirement**:
The post-verification process of exporting a complete backup and then releasing the old Supabase and Vercel resources only after separate destructive-action approval.
_Avoid_: Automatic deletion

**Batch Collection Intake**:
A password-protected workflow that turns a user-selected group of photos into separate Collection Items within one existing Collection Category.
_Avoid_: Bulk migration, automatic categorization

**Pending Details Collection Item**:
A saved Collection Item whose photo and recognized descriptive fields are available but whose owner-managed details still require review or completion.
_Avoid_: Failed import, temporary item

**Ownership Check**:
An ephemeral comparison of one newly captured photo against existing Collection Items that reports Possible Matches without saving the photo, result, or a new Collection Item.
_Avoid_: Collection intake, duplicate creation

**Duplicate Review Group**:
A new Collection Item shown beside its Possible Matches so the owner can keep both, link a duplicate holding, or remove an accidental duplicate upload.
_Avoid_: Automatic merge, confirmed duplicate
