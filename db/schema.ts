import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
};

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    coverImageKey: text("cover_image_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("categories_slug_unique").on(table.slug),
    index("idx_categories_sort_name").on(table.sortOrder, table.name),
  ],
);

export const items = sqliteTable(
  "items",
  {
    id: text("id").primaryKey(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    brand: text("brand"),
    series: text("series"),
    modelNo: text("model_no"),
    year: integer("year"),
    description: text("description"),
    mainImageKey: text("main_image_key"),
    imageHash: text("image_hash"),
    purchaseDate: text("purchase_date"),
    purchaseLocation: text("purchase_location"),
    price: text("price"),
    currency: text("currency").notNull().default("TWD"),
    status: text("status").notNull().default("收藏中"),
    quantity: integer("quantity").notNull().default(1),
    isDuplicate: integer("is_duplicate", { mode: "boolean" }).notNull().default(false),
    duplicateOfItemId: text("duplicate_of_item_id").references((): ReturnType<typeof text> => items.id, {
      onDelete: "set null",
    }),
    pendingDetails: integer("pending_details", { mode: "boolean" }).notNull().default(false),
    recognitionStatus: text("recognition_status").notNull().default("not_requested"),
    recognitionConfidence: real("recognition_confidence"),
    duplicateReviewStatus: text("duplicate_review_status").notNull().default("not_required"),
    intakeKey: text("intake_key"),
    searchText: text("search_text").notNull(),
    ...timestamps,
  },
  (table) => [
    index("idx_items_category_created").on(table.categoryId, table.createdAt),
    index("idx_items_name").on(table.name),
    index("idx_items_brand").on(table.brand),
    index("idx_items_series").on(table.series),
    index("idx_items_model_no").on(table.modelNo),
    index("idx_items_year").on(table.year),
    index("idx_items_status").on(table.status),
    index("idx_items_image_hash").on(table.imageHash),
    index("idx_items_pending_details").on(table.pendingDetails, table.createdAt),
    index("idx_items_duplicate_review_status").on(table.duplicateReviewStatus, table.createdAt),
    uniqueIndex("items_intake_key_unique").on(table.intakeKey),
  ],
);

export const managementLoginAttempts = sqliteTable("management_login_attempts", {
  identifier: text("identifier").primaryKey(),
  failures: integer("failures").notNull().default(0),
  windowStartedAt: integer("window_started_at").notNull(),
  blockedUntil: integer("blocked_until").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
});

export const itemImages = sqliteTable(
  "item_images",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    imageKey: text("image_key").notNull(),
    imageHash: text("image_hash"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("idx_item_images_item_sort").on(table.itemId, table.sortOrder),
    index("idx_item_images_hash").on(table.imageHash),
  ],
);

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const itemTags = sqliteTable(
  "item_tags",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.itemId, table.tagId] }),
    index("idx_item_tags_tag").on(table.tagId),
  ],
);

export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  ...timestamps,
});

export type CategoryRow = typeof categories.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
export type ItemImageRow = typeof itemImages.$inferSelect;
