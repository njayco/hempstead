import { useListEvents } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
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

async function openUrl(url: string) {
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    await WebBrowser.openBrowserAsync(url);
  }
}

interface OfficialSource {
  label: string;
  url: string;
}

function getOfficialSource(sourceId?: string | null): OfficialSource | null {
  if (!sourceId) return null;
  if (sourceId.startsWith("villageofhempstead:")) {
    const eidMatch = sourceId.match(/EID:(\d+)/);
    const url = eidMatch
      ? `https://www.villageofhempstead.org/Calendar.aspx?EID=${eidMatch[1]}`
      : "https://www.villageofhempstead.org";
    return { label: "Village of Hempstead", url };
  }
  if (sourceId.startsWith("hempsteadlibrary:")) {
    const libcalMatch = sourceId.match(/hempsteadlibrary:LIBCAL:(\d+)/);
    const url = libcalMatch
      ? `https://hempsteadlibrary.libcal.com/event/${libcalMatch[1]}`
      : "https://www.hempsteadlibrary.org";
    return { label: "Hempstead Library", url };
  }
  if (sourceId.startsWith("hps:")) {
    return {
      label: "Hempstead Public Schools",
      url: "https://www.hempsteadschools.org/calendar/district-calendar",
    };
  }
  if (sourceId.startsWith("athletics-game-")) {
    return {
      label: "HHS Athletics",
      url: "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php",
    };
  }
  return null;
}

interface AthleticsInfo {
  sport: string;
  opponent: string;
  isHome: boolean;
}

function parseAthleticsTitle(title: string): AthleticsInfo | null {
  const match = title.match(/^(.+?):\s*Hempstead vs\.\s*(.+?)\s*\((Home|Away)\)$/i);
  if (!match) return null;
  return {
    sport: match[1]!.trim(),
    opponent: match[2]!.trim(),
    isHome: match[3]!.toLowerCase() === "home",
  };
}

function sportEmoji(sport: string): string {
  const s = sport.toLowerCase();
  if (s.includes("soccer")) return "⚽";
  if (s.includes("basketball")) return "🏀";
  if (s.includes("baseball")) return "⚾";
  if (s.includes("softball")) return "🥎";
  if (s.includes("football")) return "🏈";
  if (s.includes("volleyball")) return "🏐";
  if (s.includes("lacrosse")) return "🥍";
  if (s.includes("tennis")) return "🎾";
  if (s.includes("track") || s.includes("cross country")) return "🏃";
  if (s.includes("swim")) return "🏊";
  if (s.includes("wrestl")) return "🤼";
  return "🏅";
}

function formatEventDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatEventTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default function EventsScreen() {
  const colors = useColors();
  const router = useRouter();
  const { data: events, isLoading, refetch, isFetching } = useListEvents();
  const [activeCategory, setActiveCategory] = useState("All");

  const categories = useMemo(() => {
    if (!events) return ["All"];
    const seen = new Set<string>();
    events.forEach((e) => e.category && seen.add(e.category));
    return ["All", ...Array.from(seen).sort()];
  }, [events]);

  const filtered = useMemo(() => {
    if (!events) return [];
    if (activeCategory === "All") return events;
    return events.filter((e) => e.category === activeCategory);
  }, [events, activeCategory]);

  const s = styles(colors);

  const renderHeader = () => (
    <View>
      <View style={s.headerSection}>
        <Text style={s.screenTitle}>Community Events</Text>
        <Text style={s.screenSubtitle}>Find out what's happening in Hempstead</Text>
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
                style={[
                  s.filterPillText,
                  activeCategory === cat && s.filterPillTextActive,
                ]}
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
        <Feather name="calendar" size={40} color={colors.mutedForeground} />
        <Text style={s.emptyTitle}>No events</Text>
        <Text style={s.emptyText}>
          {activeCategory === "All"
            ? "Check back soon for upcoming events."
            : `No ${activeCategory} events yet.`}
        </Text>
      </View>
    );
  };

  type EventItem = NonNullable<typeof events>[number];

  const renderItem = ({ item }: { item: EventItem }) => {
    const official = getOfficialSource(item.sourceId);
    const isAthletics = item.sourceId?.startsWith("athletics-game-") ?? false;
    const athleticsInfo = isAthletics ? parseAthleticsTitle(item.title) : null;

    if (athleticsInfo) {
      return (
        <Pressable
          style={({ pressed }) => [s.card, s.athleticsCard, pressed && s.cardPressed]}
          onPress={() => router.push(`/events/${item.id}`)}
          testID={`event-card-${item.id}`}
        >
          <View style={s.athleticsTagRow}>
            <View style={s.sportPill}>
              <Text style={s.sportPillText}>
                {sportEmoji(athleticsInfo.sport)} {athleticsInfo.sport}
              </Text>
            </View>
            <View style={[s.homePill, athleticsInfo.isHome ? s.homePillHome : s.homePillAway]}>
              <Text style={[s.homePillText, athleticsInfo.isHome ? s.homePillTextHome : s.homePillTextAway]}>
                {athleticsInfo.isHome ? "🏠 Home" : "✈️ Away"}
              </Text>
            </View>
            {official && (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation?.();
                  void openUrl(official.url);
                }}
                style={({ pressed }) => [s.officialBadge, pressed && s.officialBadgePressed]}
                accessibilityRole="link"
                accessibilityLabel={`Official Source: ${official.label}`}
              >
                <Feather name="shield" size={10} color="#ffffff" />
                <Text style={s.officialBadgeText}>Official Source</Text>
              </Pressable>
            )}
          </View>
          <View style={s.opponentRow}>
            <Text style={s.vsLabel}>vs. Opponent</Text>
            <Text style={s.opponentName}>{athleticsInfo.opponent}</Text>
          </View>
          <View style={s.metaRow}>
            <Feather name="calendar" size={12} color={colors.mutedForeground} />
            <Text style={s.metaText}>{formatEventDate(item.startDate)}</Text>
            <Text style={s.metaDot}>·</Text>
            <Feather name="clock" size={12} color={colors.mutedForeground} />
            <Text style={s.metaText}>{formatEventTime(item.startDate)}</Text>
          </View>
          {item.location ? (
            <View style={s.metaRow}>
              <Feather name="map-pin" size={12} color={colors.mutedForeground} />
              <Text style={s.metaText} numberOfLines={1}>{item.location}</Text>
            </View>
          ) : null}
        </Pressable>
      );
    }

    return (
      <Pressable
        style={({ pressed }) => [s.card, pressed && s.cardPressed]}
        onPress={() => router.push(`/events/${item.id}`)}
        testID={`event-card-${item.id}`}
      >
        <View style={s.cardMeta}>
          <View style={s.categoryPill}>
            <Text style={s.categoryPillText}>{item.category}</Text>
          </View>
          {official && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                void openUrl(official.url);
              }}
              style={({ pressed }) => [s.officialBadge, pressed && s.officialBadgePressed]}
              accessibilityRole="link"
              accessibilityLabel={`Official Source: ${official.label}`}
            >
              <Feather name="shield" size={10} color="#ffffff" />
              <Text style={s.officialBadgeText}>Official Source</Text>
              <Feather name="external-link" size={9} color="#ffffff" />
            </Pressable>
          )}
        </View>
        <Text style={s.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={s.cardDateRow}>
          <Feather name="calendar" size={12} color={colors.mutedForeground} />
          <Text style={s.cardDateText}>
            {formatEventDate(item.startDate)} · {formatEventTime(item.startDate)}
          </Text>
        </View>
        <View style={s.cardLocationRow}>
          <Feather name="map-pin" size={12} color={colors.mutedForeground} />
          <Text style={s.cardLocationText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        {official && (
          <Text style={s.officialSourceLabel}>{official.label}</Text>
        )}
      </Pressable>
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
    athleticsCard: {
      borderColor: "#d97706",
      backgroundColor: Platform.OS === "web" ? "rgba(254,243,199,0.5)" : "#fffbeb",
    },
    cardPressed: {
      opacity: 0.75,
    },
    cardMeta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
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
    officialBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#2563eb",
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    officialBadgePressed: {
      opacity: 0.75,
    },
    officialBadgeText: {
      fontSize: 11,
      color: "#ffffff",
      fontFamily: "Inter_600SemiBold",
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: "600" as const,
      color: colors.foreground,
      lineHeight: 22,
      fontFamily: "Inter_600SemiBold",
    },
    cardDateRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    cardDateText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    cardLocationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    cardLocationText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    officialSourceLabel: {
      fontSize: 11,
      color: "#2563eb",
      fontFamily: "Inter_500Medium",
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    metaText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flexShrink: 1,
    },
    metaDot: {
      fontSize: 12,
      color: colors.mutedForeground,
    },
    athleticsTagRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    sportPill: {
      backgroundColor: "#fef3c7",
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    sportPillText: {
      fontSize: 12,
      fontWeight: "600" as const,
      color: "#92400e",
      fontFamily: "Inter_600SemiBold",
    },
    homePill: {
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    homePillHome: {
      backgroundColor: "#dcfce7",
    },
    homePillAway: {
      backgroundColor: "#e0f2fe",
    },
    homePillText: {
      fontSize: 12,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
    },
    homePillTextHome: {
      color: "#166534",
    },
    homePillTextAway: {
      color: "#075985",
    },
    opponentRow: {
      gap: 1,
    },
    vsLabel: {
      fontSize: 10,
      color: colors.mutedForeground,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      fontFamily: "Inter_500Medium",
    },
    opponentName: {
      fontSize: 17,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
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
