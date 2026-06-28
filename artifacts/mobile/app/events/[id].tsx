import { useGetEvent, getGetEventQueryKey } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Platform,
} from "react-native";
import { useColors } from "@/hooks/useColors";

interface OfficialSource {
  label: string;
  url: string;
  viewLabel: string;
}

function getOfficialSource(sourceId?: string | null): OfficialSource | null {
  if (!sourceId) return null;
  if (sourceId.startsWith("villageofhempstead:")) {
    const eidMatch = sourceId.match(/EID:(\d+)/);
    const url = eidMatch
      ? `https://www.villageofhempstead.org/Calendar.aspx?EID=${eidMatch[1]}`
      : "https://www.villageofhempstead.org";
    return { label: "Village of Hempstead", url, viewLabel: "View on villageofhempstead.org" };
  }
  if (sourceId.startsWith("hempsteadlibrary:")) {
    const libcalMatch = sourceId.match(/hempsteadlibrary:LIBCAL:(\d+)/);
    const url = libcalMatch
      ? `https://hempsteadlibrary.libcal.com/event/${libcalMatch[1]}`
      : "https://www.hempsteadlibrary.org";
    return { label: "Hempstead Library", url, viewLabel: "View on hempsteadlibrary.libcal.com" };
  }
  if (sourceId.startsWith("hps:")) {
    return {
      label: "Hempstead Public Schools",
      url: "https://www.hempsteadschools.org/calendar/district-calendar",
      viewLabel: "View on hempsteadschools.org",
    };
  }
  if (sourceId.startsWith("athletics-game-")) {
    return {
      label: "HHS Athletics",
      url: "https://hempsteadathletics.digitalsports.com/pages/schedule/schedule.php",
      viewLabel: "View schedule on digitalsports.com",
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
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatEventTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

async function openUrl(url: string) {
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    await WebBrowser.openBrowserAsync(url);
  }
}

export default function EventDetailScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);

  const { data: event, isLoading } = useGetEvent(eventId, {
    query: { enabled: !!eventId, queryKey: getGetEventQueryKey(eventId) },
  });

  const s = styles(colors);

  if (isLoading) {
    return (
      <View style={[s.root, s.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[s.root, s.centered]}>
        <Text style={s.notFound}>Event not found.</Text>
      </View>
    );
  }

  const official = getOfficialSource(event.sourceId);
  const isAthletics = event.sourceId?.startsWith("athletics-game-") ?? false;
  const athleticsInfo = isAthletics ? parseAthleticsTitle(event.title) : null;

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.headerRow}>
        {athleticsInfo ? (
          <>
            <View style={s.sportPill}>
              <Text style={s.sportPillText}>
                {sportEmoji(athleticsInfo.sport)} {athleticsInfo.sport}
              </Text>
            </View>
            <View style={[s.homePill, athleticsInfo.isHome ? s.homePillHome : s.homePillAway]}>
              <Text style={[s.homePillText, athleticsInfo.isHome ? s.homePillTextHome : s.homePillTextAway]}>
                {athleticsInfo.isHome ? "🏠 Home Game" : "✈️ Away Game"}
              </Text>
            </View>
          </>
        ) : (
          <View style={s.categoryPill}>
            <Text style={s.categoryPillText}>{event.category}</Text>
          </View>
        )}
        {official && (
          <Pressable
            onPress={() => openUrl(official.url)}
            style={({ pressed }) => [s.officialBadge, pressed && s.officialBadgePressed]}
            accessibilityRole="link"
            accessibilityLabel={`Official Source: ${official.label}. Opens ${official.viewLabel}`}
          >
            <Feather name="shield" size={12} color="#ffffff" />
            <Text style={s.officialBadgeText}>Official Source</Text>
            <Feather name="external-link" size={11} color="#ffffff" />
          </Pressable>
        )}
      </View>

      <Text style={s.title}>{event.title}</Text>

      {event.organization ? (
        <Text style={s.organization}>Hosted by {event.organization}</Text>
      ) : null}

      {athleticsInfo && (
        <View style={s.gameDetailsCard}>
          <View style={s.gameDetailsHeader}>
            <Text style={s.trophyEmoji}>🏆</Text>
            <Text style={s.gameDetailsTitle}>Game Details</Text>
          </View>
          <View style={s.gameDetailRow}>
            <Text style={s.gameDetailEmoji}>{sportEmoji(athleticsInfo.sport)}</Text>
            <View style={s.gameDetailText}>
              <Text style={s.gameDetailLabel}>Sport</Text>
              <Text style={s.gameDetailValue}>{athleticsInfo.sport}</Text>
            </View>
          </View>
          <View style={s.divider} />
          <View style={s.gameDetailRow}>
            <Text style={s.gameDetailEmoji}>⚔️</Text>
            <View style={s.gameDetailText}>
              <Text style={s.gameDetailLabel}>Opponent</Text>
              <Text style={s.gameDetailValue}>{athleticsInfo.opponent}</Text>
            </View>
          </View>
          <View style={s.divider} />
          <View style={s.gameDetailRow}>
            <Text style={s.gameDetailEmoji}>{athleticsInfo.isHome ? "🏠" : "✈️"}</Text>
            <View style={s.gameDetailText}>
              <Text style={s.gameDetailLabel}>Location Type</Text>
              <Text style={s.gameDetailValue}>{athleticsInfo.isHome ? "Home Game" : "Away Game"}</Text>
            </View>
          </View>
        </View>
      )}

      <View style={s.detailsCard}>
        <View style={s.detailRow}>
          <Feather name="calendar" size={18} color={colors.primary} style={s.detailIcon} />
          <View>
            <Text style={s.detailLabel}>Date</Text>
            <Text style={s.detailValue}>{formatEventDate(event.startDate)}</Text>
          </View>
        </View>
        <View style={s.divider} />
        <View style={s.detailRow}>
          <Feather name="clock" size={18} color={colors.primary} style={s.detailIcon} />
          <View>
            <Text style={s.detailLabel}>Time</Text>
            <Text style={s.detailValue}>{formatEventTime(event.startDate)}</Text>
          </View>
        </View>
        <View style={s.divider} />
        <View style={s.detailRow}>
          <Feather name="map-pin" size={18} color={colors.primary} style={s.detailIcon} />
          <View style={{ flex: 1 }}>
            <Text style={s.detailLabel}>Location</Text>
            <Text style={s.detailValue}>{event.location}</Text>
          </View>
        </View>
        {official && (
          <>
            <View style={s.divider} />
            <Pressable
              style={({ pressed }) => [s.sourceLink, pressed && s.sourceLinkPressed]}
              onPress={() => openUrl(official.url)}
              accessibilityRole="link"
            >
              <Feather name="shield" size={16} color="#2563eb" />
              <Text style={s.sourceLinkText}>{official.viewLabel}</Text>
              <Feather name="external-link" size={14} color="#2563eb" />
            </Pressable>
          </>
        )}
      </View>

      {!athleticsInfo && event.description ? (
        <View style={s.descriptionSection}>
          <Text style={s.descriptionTitle}>About this event</Text>
          <Text style={s.description}>{event.description}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 20,
      paddingBottom: 48,
      gap: 16,
    },
    centered: {
      justifyContent: "center",
      alignItems: "center",
    },
    notFound: {
      fontSize: 16,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    categoryPill: {
      backgroundColor: colors.muted,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    categoryPillText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    sportPill: {
      backgroundColor: "#fef3c7",
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    sportPillText: {
      fontSize: 13,
      fontWeight: "600" as const,
      color: "#92400e",
      fontFamily: "Inter_600SemiBold",
    },
    homePill: {
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    homePillHome: {
      backgroundColor: "#dcfce7",
    },
    homePillAway: {
      backgroundColor: "#e0f2fe",
    },
    homePillText: {
      fontSize: 13,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
    },
    homePillTextHome: {
      color: "#166534",
    },
    homePillTextAway: {
      color: "#075985",
    },
    officialBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: "#2563eb",
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    officialBadgePressed: {
      opacity: 0.8,
    },
    officialBadgeText: {
      fontSize: 12,
      color: "#ffffff",
      fontFamily: "Inter_600SemiBold",
    },
    title: {
      fontSize: 26,
      fontWeight: "700" as const,
      color: colors.foreground,
      lineHeight: 34,
      fontFamily: "Inter_700Bold",
    },
    organization: {
      fontSize: 15,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    gameDetailsCard: {
      backgroundColor: "#fffbeb",
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: "#d97706",
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 10,
    },
    gameDetailsHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 2,
    },
    trophyEmoji: {
      fontSize: 15,
    },
    gameDetailsTitle: {
      fontSize: 12,
      fontWeight: "700" as const,
      color: "#92400e",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      fontFamily: "Inter_700Bold",
    },
    gameDetailRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    gameDetailEmoji: {
      fontSize: 20,
      width: 28,
      textAlign: "center",
    },
    gameDetailText: {
      flex: 1,
      gap: 1,
    },
    gameDetailLabel: {
      fontSize: 10,
      color: "#92400e",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      fontFamily: "Inter_500Medium",
      opacity: 0.7,
    },
    gameDetailValue: {
      fontSize: 15,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
    detailsCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 4,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      padding: 16,
      gap: 12,
    },
    detailIcon: {
      marginTop: 1,
    },
    detailLabel: {
      fontSize: 13,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
      marginBottom: 2,
    },
    detailValue: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginHorizontal: 16,
    },
    sourceLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 16,
    },
    sourceLinkPressed: {
      opacity: 0.7,
    },
    sourceLinkText: {
      flex: 1,
      fontSize: 14,
      color: "#2563eb",
      fontFamily: "Inter_600SemiBold",
    },
    descriptionSection: {
      gap: 8,
    },
    descriptionTitle: {
      fontSize: 17,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
    description: {
      fontSize: 15,
      color: colors.foreground,
      lineHeight: 23,
      fontFamily: "Inter_400Regular",
    },
  });
