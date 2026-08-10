# Collection Museum

A personal collection catalog that publishes a browsable gallery while reserving management actions for its owner.

## Language

**Collection Item**:
A single recorded collectible, including its descriptive metadata, images, tags, and duplicate relationship.
_Avoid_: Product, asset

**Collection Category**:
A named grouping used to organize collection items for public browsing and management.
_Avoid_: Folder

**Public Gallery**:
The anonymous, read-only experience where visitors browse collection categories and items.
_Avoid_: Storefront

**Collection Owner**:
The single ChatGPT-authenticated person authorized to create, edit, delete, upload, and change collection settings.
_Avoid_: Admin user, operator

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

**Owner Allowlist**:
The private Sites configuration containing the one stable ChatGPT user ID authorized to access management pages and perform write operations.
_Avoid_: Password, email allowlist, client-side role check
