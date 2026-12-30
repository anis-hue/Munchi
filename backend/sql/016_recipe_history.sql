
CREATE TABLE IF NOT EXISTS public.recipe_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.users(id),
    ingredients JSONB NOT NULL,
    equipment JSONB NOT NULL,
    recipes JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.recipe_history ENABLE ROW LEVEL SECURITY;

-- SELECT policy
DROP POLICY IF EXISTS "Students can view own recipe history"
ON public.recipe_history;

CREATE POLICY "Students can view own recipe history"
ON public.recipe_history
FOR SELECT
USING (auth.uid() = user_id);

-- INSERT policy
DROP POLICY IF EXISTS "Students can insert own recipe history"
ON public.recipe_history;

CREATE POLICY "Students can insert own recipe history"
ON public.recipe_history
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- DELETE policy
DROP POLICY IF EXISTS "Students can delete own recipe history"
ON public.recipe_history;

CREATE POLICY "Students can delete own recipe history"
ON public.recipe_history
FOR DELETE
USING (auth.uid() = user_id);
