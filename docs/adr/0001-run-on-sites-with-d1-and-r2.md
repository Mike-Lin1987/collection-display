# Run the collection museum on Sites with D1 and R2

The collection museum will move from Next.js on Vercel, Supabase Postgres, and Vercel Blob to GPT Sites with D1 for structured collection data and R2 for images. This removes the dependency on the user's limited Supabase projects and keeps the complete runtime and storage footprint on Sites, while GitHub remains the source repository and Pull Request workflow.

The migration is a verified copy rather than an in-place conversion: all 36 collection items and their images remain available on the legacy services until the Sites copy passes data and browser verification. Historical AI recognition runs and duplicate-check activity logs are intentionally excluded, and legacy resources are retired only after a complete backup and separate approval.
