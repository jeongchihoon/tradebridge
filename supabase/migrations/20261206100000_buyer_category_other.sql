-- Buyers can name a product type outside the listed categories ("기타" / Other), in their own words.
-- Additive only: one nullable column. Existing rows and policies are untouched (buyers' RLS already covers new columns).
alter table buyers add column if not exists preferred_category_other text check (char_length(preferred_category_other) <= 100);
