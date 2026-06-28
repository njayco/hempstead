import { useListBusinesses } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

async function openUrl(url: string) {
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    await WebBrowser.openBrowserAsync(url);
  }
}

async function callPhone(phone: string) {
  const url = `tel:${phone.replace(/\s/g, "")}`;
  if (await Linking.canOpenURL(url)) {
    await Linking.openURL(url);
  }
}

function StarRating({ rating, count }: { rating: number; count: number }) {
  const colors = useColors();
  const filled = Math.round(rating);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Feather
            key={i}
            name="star"
            size={11}
            color={i <= filled ? "#f59e0b" : colors.border}
          />
        ))}
      </View>
      <Text
        style={{
          fontSize: 11,
          color: colors.mutedForeground,
          fontFamily: "Inter_400Regular",
        }}
      >
        {rating.toFixed(1)} ({count})
      </Text>
    </View>
  );
}

export default function BusinessesScreen() {
  const colors = useColors();
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: businesses, isLoading, refetch, isFetching } = useListBusinesses({});

  const categories = useMemo(() => {
    if (!businesses) return ["All"];
    const seen = new Set<string>();
    businesses.forEach((b) => b.category && seen.add(b.category));
    return ["All", ...Array.from(seen).sort()];
  }, [businesses]);

  const filtered = useMemo(() => {
    if (!businesses) return [];
    return businesses.filter((b) => {
      const matchesCategory = activeCategory === "All" || b.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [businesses, activeCategory, searchQuery]);

  const s = styles(colors);

  const renderHeader = () => (
    <View>
      <View style={s.headerSection}>
        <Text style={s.screenTitle}>Business Directory</Text>
        <Text style={s.screenSubtitle}>Discover local Hempstead businesses</Text>
      </View>

      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <Text style={[s.searchPlaceholder, searchQuery ? s.searchValue : {}]}>
            {searchQuery || "Search businesses…"}
          </Text>
        </View>
      </View>

      {!isLoading && categories.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filterRow}
          style={s.filterScroll}
        >
          {categories.map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setActiveCategory(cat)}
              style={[s.filterPill, activeCategory === cat && s.filterPillActive]}
            >
              <Text
                style={[s.filterPillText, activeCategory === cat && s.filterPillTextActive]}
              >
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderEmpty = () => {
    if (isLoading) return null;
    return (
      <View style={s.emptyState}>
        <Feather name="briefcase" size={40} color={colors.mutedForeground} />
        <Text style={s.emptyTitle}>No businesses found</Text>
        <Text style={s.emptyText}>
          {activeCategory === "All"
            ? "No local businesses listed yet."
            : `No ${activeCategory} businesses listed yet.`}
        </Text>
      </View>
    );
  };

  type BusinessItem = NonNullable<typeof businesses>[number];

  const renderItem = ({ item }: { item: BusinessItem }) => (
    <View style={[s.card, item.featured && s.featuredCard]} testID={`business-card-${item.id}`}>
      <View style={s.cardTop}>
        <View style={s.cardHeader}>
          <View style={s.nameLine}>
            <Text style={s.businessName} numberOfLines={1}>{item.name}</Text>
            {item.verified && (
              <View style={s.verifiedBadge}>
                <Feather name="check-circle" size={11} color="#16a34a" />
                <Text style={s.verifiedText}>Verified</Text>
              </View>
            )}
          </View>
          <View style={s.categoryRow}>
            <View style={s.categoryPill}>
              <Text style={s.categoryPillText}>{item.category}</Text>
            </View>
            {item.priceRange ? (
              <Text style={s.priceRange}>{item.priceRange}</Text>
            ) : null}
          </View>
        </View>
      </View>

      {item.rating > 0 && (
        <StarRating rating={item.rating} count={item.reviewCount} />
      )}

      <Text style={s.description} numberOfLines={2}>{item.description}</Text>

      <View style={s.addressRow}>
        <Feather name="map-pin" size={12} color={colors.mutedForeground} />
        <Text style={s.addressText} numberOfLines={1}>{item.address}</Text>
      </View>

      {item.hours ? (
        <View style={s.hoursRow}>
          <Feather name="clock" size={12} color={colors.mutedForeground} />
          <Text style={s.hoursText} numberOfLines={1}>{item.hours}</Text>
        </View>
      ) : null}

      {(item.phone || item.website) && (
        <View style={s.actions}>
          {item.phone ? (
            <Pressable
              style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
              onPress={() => void callPhone(item.phone!)}
              accessibilityRole="button"
              accessibilityLabel={`Call ${item.name}`}
            >
              <Feather name="phone" size={14} color={colors.primary} />
              <Text style={s.actionBtnText}>Call</Text>
            </Pressable>
          ) : null}
          {item.website ? (
            <Pressable
              style={({ pressed }) => [s.actionBtn, pressed && s.actionBtnPressed]}
              onPress={() => void openUrl(item.website!)}
              accessibilityRole="link"
              accessibilityLabel={`Visit ${item.name} website`}
            >
              <Feather name="globe" size={14} color={colors.primary} />
              <Text style={s.actionBtnText}>Website</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );

  if (isLoading) {
    return (
      <View style={[s.root, s.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      style={s.root}
      contentContainerStyle={s.listContent}
      data={filtered}
      keyExtractor={(item) => String(item.id)}
      renderItem={renderItem}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={renderEmpty}
      refreshControl={
        <RefreshControl
          refreshing={isFetching && !isLoading}
          onRefresh={refetch}
          tintColor={colors.primary}
        />
      }
      scrollEnabled={filtered.length > 0 || !isLoading}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    listContent: {
      paddingBottom: 32,
      ...(Platform.OS === "web" ? { paddingTop: 67 } : {}),
    },
    centered: {
      justifyContent: "center",
      alignItems: "center",
    },
    headerSection: {
      paddingHorizontal: 16,
      paddingTop: 20,
      paddingBottom: 8,
    },
    screenTitle: {
      fontSize: 26,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
    },
    screenSubtitle: {
      fontSize: 14,
      color: colors.mutedForeground,
      marginTop: 2,
      fontFamily: "Inter_400Regular",
    },
    searchRow: {
      paddingHorizontal: 16,
      marginTop: 12,
      marginBottom: 4,
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.muted,
      borderRadius: colors.radius,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    searchPlaceholder: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    searchValue: {
      color: colors.foreground,
    },
    filterScroll: {
      marginTop: 12,
      marginBottom: 16,
    },
    filterRow: {
      paddingHorizontal: 16,
      gap: 8,
      flexDirection: "row",
    },
    filterPill: {
      paddingHorizontal: 16,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    filterPillActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterPillText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    filterPillTextActive: {
      color: colors.primaryForeground,
    },
    card: {
      marginHorizontal: 16,
      marginBottom: 12,
      padding: 16,
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    featuredCard: {
      borderColor: colors.secondary,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    cardHeader: {
      flex: 1,
      gap: 4,
    },
    nameLine: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    businessName: {
      fontSize: 16,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
      flexShrink: 1,
    },
    verifiedBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      backgroundColor: "#f0fdf4",
      borderRadius: 999,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    verifiedText: {
      fontSize: 10,
      color: "#16a34a",
      fontFamily: "Inter_600SemiBold",
    },
    categoryRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    categoryPill: {
      backgroundColor: colors.muted,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    categoryPillText: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    priceRange: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    description: {
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 19,
      fontFamily: "Inter_400Regular",
    },
    addressRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    addressText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    hoursRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    hoursText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    actions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 4,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    actionBtnPressed: {
      opacity: 0.7,
    },
    actionBtnText: {
      fontSize: 13,
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    emptyState: {
      alignItems: "center",
      paddingTop: 60,
      paddingHorizontal: 32,
      gap: 12,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
    emptyText: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: "center",
      fontFamily: "Inter_400Regular",
    },
  });
