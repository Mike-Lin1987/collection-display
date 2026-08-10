# Use a D1-native data layer

The Sites version will replace Prisma's Postgres runtime with a typed D1-native data layer and checked SQLite migrations, while preserving the collection service contracts consumed by pages and route handlers. D1 is the Sites-owned structured store and Prisma's current adapter cannot provide the required Worker-compatible D1 access; dates, booleans, JSON, and prices therefore use explicit SQLite representations and conversion at the data-layer boundary.
