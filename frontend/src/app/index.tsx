import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
} from "react-native";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Svg, { Rect, Path } from "react-native-svg";
import {
  useFonts as useOutfitFonts,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from "@expo-google-fonts/outfit";

import {
  useFonts as useDMSansFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";

export default function HomeScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const categories = ["All", "Meals", "Snacks", "Drinks", "Groceries"];
  const foodDeals = [
    {
      id: "1",
      name: "Harvest Grain Bowl",
      category: "Meals",
      price: "RM4.50",
      originalPrice: "RM9.00",
      stock: 3,
      emoji: "🥗",
    },
    {
      id: "2",
      name: "Caprese Croissant",
      category: "Snacks",
      price: "RM3.25",
      originalPrice: "RM6.50",
      stock: 2,
      emoji: "🥐",
    },
    {
      id: "3",
      name: "Iced Matcha Latte",
      category: "Drinks",
      price: "RM2.75",
      originalPrice: "RM5.50",
      stock: 5,
      emoji: "🍵",
    },
    {
      id: "4",
      name: "Mixed Produce Bag",
      category: "Groceries",
      price: "RM3.50",
      originalPrice: "RM7.00",
      stock: 4,
      emoji: "🥑",
    },
  ];
  const filteredDeals = foodDeals.filter((deal) => {
    const matchesCategory =
      selectedCategory === "All" || deal.category === selectedCategory;

    const matchesSearch = deal.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });
  const nearbyStores = [
    {
      id: "1",
      name: "The Green Bean Café",
      distance: "0.3 km",
      available: 3,
      emoji: "☕",
    },
    {
      id: "2",
      name: "Campus Corner",
      distance: "0.5 km",
      available: 5,
      emoji: "🏪",
    },
    {
      id: "3",
      name: "Crumb & Co.",
      distance: "0.7 km",
      available: 2,
      emoji: "🥐",
    },
  ];
  const [outfitLoaded] = useOutfitFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  const [dmSansLoaded] = useDMSansFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  if (!outfitLoaded || !dmSansLoaded) {
    return null;
  }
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
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <MunchiLogo />
            <Text style={styles.logo}>munchi</Text>
          </View>
          <View style={styles.welcomeBanner}>
            <View style={styles.welcomeText}>
              <Text style={styles.greeting}>Hello, Foodie! 👋</Text>
              <Text style={styles.subtitle}>
                Good food, great deals, less waste.
              </Text>
            </View>
            <Text style={styles.welcomeEmoji}>🥗</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search food, meals, snacks..."
            placeholderTextColor="#A49A91"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryContainer}
        >
          {categories.map((category) => (
            <Pressable
              key={category}
              style={[
                styles.categoryChip,
                selectedCategory === category && styles.activeCategoryChip,
              ]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text
                style={[
                  styles.categoryText,
                  selectedCategory === category && styles.activeCategoryText,
                ]}
              >
                {category}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Fresh Deals Near You</Text>

                <Pressable onPress={() => {}}>
                  <Text style={styles.viewAll}>View all →</Text>
                </Pressable>
              </View>

              <Text style={styles.description}>
                Great food at better prices. Save more, waste less.
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={true}
            persistentScrollbar={true}
            contentContainerStyle={styles.dealsGrid}
          >
            {filteredDeals.map((deal) => (
              <Pressable key={deal.id} style={styles.dealCard}>
                <View style={styles.dealImage}>
                  <Text style={styles.dealEmoji}>{deal.emoji}</Text>

                  <View style={styles.stockBadge}>
                    <Text style={styles.stockText}>{deal.stock} left</Text>
                  </View>
                </View>

                <View style={styles.dealInfo}>
                  <Text style={styles.dealName}>{deal.name}</Text>

                  <View style={styles.priceRow}>
                    <Text style={styles.dealPrice}>{deal.price}</Text>
                    <Text style={styles.originalPrice}>
                      {deal.originalPrice}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>

          {filteredDeals.length === 0 && (
            <Text style={styles.noDealsText}>No food deals found.</Text>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Stores Near You</Text>

            <Pressable onPress={() => {}}>
              <Text style={styles.viewAll}>View all →</Text>
            </Pressable>
          </View>

          <Text style={styles.description}>
            Discover vendors around USM campus.
          </Text>

          <View style={styles.storeList}>
            {nearbyStores.map((store) => (
              <Pressable key={store.id} style={styles.storeCard}>
                <View style={styles.storeIcon}>
                  <Text style={styles.storeEmoji}>{store.emoji}</Text>
                </View>

                <View style={styles.storeInfo}>
                  <Text style={styles.storeName}>{store.name}</Text>
                  <Text style={styles.storeDistance}>📍 {store.distance}</Text>
                </View>

                <View style={styles.storeAvailability}>
                  <Text style={styles.storeCount}>{store.available}</Text>
                  <Text style={styles.storeAvailableLabel}>deals</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          style={styles.aiBanner}
          onPress={() => router.push("/explore")}
        >
          <View style={styles.aiBannerContent}>
            <Text style={styles.aiBadge}>✦ AI POWERED</Text>

            <Text style={styles.aiBannerTitle}>Not Sure What to Cook?</Text>

            <Text style={styles.aiBannerDescription}>
              Turn your ingredients into delicious recipes with Munchi AI.
            </Text>

            <View style={styles.aiButton}>
              <Text style={styles.aiButtonText}>Try AI Kitchen →</Text>
            </View>
          </View>

          <Text style={styles.aiBannerEmoji}>👩‍🍳</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFDF5",
  },
  header: {
    padding: 24,
    paddingTop: 32,
  },
  logo: {
    fontSize: 28,
    fontFamily: "Outfit_700Bold",
    color: "#292421",
  },
  greeting: {
    fontSize: 30,
    fontFamily: "Outfit_700Bold",
    color: "#292421",
  },

  subtitle: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: "#655850",
    marginTop: 8,
    lineHeight: 20,
  },
  searchBox: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 24,
    paddingHorizontal: 16,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EBE1D6",
    flexDirection: "row",
    alignItems: "center",
  },
  searchIcon: {
    fontSize: 25,
    color: "#655850",
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: "#292421",
  },
  categoryContainer: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 8,
    gap: 10,
  },

  categoryChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#F3EEE7",
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },

  activeCategoryChip: {
    backgroundColor: "#B9362B",
    borderColor: "#B9362B",
  },

  categoryText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: "#655850",
  },

  activeCategoryText: {
    color: "#FFFFFF",
    fontFamily: "DMSans_700Bold",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },

  viewAll: {
    fontFamily: "DMSans_700Bold",
    fontSize: 13,
    color: "#B9362B",
    flexShrink: 0,
  },

  dealsGrid: {
    flexDirection: "row",
    gap: 14,
    paddingRight: 24,
    marginTop: 18,
  },

  dealCard: {
    width: 190,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#EBE1D6",
  },

  dealImage: {
    height: 125,
    backgroundColor: "#F3EEE7",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },

  dealEmoji: {
    fontSize: 48,
  },

  stockBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "#4D6242",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },

  stockText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 10,
    color: "#FFFFFF",
  },

  dealInfo: {
    padding: 12,
  },

  dealName: {
    fontFamily: "Outfit_600SemiBold",
    fontSize: 15,
    color: "#292421",
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 8,
  },

  dealPrice: {
    fontFamily: "DMSans_700Bold",
    fontSize: 15,
    color: "#B9362B",
  },

  originalPrice: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: "#A49A91",
    textDecorationLine: "line-through",
  },

  noDealsText: {
    textAlign: "center",
    color: "#655850",
    fontFamily: "DMSans_400Regular",
    marginTop: 24,
  },
  storeList: {
    gap: 12,
    marginTop: 18,
  },

  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EBE1D6",
    gap: 12,
  },

  storeIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#F3EEE7",
    justifyContent: "center",
    alignItems: "center",
  },

  storeEmoji: {
    fontSize: 27,
  },

  storeInfo: {
    flex: 1,
  },

  storeName: {
    fontFamily: "Outfit_600SemiBold",
    fontSize: 15,
    color: "#292421",
  },

  storeDistance: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: "#655850",
    marginTop: 5,
  },

  storeAvailability: {
    alignItems: "center",
    backgroundColor: "#F3F5EC",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },

  storeCount: {
    fontFamily: "Outfit_700Bold",
    fontSize: 17,
    color: "#4D6242",
  },

  storeAvailableLabel: {
    fontFamily: "DMSans_400Regular",
    fontSize: 10,
    color: "#655850",
  },
  aiBanner: {
    marginHorizontal: 24,
    marginBottom: 32,
    padding: 22,
    borderRadius: 20,
    backgroundColor: "#FCE9DC",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },

  aiBannerContent: {
    flex: 1,
  },

  aiBadge: {
    fontFamily: "DMSans_700Bold",
    fontSize: 10,
    color: "#B9362B",
    letterSpacing: 1.5,
  },

  aiBannerTitle: {
    fontFamily: "Outfit_700Bold",
    fontSize: 28,
    color: "#000000",
    marginTop: 10,
  },

  aiBannerDescription: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: "#655850",
    lineHeight: 20,
    marginTop: 7,
  },

  aiButton: {
    alignSelf: "flex-start",
    backgroundColor: "#B9362B",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
  },

  aiButtonText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 12,
    color: "#FCFAF6",
  },

  aiBannerEmoji: {
    fontSize: 48,
    marginLeft: 8,
  },
  section: {
    padding: 24,
  },
  sectionTitle: {
    fontSize: 25,
    fontFamily: "Outfit_700Bold",
    color: "#292421",
  },
  description: {
    fontFamily: "DMSans_400Regular",
    color: "#777",
    fontSize: 14,
    marginTop: 8,
    lineHeight: 21,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 32,
  },
  welcomeBanner: {
    backgroundColor: "#FCE9DC",
    marginTop: 4,
    padding: 20,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  welcomeText: {
    flex: 1,
  },

  welcomeEmoji: {
    fontSize: 48,
    marginLeft: 8,
  },
});
