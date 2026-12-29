ALTER TABLE "products" drop column "search_vector";--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "search_vector" "tsvector" GENERATED ALWAYS AS (
        setweight(to_tsvector('simple', coalesce("products"."name", '')), 'A') ||
        setweight(to_tsvector('simple', coalesce("products"."brand", '') || ' ' || public.immutable_array_to_string("products"."tags", ' ')), 'B') ||
        setweight(jsonb_to_tsvector('simple', jsonb_path_query_array("products"."options", '$[*].values[*].value'), '["string"]'), 'B') ||
        setweight(to_tsvector('simple', case "products"."gender" when 'men' then 'men' when 'women' then 'women' when 'kids' then 'kids' when 'unisex' then 'unisex men women' else '' end), 'B') ||
        setweight(to_tsvector('simple', coalesce("products"."short_description", '') || ' ' || coalesce("products"."description", '')), 'C')) STORED;--> statement-breakpoint
-- Dropping the column dropped its index.
CREATE INDEX "products_search_idx" ON "products" USING gin ("search_vector");