# Use ChatGPT identity for owner authorization

The public gallery remains anonymously readable, while every management page and write operation requires ChatGPT sign-in plus a server-side match against one stable ChatGPT user ID stored in private Sites configuration. This replaces the shared admin password without introducing a separate authentication provider, and prevents client-side UI state, email addresses, or public source code from granting management access.
