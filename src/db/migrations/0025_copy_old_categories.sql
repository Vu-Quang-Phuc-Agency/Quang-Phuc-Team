-- Old fixed categories become admin-managed categories with the same names (docs/01-scope.md §12.1).
INSERT INTO "content_categories" ("scope", "name", "sort_order") VALUES
  ('material', 'Ảnh người', 0),
  ('material', 'Ảnh cảnh', 1),
  ('article', 'Kiến thức', 0),
  ('article', 'Chính sách', 1),
  ('article', 'Hỏi đáp', 2),
  ('article', 'Khác', 3);
--> statement-breakpoint
UPDATE "materials" m SET "category_id" = c."id"
FROM "content_categories" c
WHERE c."scope" = 'material'
  AND c."name" = CASE m."category" WHEN 'person' THEN 'Ảnh người' ELSE 'Ảnh cảnh' END;
--> statement-breakpoint
UPDATE "articles" a SET "category_id" = c."id"
FROM "content_categories" c
WHERE c."scope" = 'article'
  AND c."name" = CASE a."category"
    WHEN 'knowledge' THEN 'Kiến thức'
    WHEN 'policy' THEN 'Chính sách'
    WHEN 'faq' THEN 'Hỏi đáp'
    ELSE 'Khác'
  END;
