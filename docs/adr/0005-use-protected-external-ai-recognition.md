# Use protected external AI recognition for collection intake

The collection museum will reintroduce external AI only for password-protected Batch Collection Intake and Ownership Check workflows, using OpenAI Responses image analysis with a server-held API key. This accepts per-image cost and transmission of resized photos to OpenAI in exchange for useful recognition, while keeping public browsing unchanged, preventing anonymous AI spending, saving only Batch Collection Intake photos, and keeping Ownership Check photos and results ephemeral.

## Consequences

- GPT Sites must provide the OpenAI API key and management-authentication secrets at runtime; none may be exposed to the browser or repository.
- Mobile photos are normalized to a maximum 2048-pixel edge before upload or recognition, so the original phone image is not retained by the application.
- AI failure must not lose an accepted Batch Collection Intake photo, and no AI result may automatically merge, link, or delete Collection Items.
