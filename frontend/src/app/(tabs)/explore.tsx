import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  Modal,
} from "react-native";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { apiRequest } from "../../lib/api";
import { SafeAreaView } from "react-native-safe-area-context";
import { MunchiLogo } from "../../components/MunchiHeader";
import {
  getRecipeHistory,
  saveRecipeHistory,
} from "../../services/recipeHistoryService";

const equipmentOptions = [
  "Stove",
  "Microwave",
  "Rice Cooker",
  "Air Fryer",
  "Oven",
];

const equipmentIcons: Record<string, string> = {
  Stove: "🔥",
  Microwave: "♨️",
  "Rice Cooker": "🍚",
  "Air Fryer": "🍟",
  Oven: "🍞",
};

type Recipe = {
  recipe_name: string;
  description: string;
  cooking_time: string;
  servings: number;
  ingredients: {
    name: string;
    quantity: string;
  }[];
  missing_ingredients: {
    name: string;
    substitute: string;
    optional: boolean;
    usage_instruction?: string;
  }[];
  instructions: string[];
  adaptation_note?: string;
};

type RecipeHistory = {
  id: string;
  ingredients: string[];
  equipment: string[];
  recipes: Recipe[];
  created_at: string;
};

export default function RecipeScreen() {
  const [ingredients, setIngredients] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [showRecipe, setShowRecipe] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAdapting, setIsAdapting] = useState(false);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [validationMessage, setValidationMessage] = useState("");
  const showValidation = (message: string) => {
    setValidationMessage(message);
    setShowValidationModal(true);
  };
  const toggleEquipment = (item: string) => {
    setSelectedEquipment((current) =>
      current.includes(item)
        ? current.filter((equipment) => equipment !== item)
        : [...current, item],
    );
  };

  const [history, setHistory] = useState<RecipeHistory[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  const loadRecipeHistory = async () => {
    setIsHistoryLoading(true);

    try {
      const data = await getRecipeHistory();
      setHistory(data);
    } catch (error) {
      console.error("Failed to load recipe history:", error);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleOpenHistory = (item: RecipeHistory) => {
    setIngredients(item.ingredients.join(", "));
    setSelectedEquipment(item.equipment);
    setRecipes(item.recipes);
    setRecipe(null);
    setShowRecipe(true);
    setShowInstructions(false);
    setCurrentStep(2);
  };

  useFocusEffect(
    useCallback(() => {
      loadRecipeHistory();
    }, []),
  );

  const handleGenerateRecipe = async () => {
    if (ingredients.trim() === "") {
      showValidation("Please enter your available ingredients! 🥬");
      return;
    }

    if (selectedEquipment.length === 0) {
      showValidation("Please select at least one cooking equipment! 🍳");
      return;
    }

    setIsLoading(true);
    setShowRecipe(false);
    setRecipe(null);

    try {
      // apiRequest sends the login token, which the backend requires.
      const data = await apiRequest("/generate-recipe", {
        method: "POST",
        body: {
          ingredients: ingredients
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item.length > 0),
          equipment: selectedEquipment,
        },
      });

      if (data.error) {
        throw new Error(data.error || "Failed to generate recipe.");
      }

      if (!Array.isArray(data.recipes) || data.recipes.length === 0) {
        throw new Error("No recipes were generated. Please try again.");
      }

      setRecipes(data.recipes);
      setRecipe(null);
      setShowRecipe(true);
      setShowInstructions(false);

      // Save generated recipes to history
      try {
        await saveRecipeHistory({
          ingredients: ingredients
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item.length > 0),
          equipment: selectedEquipment,
          recipes: data.recipes,
        });

        await loadRecipeHistory();
      } catch (historyError) {
        console.error("Failed to save recipe history:", historyError);
      }
    } catch (error) {
      console.error("Recipe generation error:", error);
      showValidation(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdaptRecipe = async () => {
    if (!recipe) return;

    setIsAdapting(true);

    try {
      const availableIngredients = ingredients
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      const data = await apiRequest("/adapt-recipe", {
        method: "POST",
        body: {
          recipe: recipe,
          available_ingredients: availableIngredients,
          missing_ingredients: recipe.missing_ingredients.map(
            (item) => item.name,
          ),
          equipment: selectedEquipment,
        },
      });

      if (data.error) {
        throw new Error(data.error || "Failed to adapt recipe.");
      }

      if (!data.recipe) {
        throw new Error("No adapted recipe was returned.");
      }

      setRecipe({
        ...data.recipe,
        missing_ingredients: [],
      });
    } catch (error) {
      console.error("Recipe adaptation error:", error);
      showValidation(
        error instanceof Error
          ? error.message
          : "Something went wrong while adapting your recipe.",
      );
    } finally {
      setIsAdapting(false);
    }
  };

  if (showInstructions && recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: 120,
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
          }}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <MunchiLogo />
              <Text style={styles.logo}>munchi</Text>
            </View>
            {/* Recipe Steps */}
            <View style={styles.stepsContainer}>
              {[
                { number: 1, label: "Ingredients" },
                { number: 2, label: "Equipment" },
                { number: 3, label: "Recipe" },
              ].map((step) => (
                <View key={step.number} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepCircle,
                      currentStep >= step.number && styles.activeStepCircle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.stepNumber,
                        currentStep >= step.number && styles.activeStepNumber,
                      ]}
                    >
                      {step.number}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.stepLabel,
                      currentStep === step.number && styles.activeStepLabel,
                    ]}
                  >
                    {step.label}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.title}>Let&apos;s Start Cooking! 🍳</Text>
            <Text style={styles.subtitle}>
              Follow these simple steps to prepare your meal.
            </Text>
          </View>

          {/* Recipe Info */}
          <View style={styles.card}>
            <Text style={styles.recipeName}>{recipe.recipe_name}</Text>

            <View style={styles.recipeInfoRow}>
              <View style={styles.recipeInfoItem}>
                <Text style={styles.recipeInfoIcon}>⏱️</Text>
                <Text style={styles.recipeInfoValue}>
                  {recipe.cooking_time}
                </Text>
                <Text style={styles.recipeInfoLabel}>Cooking Time</Text>
              </View>

              <View style={styles.recipeInfoDivider} />

              <View style={styles.recipeInfoItem}>
                <Text style={styles.recipeInfoIcon}>🍽️</Text>
                <Text style={styles.recipeInfoValue}>{recipe.servings}</Text>
                <Text style={styles.recipeInfoLabel}>Servings</Text>
              </View>
            </View>
          </View>

          {/* Cooking Steps */}
          <View style={styles.card}>
            <Text style={styles.ingredientsTitle}>👩‍🍳 Cooking Steps</Text>

            {recipe.instructions.map((step, index) => (
              <View key={index} style={styles.instructionRow}>
                <View style={styles.instructionNumber}>
                  <Text style={styles.instructionNumberText}>{index + 1}</Text>
                </View>

                <Text style={styles.instructionText}>{step}</Text>
              </View>
            ))}
          </View>

          {/* Finish Button */}
          <Pressable
            style={{
              backgroundColor: "#D92727",
              paddingHorizontal: 22,
              paddingVertical: 12,
              borderRadius: 2,
              alignSelf: "flex-start",
              width: 180,
              marginTop: 10,
              marginBottom: 10,
            }}
            onPress={() => {
              console.log("FINISH BUTTON PRESSED");
              setShowInstructions(false);
              setShowRecipe(false);
              setCurrentStep(1);
            }}
          >
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 15,
                fontWeight: "800",
                letterSpacing: 0.5,
              }}
            >
              FINISH COOKING →
            </Text>
          </Pressable>

          <Text style={styles.footer}>
            Made with love, one ingredient at a time. 💚
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (showRecipe && !recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: 120,
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
          }}
        >
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <MunchiLogo />
              <Text style={styles.logo}>munchi</Text>
            </View>
            <Text style={styles.eyebrow}>MUNCHI AI KITCHEN</Text>
          </View>

          <View style={{ paddingHorizontal: 24, marginBottom: 24 }}>
            <Pressable
              onPress={() => {
                setShowRecipe(false);
                setRecipe(null);
              }}
              style={{
                backgroundColor: "transparent",
                paddingVertical: 8,
                paddingHorizontal: 0,
                borderRadius: 0,
                alignSelf: "flex-start",
                marginBottom: 10,
              }}
            >
              <Text
                style={{ color: "#252525", fontWeight: "700", fontSize: 14 }}
              >
                ← Back
              </Text>
            </Pressable>

            <Text
              style={{
                fontSize: 30,
                fontWeight: "800",
                color: "#302820",
              }}
            >
              What&apos;s Cooking Today?
            </Text>

            <Text
              style={{
                fontSize: 14,
                color: "#766D62",
                lineHeight: 21,
                marginTop: 8,
              }}
            >
              We&apos;ve prepared 3 recipe ideas using your ingredients. Pick
              your favourite!
            </Text>

            <View
              style={{
                backgroundColor: "#252525",
                padding: 20,
                borderRadius: 0,
                marginTop: 20,
                borderLeftWidth: 5,
                borderLeftColor: "#D92727",
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontWeight: "800",
                  fontSize: 15,
                  letterSpacing: 0.8,
                }}
              >
                YOUR INGREDIENTS, THREE IDEAS
              </Text>

              <Text
                style={{
                  color: "#D6D0C8",
                  fontSize: 13,
                  marginTop: 7,
                  lineHeight: 20,
                }}
              >
                Three AI-generated recipes are ready. Find your next favourite.
              </Text>
            </View>
          </View>

          {recipes.map((item, index) => (
            <Pressable
              key={`${item.recipe_name}-${index}`}
              onPress={() => setRecipe(item)}
              style={{
                backgroundColor: "#FFFFFF",
                marginHorizontal: 20,
                marginBottom: 18,
                padding: 20,
                borderRadius: 0,
                borderWidth: 1,
                borderColor: "#E5E5E5",
                elevation: 3,
                shadowColor: "#000000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.12,
                shadowRadius: 4,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <Text
                  style={{
                    color: "#B9362B",
                    fontWeight: "800",
                    fontSize: 12,
                    letterSpacing: 1,
                  }}
                >
                  RECIPE 0{index + 1}
                </Text>

                <Text
                  style={{
                    color: "#6eb548",
                    fontSize: 12,
                    fontWeight: "800",
                    letterSpacing: 0.5,
                  }}
                >
                  ✨ AI PICK
                </Text>
              </View>

              <Text
                style={{
                  color: "#252525",
                  fontSize: 23,
                  fontWeight: "800",
                  marginBottom: 10,
                }}
              >
                {item.recipe_name}
              </Text>

              <Text
                style={{
                  color: "#655D55",
                  fontSize: 14,
                  lineHeight: 21,
                  marginBottom: 18,
                }}
              >
                {item.description}
              </Text>

              <View style={{ flexDirection: "row", gap: 10 }}>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: "#c9b2ae",
                    padding: 13,
                    borderRadius: 14,
                  }}
                >
                  <Text style={{ fontSize: 18 }}>⏱</Text>
                  <Text
                    style={{
                      color: "#0e0801",
                      fontSize: 17,
                      fontWeight: "700",
                      marginTop: 5,
                    }}
                  >
                    {item.cooking_time}
                  </Text>
                  <Text style={{ color: "#514a42", fontSize: 13 }}>
                    Cooking time
                  </Text>
                </View>

                <View
                  style={{
                    flex: 1,
                    backgroundColor: "#FFF0B8",
                    padding: 13,
                    borderRadius: 14,
                  }}
                >
                  <Text style={{ fontSize: 18 }}>🍽️</Text>
                  <Text
                    style={{
                      color: "#000000",
                      fontSize: 17,
                      fontWeight: "700",
                      marginTop: 5,
                    }}
                  >
                    {item.servings}
                  </Text>
                  <Text style={{ color: "#766D62", fontSize: 13 }}>
                    Serving(s)
                  </Text>
                </View>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 18,
                  paddingTop: 14,
                  borderTopWidth: 1,
                  borderTopColor: "#F1DFD2",
                }}
              >
                <Text
                  style={{
                    color:
                      item.missing_ingredients?.length > 0
                        ? "#D97706"
                        : "#5F8F46",
                    fontSize: 13,
                    fontWeight: "800",
                  }}
                >
                  {item.missing_ingredients?.length > 0
                    ? `🛒 ${item.missing_ingredients.length} optional extras`
                    : "✓ All ingredients available"}
                </Text>

                <Text
                  style={{ color: "#B9362B", fontWeight: "800", fontSize: 13 }}
                >
                  View Recipe →
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (showRecipe && recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: 120,
            width: "100%",
            maxWidth: 1100,
            alignSelf: "center",
          }}
        >
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <MunchiLogo />
              <Text style={styles.logo}>munchi</Text>
            </View>

            <Text style={styles.eyebrow}>🍃 MUNCHI AI KITCHEN</Text>
          </View>

          <Pressable
            onPress={() => setRecipe(null)}
            style={{
              backgroundColor: "transparent",
              paddingVertical: 8,
              paddingHorizontal: 0,
              borderRadius: 0,
              alignSelf: "flex-start",
              marginLeft: 15,
            }}
          >
            <Text style={{ color: "#252525", fontWeight: "700", fontSize: 14 }}>
              ← Back
            </Text>
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.title}>Your Recipe is Ready!</Text>
            <Text style={styles.subtitle}>
              A little creativity, a delicious meal. Let&apos;s see what you can
              make!
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.recipeName}>{recipe.recipe_name}</Text>

            <Text style={styles.recipeDescription}>{recipe.description}</Text>

            <View style={styles.recipeInfoRow}>
              <View style={styles.recipeInfoItem}>
                <Text style={styles.recipeInfoIcon}>⏱️</Text>
                <Text style={styles.recipeInfoValue}>
                  {recipe.cooking_time}
                </Text>
                <Text style={styles.recipeInfoLabel}>Cooking Time</Text>
              </View>

              <View style={styles.recipeInfoDivider} />

              <View style={styles.recipeInfoItem}>
                <Text style={styles.recipeInfoIcon}>🍽️</Text>
                <Text style={styles.recipeInfoValue}>{recipe.servings}</Text>
                <Text style={styles.recipeInfoLabel}>Servings</Text>
              </View>
            </View>

            <View style={styles.ingredientsSection}>
              <Text style={styles.ingredientsTitle}>🥬 Ingredients Used</Text>

              {recipe.ingredients.map((item, index) => (
                <View key={index} style={styles.ingredientRow}>
                  <Text style={styles.ingredientBullet}>•</Text>
                  <Text style={styles.ingredientName}>{item.name}</Text>
                  <Text style={styles.ingredientQuantity}>{item.quantity}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Ingredient Detective */}
          <View style={styles.card}>
            <Text style={styles.ingredientsTitle}>Ingredient Detective</Text>

            {recipe.missing_ingredients?.length > 0 ? (
              <>
                <Text
                  style={{
                    color: "#151414",
                    fontSize: 15,
                    lineHeight: 22,
                  }}
                >
                  These ingredients are missing from your kitchen:
                </Text>

                {recipe.missing_ingredients.map((item, index) => (
                  <View key={index} style={{ marginBottom: 14 }}>
                    <Text
                      style={{
                        color: "#D92727",
                        fontSize: 15,
                        fontWeight: "800",
                        marginBottom: 5,
                      }}
                    >
                      {item.name}
                    </Text>

                    {item.substitute && item.substitute !== "None" && (
                      <View>
                        <Text
                          style={{
                            color: "#A45B18",
                            fontSize: 15,
                            fontWeight: "700",
                            lineHeight: 22,
                          }}
                        >
                          Suggested substitute: {item.substitute}
                        </Text>

                        {item.usage_instruction && (
                          <Text
                            style={{
                              color: "#000000",
                              fontSize: 14,
                              lineHeight: 21,
                              marginTop: 5,
                            }}
                          >
                            When to use: {item.usage_instruction}
                          </Text>
                        )}
                      </View>
                    )}

                    <Text
                      style={{
                        color: item.optional ? "#287A4B" : "#D92727",
                        fontSize: 14,
                        fontWeight: "800",
                        marginTop: 4,
                      }}
                    >
                      {item.optional
                        ? "● Optional ingredient"
                        : "● Required ingredient"}
                    </Text>
                  </View>
                ))}

                <Pressable
                  style={{
                    backgroundColor: "#D92727",
                    paddingHorizontal: 22,
                    paddingVertical: 12,
                    borderRadius: 8,
                    alignSelf: "center",
                    width: 180,
                    marginTop: 10,
                    marginBottom: 10,
                  }}
                  onPress={handleAdaptRecipe}
                  disabled={isAdapting}
                >
                  <Text style={styles.generateButtonText}>
                    {isAdapting ? "Adapting Recipe..." : "Adapt My Recipe"}
                  </Text>
                </Pressable>
              </>
            ) : (
              <Text style={{ color: "#3d8715" }}>
                You have everything needed for this recipe!
              </Text>
            )}

            {recipe.adaptation_note && (
              <Text style={[styles.description, { marginTop: 12 }]}>
                AI Adaptation: {recipe.adaptation_note}
              </Text>
            )}
          </View>

          {/* Cooking Steps */}
          <View style={styles.card}>
            <Text style={styles.ingredientsTitle}>👩‍🍳 Cooking Instructions</Text>

            {recipe.instructions.map((step, index) => (
              <View key={index} style={styles.instructionRow}>
                <View style={styles.instructionNumber}>
                  <Text style={styles.instructionNumberText}>{index + 1}</Text>
                </View>

                <Text style={styles.instructionText}>{step}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={{
              backgroundColor: "#D92727",
              paddingHorizontal: 22,
              paddingVertical: 12,
              borderRadius: 8,
              alignSelf: "center",
              width: 180,
              marginTop: 10,
              marginBottom: 10,
            }}
            onPress={() => {
              setShowInstructions(false);
              setShowRecipe(false);
              setCurrentStep(1);
              setIngredients("");
              setSelectedEquipment([]);
              setRecipe(null);
            }}
          >
            <Text style={styles.generateButtonText}>Finish Cooking ✓</Text>
          </Pressable>

          <Text style={styles.footer}>
            Made with love, one ingredient at a time. 💚
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 120,
          width: "100%",
          maxWidth: 1100,
          alignSelf: "center",
        }}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <MunchiLogo />
            <Text style={styles.logo}>munchi</Text>
          </View>

          <Text style={styles.eyebrow}>🍃 MUNCHI AI KITCHEN</Text>
        </View>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Let&apos;s Cook Something!</Text>
          <Text style={styles.subtitle}>
            Tell us what you have, and we&apos;ll find something delicious for
            you.
          </Text>

          {/* Recipe Steps */}
          <View style={styles.stepsContainer}>
            {[
              { number: 1, label: "Ingredients" },
              { number: 2, label: "Equipment" },
              { number: 3, label: "Recipe" },
            ].map((step) => (
              <View key={step.number} style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    currentStep >= step.number && styles.activeStepCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.stepNumber,
                      currentStep >= step.number && styles.activeStepNumber,
                    ]}
                  >
                    {step.number}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.stepLabel,
                    currentStep === step.number && styles.activeStepLabel,
                  ]}
                >
                  {step.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {currentStep === 1 && (
          <>
            {/* Ingredients */}
            <View style={styles.card}>
              <View style={styles.cardHeading}>
                <Text style={styles.sectionIcon}>🥬</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Your Ingredients</Text>
                  <Text style={styles.description}>
                    What do you have in your kitchen?
                  </Text>
                </View>
              </View>

              <TextInput
                style={styles.input}
                placeholder="e.g. Eggs, rice, onion, chicken..."
                placeholderTextColor="#A49A91"
                value={ingredients}
                onChangeText={setIngredients}
                multiline
              />

              <Text style={styles.inputHint}>
                💡 Separate each ingredient with a comma.
              </Text>
            </View>

            <Pressable
              style={{
                ...styles.generateButton,
                width: "auto",
                alignSelf: "flex-end",
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderRadius: 8,
                marginTop: 8,
                marginRight: 16,
              }}
              onPress={() => {
                if (ingredients.trim() === "") {
                  showValidation("Please enter your ingredients first! 🥬");
                  return;
                }

                setCurrentStep(2);
              }}
            >
              <Text style={styles.generateButtonText}>Next →</Text>
            </Pressable>

            {/* Recipe History */}
            <View style={styles.historySection}>
              <Text style={styles.historyTitle}>Recipe History</Text>
              <Text style={styles.historyDescription}>
                Revisit your previously generated recipes.
              </Text>

              {isHistoryLoading ? (
                <Text style={styles.historyEmpty}>Loading history...</Text>
              ) : history.length === 0 ? (
                <Text style={styles.historyEmpty}>
                  No recipe history yet. Generate your first recipe!
                </Text>
              ) : (
                history.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.historyCard}
                    onPress={() => handleOpenHistory(item)}
                  >
                    <Text style={styles.historyCardTitle}>
                      {item.recipes[0]?.recipe_name || "Saved Recipes"}
                    </Text>

                    <Text style={styles.historyCardIngredients}>
                      Ingredients: {item.ingredients.join(", ")}
                    </Text>

                    <Text style={styles.historyCardDate}>
                      {new Date(item.created_at).toLocaleDateString()}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}

        {currentStep === 2 && (
          <>
            {/* Equipment */}
            <View style={styles.card}>
              <View style={styles.cardHeading}>
                <Text style={styles.sectionIcon}>🍳</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Cooking Equipment</Text>
                  <Text style={styles.description}>
                    Select what you can use to cook.
                  </Text>
                </View>
              </View>

              <View style={styles.optionsContainer}>
                {equipmentOptions.map((item) => {
                  const selected = selectedEquipment.includes(item);

                  return (
                    <Pressable
                      key={item}
                      onPress={() => toggleEquipment(item)}
                      style={[styles.option, selected && styles.selectedOption]}
                    >
                      <Text style={styles.optionIcon}>
                        {equipmentIcons[item]}
                      </Text>

                      <Text
                        style={[
                          styles.optionText,
                          selected && styles.selectedOptionText,
                        ]}
                      >
                        {item}
                      </Text>

                      {selected && <Text style={styles.checkIcon}>✓</Text>}
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.inputHint}>
                Selected: {selectedEquipment.length} equipment
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                gap: 12,
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 16,
              }}
            >
              <Pressable
                style={{
                  ...styles.generateButton,
                  width: "auto",
                  alignSelf: "auto",
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  borderRadius: 8,
                  marginTop: 8,
                  backgroundColor: "#EBE1D6",
                }}
                onPress={() => setCurrentStep(1)}
              >
                <Text style={[styles.generateButtonText, { color: "#292421" }]}>
                  ← Back
                </Text>
              </Pressable>

              <Pressable
                style={{
                  ...styles.generateButton,
                  width: "auto",
                  alignSelf: "auto",
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  borderRadius: 8,
                  marginTop: 8,
                }}
                onPress={() => {
                  if (selectedEquipment.length === 0) {
                    showValidation(
                      "Please select at least one cooking equipment! 🍳",
                    );
                    return;
                  }

                  handleGenerateRecipe();
                }}
                disabled={isLoading}
              >
                <Text style={styles.generateButtonText}>
                  {isLoading ? "Creating..." : "Generate Recipe ✨"}
                </Text>
              </Pressable>
            </View>
          </>
        )}

        <Text style={styles.footer}>
          Made with love, one ingredient at a time. 💚
        </Text>
      </ScrollView>
      <Modal
        visible={showValidationModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowValidationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalIcon}>🍽️</Text>

            <Text style={styles.modalTitle}>Oops!</Text>

            <Text style={styles.modalMessage}>{validationMessage}</Text>

            <Pressable
              style={styles.modalButton}
              onPress={() => setShowValidationModal(false)}
            >
              <Text style={styles.modalButtonText}>Got it!</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FCE9DC",
  },
  header: {
    paddingHorizontal: 24,
    marginBottom: 18,
  },
  topBar: {
    paddingHorizontal: 24,
    paddingTop: 32,
    marginBottom: 20,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },

  eyebrow: {
    color: "#B9362B",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1.5,
  },
  logo: {
    fontSize: 28,
    fontFamily: "Outfit_700Bold",
    color: "#292421",
  },
  title: {
    fontSize: 29,
    fontWeight: "bold",
    color: "#292421",
    marginTop: 5,
  },

  subtitle: {
    fontSize: 14,
    color: "#292421",
    marginTop: 9,
    lineHeight: 22,
  },
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    marginBottom: 18,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#292421",
  },

  description: {
    fontSize: 15,
    color: "#2f302f",
    marginTop: 5,
  },
  stepsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginBottom: 12,
  },

  stepItem: {
    alignItems: "center",
    flex: 1,
  },

  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#EBE1D6",
    alignItems: "center",
    justifyContent: "center",
  },

  activeStepCircle: {
    backgroundColor: "#B9362B",
  },

  stepNumber: {
    color: "#655850",
    fontWeight: "bold",
  },

  activeStepNumber: {
    color: "#FFFFFF",
  },

  stepLabel: {
    fontSize: 11,
    color: "#655850",
    marginTop: 6,
  },

  activeStepLabel: {
    color: "#B9362B",
    fontWeight: "bold",
  },

  input: {
    backgroundColor: "#FCFAF6",
    borderRadius: 15,
    padding: 16,
    minHeight: 115,
    textAlignVertical: "top",
    fontSize: 14,
    color: "#292421",
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },
  optionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#FCFAF6",
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },

  selectedOption: {
    backgroundColor: "#B9362B",
    borderColor: "#B9362B",
  },
  optionText: {
    fontSize: 12,
    color: "#292421",
    fontWeight: "600",
  },

  selectedOptionText: {
    color: "#EBE1D6",
  },

  generateButton: {
    backgroundColor: "#D92727",
    borderRadius: 0,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    width: "90%",
    alignSelf: "center",
  },

  generateButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
    letterSpacing: 0.3,
  },

  footer: {
    textAlign: "center",
    color: "#655850",
    fontSize: 12,
    marginTop: 25,
  },

  resultCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },
  resultLabel: {
    color: "#A32E24",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1.5,
  },
  resultTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#292421",
    marginTop: 12,
  },
  resultDescription: {
    fontSize: 13,
    color: "#777",
    marginTop: 8,
    lineHeight: 20,
  },
  resultInfo: {
    flexDirection: "row",
    gap: 15,
    marginTop: 16,
  },
  resultInfoText: {
    fontSize: 12,
    color: "#655850",
    backgroundColor: "#F3EEE7",
    padding: 9,
    borderRadius: 10,
  },
  resultDivider: {
    height: 1,
    backgroundColor: "#EBE1D6",
    marginVertical: 20,
  },
  resultHeading: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#B9362B",
    marginTop: 12,
    marginBottom: 10,
  },
  resultBody: {
    fontSize: 14,
    color: "#555",
    lineHeight: 23,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },

  closeButton: {
    fontSize: 22,
    color: "#655850",
    fontWeight: "bold",
    paddingHorizontal: 5,
  },

  closeRecipeButton: {
    backgroundColor: "#B9362B",
    padding: 15,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 15,
  },
  recipePageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 18,
    backgroundColor: "#FFFDF5",
    borderBottomWidth: 1,
    borderBottomColor: "#EBE1D6",
  },

  recipePageContent: {
    padding: 20,
    paddingBottom: 35,
  },

  recipePageCard: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },

  recipePageTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#292421",
    marginBottom: 20,
  },

  mainContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },

  headerBadge: {
    backgroundColor: "#FCE9DC",
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },

  stepContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 25,
  },

  stepActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  stepInactive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  stepNumberInactive: {
    backgroundColor: "#EBE1D6",
    color: "#655850",
    fontSize: 11,
    fontWeight: "bold",
    padding: 7,
    borderRadius: 20,
  },

  stepText: {
    color: "#B9362B",
    fontSize: 12,
    fontWeight: "bold",
  },

  stepTextInactive: {
    color: "#8A7B70",
    fontSize: 12,
  },

  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#EBE1D6",
    marginHorizontal: 12,
  },

  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 12,
  },

  sectionIcon: {
    fontSize: 27,
  },

  inputHint: {
    fontSize: 11,
    color: "#655850",
    marginTop: 12,
  },

  optionIcon: {
    fontSize: 16,
  },

  checkIcon: {
    color: "#B9362B",
    fontWeight: "bold",
  },

  disabledButton: {
    opacity: 0.65,
  },
  backButton: {
    alignSelf: "flex-start",
    backgroundColor: "#FCE9DC",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 10,
    marginLeft: 20,
    marginTop: 10,
  },

  backButtonText: {
    color: "#8D2A21",
    fontSize: 14,
    fontWeight: "600",
  },

  recipeImagePlaceholder: {
    height: 190,
    backgroundColor: "#FCE9DC",
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  recipeImageEmoji: {
    fontSize: 75,
  },
  recipeName: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#292421",
    marginBottom: 8,
  },

  recipeDescription: {
    fontSize: 14,
    lineHeight: 22,
    color: "#655850",
    marginBottom: 22,
  },

  recipeInfoRow: {
    flexDirection: "row",
    backgroundColor: "#65ee8c",
    borderRadius: 15,
    paddingVertical: 16,
    marginBottom: 25,
  },

  recipeInfoItem: {
    flex: 1,
    alignItems: "center",
    gap: 5,
  },

  recipeInfoIcon: {
    fontSize: 21,
  },

  recipeInfoValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#B9362B",
  },

  recipeInfoLabel: {
    fontSize: 12,
    color: "#655850",
  },

  recipeInfoDivider: {
    width: 1,
    backgroundColor: "#E8CFC1",
  },
  ingredientsSection: {
    marginTop: 5,
  },
  ingredientsTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#292421",
    marginBottom: 15,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#EBE1D6",
  },
  ingredientBullet: {
    fontSize: 18,
    color: "#A32E24",
    marginRight: 10,
  },
  ingredientName: {
    flex: 1,
    fontSize: 14,
    color: "#292421",
  },
  ingredientQuantity: {
    fontSize: 13,
    color: "#655850",
    fontWeight: "600",
  },
  saveButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#8D2A21",
    borderRadius: 15,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    width: "90%",
    alignSelf: "center",
  },
  saveButtonText: {
    color: "#8D2A21",
    fontSize: 15,
    fontWeight: "bold",
  },

  backArrow: {
    width: 44,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#B9362B",
    justifyContent: "center",
    alignItems: "center",
  },

  backArrowText: {
    fontSize: 22,
    color: "#FFFFFF",
    fontWeight: "600",
  },

  instructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginTop: 20,
  },

  instructionNumber: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#FCE9DC",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  instructionNumberText: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#8D2A21",
  },

  instructionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 23,
    color: "#292421",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  modalContent: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#FCFAF6",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
  },

  modalIcon: {
    fontSize: 40,
    marginBottom: 12,
  },

  modalTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#292421",
    marginBottom: 10,
  },

  modalMessage: {
    fontSize: 14,
    color: "#655850",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 22,
  },

  modalButton: {
    backgroundColor: "#B9362B",
    paddingVertical: 13,
    paddingHorizontal: 40,
    borderRadius: 14,
  },

  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  historySection: {
    marginTop: 28,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#292421",
    marginBottom: 6,
  },
  historyDescription: {
    fontSize: 13,
    color: "#655850",
    marginBottom: 15,
  },
  historyEmpty: {
    fontSize: 13,
    color: "#879080",
    textAlign: "center",
    paddingVertical: 20,
  },
  historyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E8CFC1",
  },
  historyCardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#B9362B",
    marginBottom: 6,
  },
  historyCardIngredients: {
    fontSize: 13,
    color: "#655850",
    marginBottom: 6,
  },
  historyCardDate: {
    fontSize: 11,
    color: "#879080",
  },
});
