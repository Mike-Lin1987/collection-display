INSERT INTO categories (
  id,
  slug,
  name,
  description,
  cover_image_key,
  sort_order,
  created_at,
  updated_at
) VALUES (
  'category-tomica',
  'tomica',
  '多美小汽車',
  'TOMICA 多美小汽車與相關模型收藏。',
  NULL,
  2,
  datetime('now'),
  datetime('now')
)
ON CONFLICT(id) DO UPDATE SET
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  sort_order = excluded.sort_order,
  updated_at = excluded.updated_at;
