import { supabase } from "../lib/supabase";

export async function saveRecipeHistory({
  ingredients,
  equipment,
  recipes,
}) {
  const { data, error } = await supabase
    .from("recipe_history")
    .insert({
      ingredients,
      equipment,
      recipes,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getRecipeHistory() {
  const { data, error } = await supabase
    .from("recipe_history")
    .select("id, ingredients, equipment, recipes, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;

  return data ?? [];
}
