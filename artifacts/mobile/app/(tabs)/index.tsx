import { useListAlerts, useListEvents } from "@workspace/api-client-react";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

function formatEventDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatEventTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function severityColor(severity: string) {
  if (severity === "emergency") return { bg: "#fef2f2", border: "#ef4444", text: "#b91c1c", icon: "#ef4444" };
  if (severity === "warning") return { bg: "#fffbeb", border: "#f59e0b", text: "#92400e", icon: "#f59e0b" };
  return { bg: "#eff6ff", border: "#3b82f6", text: "#1e40af", icon: "#3b82f6" };
}

function severityIcon(severity: string): React.ComponentProps<typeof Feather>["name"] {
  if (severity === "emergency") return "alert-octagon";
  if (severity === "warning") return "alert-triangle";
  return "info";
}

function severityLabel(severity: string) {
  if (severity === "emergency") return "EMERGENCY";
  if (severity === "warning") return "WARNING";
  return "INFO";
}

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();

  const {
    data: alerts,
    isLoading: alertsLoading,
    refetch: refetchAlerts,
    isFetching: alertsFetching,
  } = useListAlerts({ active: true });

  const {
    data: events,
    isLoading: eventsLoading,
    refetch: refetchEvents,
    isFetching: eventsFetching,
  } = useListEvents();

  const s = styles(colors);
  const isLoading = alertsLoading || eventsLoading;
  const isFetching = alertsFetching || eventsFetching;

  function handleRefresh() {
    void refetchAlerts();
    void refetchEvents();
  }

  const upcomingEvents = (events ?? []).slice(0, 5);

  if (isLoading) {
    return (
      <View style={[s.root, s.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={s.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isFetching && !isLoading}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
    >
      <View style={s.heroSection}>
        <View style={s.logoRow}>
          <View style={s.logoBadge}>
            <Text style={s.logoText}>H</Text>
          </View>
          <View>
            <Text style={s.heroTitle}>Hempstead</Text>
            <Text style={s.heroSubtitle}>Your community, at a glance</Text>
          </View>
        </View>
      </View>

      {(alerts ?? []).length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Active Alerts</Text>
          <View style={s.alertsList}>
            {(alerts ?? []).map((alert) => {
              const sc = severityColor(alert.severity);
              return (
                <View
                  key={alert.id}
                  style={[s.alertCard, { backgroundColor: sc.bg, borderColor: sc.border }]}
                >
                  <View style={s.alertHeader}>
                    <Feather name={severityIcon(alert.severity)} size={16} color={sc.icon} />
                    <Text style={[s.alertSeverity, { color: sc.icon }]}>
                      {severityLabel(alert.severity)}
                    </Text>
                    {alert.area ? (
                      <Text style={[s.alertArea, { color: sc.text }]}>· {alert.area}</Text>
                    ) : null}
                  </View>
                  <Text style={[s.alertTitle, { color: sc.text }]}>{alert.title}</Text>
                  <Text style={[s.alertMessage, { color: sc.text }]}>{alert.message}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={s.section}>
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Upcoming Events</Text>
          <Pressable
            onPress={() => router.push("/(tabs)/events")}
            style={({ pressed }) => [s.seeAllBtn, pressed && s.seeAllBtnPressed]}
          >
            <Text style={s.seeAllText}>See all</Text>
            <Feather name="chevron-right" size={14} color={colors.primary} />
          </Pressable>
        </View>

        {upcomingEvents.length === 0 ? (
          <View style={s.emptyCard}>
            <Feather name="calendar" size={32} color={colors.mutedForeground} />
            <Text style={s.emptyText}>No upcoming events</Text>
          </View>
        ) : (
          <View style={s.eventsList}>
            {upcomingEvents.map((event) => (
              <Pressable
                key={event.id}
                style={({ pressed }) => [s.eventCard, pressed && s.eventCardPressed]}
                onPress={() => router.push(`/events/${event.id}`)}
              >
                <View style={s.eventDateBadge}>
                  <Text style={s.eventDateMonth}>
                    {new Date(event.startDate).toLocaleDateString("en-US", { month: "short" })}
                  </Text>
                  <Text style={s.eventDateDay}>
                    {new Date(event.startDate).getDate()}
                  </Text>
                </View>
                <View style={s.eventInfo}>
                  <Text style={s.eventTitle} numberOfLines={2}>{event.title}</Text>
                  <View style={s.eventMeta}>
                    <Feather name="clock" size={11} color={colors.mutedForeground} />
                    <Text style={s.eventMetaText}>{formatEventTime(event.startDate)}</Text>
                    {event.location ? (
                      <>
                        <Text style={s.eventMetaDot}>·</Text>
                        <Feather name="map-pin" size={11} color={colors.mutedForeground} />
                        <Text style={s.eventMetaText} numberOfLines={1}>{event.location}</Text>
                      </>
                    ) : null}
                  </View>
                </View>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View style={s.quickLinks}>
        <Text style={s.sectionTitle}>Quick Access</Text>
        <View style={s.quickLinksGrid}>
          <Pressable
            style={({ pressed }) => [s.quickLink, pressed && s.quickLinkPressed]}
            onPress={() => router.push("/(tabs)/events")}
          >
            <View style={[s.quickLinkIcon, { backgroundColor: "#eff6ff" }]}>
              <Feather name="calendar" size={22} color="#2563eb" />
            </View>
            <Text style={s.quickLinkLabel}>Events</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.quickLink, pressed && s.quickLinkPressed]}
            onPress={() => router.push("/(tabs)/businesses")}
          >
            <View style={[s.quickLinkIcon, { backgroundColor: "#f0fdf4" }]}>
              <Feather name="briefcase" size={22} color="#16a34a" />
            </View>
            <Text style={s.quickLinkLabel}>Businesses</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.quickLink, pressed && s.quickLinkPressed]}
            onPress={() => router.push("/(tabs)/news")}
          >
            <View style={[s.quickLinkIcon, { backgroundColor: "#fef3c7" }]}>
              <Feather name="file-text" size={22} color="#d97706" />
            </View>
            <Text style={s.quickLinkLabel}>News</Text>
          </Pressable>
        </View>
      </View>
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
      paddingBottom: 40,
      ...(Platform.OS === "web" ? { paddingTop: 67 } : {}),
    },
    centered: {
      justifyContent: "center",
      alignItems: "center",
    },
    heroSection: {
      backgroundColor: colors.primary,
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: 28,
    },
    logoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    logoBadge: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: "#29a35a",
      justifyContent: "center",
      alignItems: "center",
    },
    logoText: {
      fontSize: 24,
      fontWeight: "700" as const,
      color: "#ffffff",
      fontFamily: "Inter_700Bold",
    },
    heroTitle: {
      fontSize: 22,
      fontWeight: "700" as const,
      color: "#ffffff",
      fontFamily: "Inter_700Bold",
    },
    heroSubtitle: {
      fontSize: 13,
      color: "rgba(255,255,255,0.75)",
      marginTop: 1,
      fontFamily: "Inter_400Regular",
    },
    section: {
      paddingHorizontal: 16,
      paddingTop: 24,
      gap: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
    },
    seeAllBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      paddingVertical: 4,
      paddingHorizontal: 4,
    },
    seeAllBtnPressed: {
      opacity: 0.6,
    },
    seeAllText: {
      fontSize: 13,
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    alertsList: {
      gap: 10,
    },
    alertCard: {
      borderRadius: colors.radius,
      borderWidth: 1,
      padding: 14,
      gap: 6,
    },
    alertHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    alertSeverity: {
      fontSize: 11,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      letterSpacing: 0.5,
    },
    alertArea: {
      fontSize: 11,
      fontFamily: "Inter_400Regular",
    },
    alertTitle: {
      fontSize: 15,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
      lineHeight: 21,
    },
    alertMessage: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 19,
    },
    eventsList: {
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      overflow: "hidden",
    },
    eventCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    eventCardPressed: {
      backgroundColor: colors.muted,
    },
    eventDateBadge: {
      width: 44,
      alignItems: "center",
      backgroundColor: colors.muted,
      borderRadius: 8,
      paddingVertical: 6,
    },
    eventDateMonth: {
      fontSize: 10,
      fontWeight: "600" as const,
      color: colors.primary,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      fontFamily: "Inter_600SemiBold",
    },
    eventDateDay: {
      fontSize: 20,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
      lineHeight: 26,
    },
    eventInfo: {
      flex: 1,
      gap: 4,
    },
    eventTitle: {
      fontSize: 14,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
      lineHeight: 20,
    },
    eventMeta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      flexWrap: "wrap",
    },
    eventMetaText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flexShrink: 1,
    },
    eventMetaDot: {
      fontSize: 12,
      color: colors.mutedForeground,
    },
    emptyCard: {
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      padding: 32,
      alignItems: "center",
      gap: 10,
    },
    emptyText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    quickLinks: {
      paddingHorizontal: 16,
      paddingTop: 24,
      gap: 12,
    },
    quickLinksGrid: {
      flexDirection: "row",
      gap: 12,
    },
    quickLink: {
      flex: 1,
      alignItems: "center",
      gap: 8,
      padding: 16,
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
    },
    quickLinkPressed: {
      opacity: 0.7,
    },
    quickLinkIcon: {
      width: 48,
      height: 48,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    quickLinkLabel: {
      fontSize: 13,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
  });
