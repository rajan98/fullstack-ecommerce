-- array_to_string is only STABLE, but generated columns (products.search_vector) need IMMUTABLE.
-- It is safe for text[] because text output never depends on session settings.
CREATE OR REPLACE FUNCTION public.immutable_array_to_string(text[], text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$ SELECT pg_catalog.array_to_string($1, $2) $$;