import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  Modal,
} from "react-native";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import Markdown from "react-native-markdown-display";
import { useRouter } from "expo-router";
import Svg, { Rect, Path } from "react-native-svg";

const MunchiLogo = () => (
  <Svg width={42} height={42} viewBox="0 0 64 64">
    <Rect width="64" height="64" rx="18" fill="#B9362B" />
    <Path
      d="M14 32v-3a9 9 0 0 1 18 0v6m0-6a9 9 0 0 1 18 0v3c0 8-8 14-18 14s-18-6-18-14Z"
      fill="none"
      stroke="#FFF6E8"
      strokeWidth="6.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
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
  instructions: string[];
};

export default function RecipeScreen() {
  const router = useRouter();
  const [ingredients, setIngredients] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [showRecipe, setShowRecipe] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [isLoading, setIsLoading] = useState(false);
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
      const response = await fetch("http://127.0.0.1:8000/generate-recipe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ingredients: ingredients
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item.length > 0),
          equipment: selectedEquipment,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to generate recipe.");
      }

      setRecipe(data.recipe);
      setShowRecipe(true);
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

  if (showInstructions && recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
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
            <Text style={styles.title}>Let's Start Cooking! 🍳</Text>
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
            onPress={() => {
              console.log("FINISH BUTTON PRESSED");
              setShowInstructions(false);
              setShowRecipe(false);
              setCurrentStep(1);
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

  if (showRecipe && recipe) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
        >
          <View style={styles.topBar}>
            <View style={styles.brandRow}>
              <MunchiLogo />
              <Text style={styles.logo}>munchi</Text>
            </View>

            <Text style={styles.eyebrow}>🍃 MUNCHI AI KITCHEN</Text>
          </View>

          <View style={styles.header}>
            <Text style={styles.title}>Your Recipe is Ready!</Text>
            <Text style={styles.subtitle}>
              A little creativity, a delicious meal. Let's see what you can
              make!
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.recipeImagePlaceholder}>
              <Text style={styles.recipeImageEmoji}>🍳</Text>
            </View>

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
            style={styles.generateButton}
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
        contentContainerStyle={{ paddingBottom: 120 }}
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
          <Text style={styles.title}>Let's Cook Something!</Text>
          <Text style={styles.subtitle}>
            Tell us what you have, and we'll find something delicious for you.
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
                placeholderTextColor="#A4AA9E"
                value={ingredients}
                onChangeText={setIngredients}
                multiline
              />

              <Text style={styles.inputHint}>
                💡 Separate each ingredient with a comma.
              </Text>
            </View>

            <Pressable
              style={styles.generateButton}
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

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Pressable
                style={[
                  styles.generateButton,
                  { flex: 1, backgroundColor: "#EBE1D6" },
                ]}
                onPress={() => setCurrentStep(1)}
              >
                <Text style={[styles.generateButtonText, { color: "#292421" }]}>
                  ← Back
                </Text>
              </Pressable>

              <Pressable
                style={[styles.generateButton, { flex: 1 }]}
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
    paddingTop: 12,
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
    borderColor: "#E9EDE3",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#292421",
  },

  description: {
    fontSize: 12,
    color: "#92998E",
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
    backgroundColor: "#F6F8F2",
    borderRadius: 15,
    padding: 16,
    minHeight: 115,
    textAlignVertical: "top",
    fontSize: 14,
    color: "#292421",
    borderWidth: 1,
    borderColor: "#E8EDE2",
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
    borderColor: "#E5EBDD",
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
    color: "#E5EBDD",
  },
  generateButton: {
    backgroundColor: "#B9362B",
    borderRadius: 15,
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
  },

  footer: {
    textAlign: "center",
    color: "#82917F",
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
    borderColor: "#DCE8D6",
  },
  resultLabel: {
    color: "#71936F",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1.5,
  },
  resultTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#263B2C",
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
    color: "#526B56",
    backgroundColor: "#F3F5EC",
    padding: 9,
    borderRadius: 10,
  },
  resultDivider: {
    height: 1,
    backgroundColor: "#E9EDE3",
    marginVertical: 20,
  },
  resultHeading: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#39734D",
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
    color: "#526B56",
    fontWeight: "bold",
    paddingHorizontal: 5,
  },

  closeRecipeButton: {
    backgroundColor: "#39734D",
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
    borderBottomColor: "#E9EDE3",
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
    borderColor: "#E9EDE3",
  },

  recipePageTitle: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#263B2C",
    marginBottom: 20,
  },

  mainContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
  },

  headerBadge: {
    backgroundColor: "#E9F0E5",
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
    backgroundColor: "#E9EDE3",
    color: "#82917F",
    fontSize: 11,
    fontWeight: "bold",
    padding: 7,
    borderRadius: 20,
  },

  stepText: {
    color: "#39734D",
    fontSize: 12,
    fontWeight: "bold",
  },

  stepTextInactive: {
    color: "#A0A89D",
    fontSize: 12,
  },

  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#DCE5D7",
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
    color: "#8B9788",
    marginTop: 12,
  },

  optionIcon: {
    fontSize: 16,
  },

  checkIcon: {
    color: "#39734D",
    fontWeight: "bold",
  },

  disabledButton: {
    opacity: 0.65,
  },
  backButton: {
    alignSelf: "flex-start",
    backgroundColor: "#E8EFE3",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 10,
    marginLeft: 20,
    marginTop: 10,
  },

  backButtonText: {
    color: "#486344",
    fontSize: 14,
    fontWeight: "600",
  },

  recipeImagePlaceholder: {
    height: 190,
    backgroundColor: "#E8EFE3",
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
    backgroundColor: "#FCE9DC",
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
    borderBottomColor: "#EEF0E9",
  },
  ingredientBullet: {
    fontSize: 18,
    color: "#78936C",
    marginRight: 10,
  },
  ingredientName: {
    flex: 1,
    fontSize: 14,
    color: "#485343",
  },
  ingredientQuantity: {
    fontSize: 13,
    color: "#879080",
    fontWeight: "600",
  },
  saveButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#486344",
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
    color: "#486344",
    fontSize: 15,
    fontWeight: "bold",
  },

  backArrow: {
    width: 44,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#39734D",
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
    backgroundColor: "#E8EFE3",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  instructionNumberText: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#486344",
  },

  instructionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 23,
    color: "#4D584B",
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
});
