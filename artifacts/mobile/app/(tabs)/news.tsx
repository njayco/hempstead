import { useListNews } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

const RESULT_ABBR: Record<string, string> = { Win: "W", Loss: "L", Tie: "T" };

function parseAthleticsScore(title: string) {
  const resultMatch = title.match(/:\s*(Win|Loss|Tie)\s+vs\./i);
  const scoreMatch = title.match(/\((\d+)[–\-](\d+)\)/);
  if (!resultMatch || !scoreMatch) return null;
  const word = resultMatch[1] as string;
  const abbr = RESULT_ABBR[word] ?? word[0];
  const result = word.toLowerCase() as "win" | "loss" | "tie";
  return { label: `${abbr} ${scoreMatch[1]}–${scoreMatch[2]}`, result };
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function NewsScreen() {
  const colors = useColors();
  const { data: newsList, isLoading, refetch, isFetching } = useListNews({});
  const [activeCategory, setActiveCategory] = useState("All");

  const categories = useMemo(() => {
    if (!newsList) return ["All"];
    const seen = new Set<string>();
    newsList.forEach((n) => n.category && seen.add(n.category));
    return ["All", ...Array.from(seen).sort()];
  }, [newsList]);

  const filtered = useMemo(() => {
    if (!newsList) return [];
    if (activeCategory === "All") return newsList;
    return newsList.filter((n) => n.category === activeCategory);
  }, [newsList, activeCategory]);

  const s = styles(colors);

  const renderHeader = () => (
    <View>
      <View style={s.headerSection}>
        <Text style={s.screenTitle}>Local News</Text>
        <Text style={s.screenSubtitle}>Stay up to date with Hempstead</Text>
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
              testID={`filter-${cat}`}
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
        <Feather name="file-text" size={40} color={colors.mutedForeground} />
        <Text style={s.emptyTitle}>No articles</Text>
        <Text style={s.emptyText}>
          {activeCategory === "All"
            ? "Check back soon for the latest news."
            : `No ${activeCategory} articles yet.`}
        </Text>
      </View>
    );
  };

  const renderItem = ({ item }: { item: NonNullable<typeof newsList>[number] }) => {
    const isAthletics = item.author === "Hempstead Athletics";
    const score = isAthletics ? parseAthleticsScore(item.title) : null;

    return (
      <View style={s.card} testID={`news-card-${item.id}`}>
        <View style={s.cardMeta}>
          <Text style={s.cardDate}>{formatDate(item.publishedAt)}</Text>
          <View style={s.categoryPill}>
            <Text style={s.categoryPillText}>{item.category}</Text>
          </View>
          {score && (
            <View style={[s.scoreBadge, s[`score_${score.result}`]]}>
              <Text style={[s.scoreBadgeText, s[`scoreText_${score.result}`]]}>
                {score.label}
              </Text>
            </View>
          )}
        </View>
        <Text style={s.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
        {item.summary ? (
          <Text style={s.cardSummary} numberOfLines={2}>
            {item.summary}
          </Text>
        ) : null}
        <Text style={s.cardAuthor}>By {item.author}</Text>
      </View>
    );
  };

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
    cardMeta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },
    cardDate: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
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
    scoreBadge: {
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    scoreBadgeText: {
      fontSize: 11,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
    },
    score_win: { backgroundColor: colors.win },
    score_loss: { backgroundColor: colors.loss },
    score_tie: { backgroundColor: colors.tie },
    scoreText_win: { color: colors.winText },
    scoreText_loss: { color: colors.lossText },
    scoreText_tie: { color: colors.tieText },
    cardTitle: {
      fontSize: 16,
      fontWeight: "600" as const,
      color: colors.foreground,
      lineHeight: 22,
      fontFamily: "Inter_600SemiBold",
    },
    cardSummary: {
      fontSize: 13,
      color: colors.mutedForeground,
      lineHeight: 19,
      fontFamily: "Inter_400Regular",
    },
    cardAuthor: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      opacity: 0.7,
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
