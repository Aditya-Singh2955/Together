import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import { getFirestore, collection, getDocs, getDoc, doc, orderBy, query } from "firebase/firestore";
import { isSettlement } from "../../utils/balances";

const TEAL = "#1a9f8f";
const BG = "#f5f7fa";
const CARD_BG = "#fff";
const TEXT_PRIMARY = "#1a1a1a";
const TEXT_SECONDARY = "#6b7280";

const cardShadow = Platform.select({
  ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 8 },
  android: { elevation: 2 },
});

const MEMBER_COLORS = [
  "#2563eb",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#10b981",
  "#ef4444",
  "#06b6d4",
  "#f97316",
  "#84cc16",
  "#6366f1",
  "#e11d48",
  "#0ea5e9",
  "#a855f7",
  "#65a30d",
  "#d946ef",
  "#14b8a6",
];

const getMemberColor = (index) => MEMBER_COLORS[index % MEMBER_COLORS.length];

const PIE_SIZE = 220;
const PIE_R = 90;
const SEGMENTS = 72;

const MemberPieChart = ({ slices, total }) => {
  const colors = [];
  if (total > 0) {
    slices.forEach((s) => {
      const count = Math.round((s.paid / total) * SEGMENTS);
      const color = s.color;
      for (let i = 0; i < count; i++) colors.push(color);
    });
    while (colors.length < SEGMENTS) colors.push(colors[colors.length - 1] || "#e2e8f0");
    colors.length = SEGMENTS;
  }

  return (
    <View style={styles.pieWrap}>
      <View style={styles.pieDisk}>
        {total > 0 ? (
          colors.map((color, i) => (
            <View
              key={i}
              style={[
                styles.pieSegment,
                {
                  backgroundColor: color,
                  transform: [
                    { translateY: PIE_R / 2 },
                    { rotate: `${(i / SEGMENTS) * 360}deg` },
                    { translateY: -PIE_R / 2 },
                  ],
                },
              ]}
            />
          ))
        ) : (
          <View style={styles.pieEmpty} />
        )}
        <View style={styles.pieHole} />
        <View style={styles.pieCenter} pointerEvents="none">
          <Text style={styles.pieCenterLabel}>Total</Text>
          <Text style={styles.pieCenterValue}>₹{total.toFixed(0)}</Text>
        </View>
      </View>
      {total <= 0 && <Text style={styles.emptyText}>No spending yet</Text>}
    </View>
  );
};

const GroupSpendingScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { groupId, groupName, members: passedMembers } = route.params;

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState(passedMembers || []);
  const [expenses, setExpenses] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        setLoading(true);
        try {
          const db = getFirestore();
          const expQuery = query(
            collection(db, "groups", groupId, "expenses"),
            orderBy("createdAt", "desc")
          );
          const snap = await getDocs(expQuery);
          setExpenses(snap.docs.map((d) => ({ id: d.id, ...d.data() })));

          if (!passedMembers?.length) {
            const groupDoc = await getDoc(doc(db, "groups", groupId));
            const uids = groupDoc.exists() ? groupDoc.data().members || [] : [];
            const memberDocs = await Promise.all(
              uids.map((uid) => getDoc(doc(db, "users", uid)))
            );
            setMembers(
              memberDocs.filter((d) => d.exists()).map((d) => ({ uid: d.id, ...d.data() }))
            );
          }
        } catch (err) {
          console.error("Error loading group spending:", err);
        } finally {
          setLoading(false);
        }
      };
      load();
    }, [groupId])
  );

  const regularExpenses = expenses.filter((e) => !isSettlement(e));
  const totalExpenses = regularExpenses.reduce(
    (sum, e) => sum + (parseFloat(e.amount) || 0),
    0
  );
  const memberPaidTotals = members.map((m, i) => ({
    ...m,
    paid: regularExpenses
      .filter((e) => e.paidBy === m.uid)
      .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0),
    color: getMemberColor(i),
  }));
  const maxPaid = Math.max(...memberPaidTotals.map((m) => m.paid), 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={TEXT_PRIMARY} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Group Spending
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={TEAL} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.groupHint} numberOfLines={1}>
            {groupName}
          </Text>

          <View style={[styles.totalCard, cardShadow]}>
            <Text style={styles.totalLabel}>Total spending</Text>
            <Text style={styles.totalValue}>₹{totalExpenses.toFixed(2)}</Text>
          </View>

          <Text style={styles.sectionTitle}>PIE CHART</Text>
          <View style={[styles.chartCard, cardShadow]}>
            <MemberPieChart slices={memberPaidTotals} total={totalExpenses} />
            <View style={styles.legend}>
              {memberPaidTotals.map((m) => {
                const pct = totalExpenses > 0 ? ((m.paid / totalExpenses) * 100).toFixed(0) : 0;
                return (
                  <View key={m.uid} style={styles.legendRow}>
                    <View
                      style={[styles.legendDot, { backgroundColor: m.color }]}
                    />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {m.name}
                    </Text>
                    <Text style={styles.legendPct}>{pct}%</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 24 }]}>BAR CHART</Text>
          <View style={[styles.chartCard, cardShadow]}>
            {memberPaidTotals.length === 0 ? (
              <Text style={styles.emptyText}>No members yet</Text>
            ) : (
              memberPaidTotals.map((m) => {
                const barWidth =
                  maxPaid > 0 ? `${Math.max((m.paid / maxPaid) * 100, m.paid > 0 ? 6 : 0)}%` : "0%";
                return (
                  <TouchableOpacity
                    key={m.uid}
                    style={styles.chartRow}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate("MemberExpenses", {
                        groupId,
                        groupName,
                        member: m,
                        members,
                      })
                    }
                  >
                    <Text style={styles.chartName} numberOfLines={1}>
                      {m.name}
                    </Text>
                    <View style={styles.chartBarTrack}>
                      <View
                        style={[
                          styles.chartBarFill,
                          {
                            width: barWidth,
                            backgroundColor: m.color,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.chartValue} numberOfLines={1}>
                      ₹{m.paid.toFixed(0)}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: BG },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: CARD_BG,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  backBtn: { padding: 8, flexShrink: 0 },
  headerSpacer: { width: 40, flexShrink: 0 },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: "Poppins_600SemiBold",
    color: TEXT_PRIMARY,
    textAlign: "center",
    marginHorizontal: 8,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  groupHint: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: TEXT_SECONDARY,
    marginBottom: 12,
    textAlign: "center",
  },
  totalCard: {
    backgroundColor: "#0f172a",
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginBottom: 24,
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#94a3b8",
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  totalValue: {
    fontSize: 36,
    fontFamily: "Poppins_700Bold",
    color: "#fff",
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    color: "#64748b",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  chartCard: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 14,
  },
  chartRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  chartName: {
    width: 72,
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: TEXT_PRIMARY,
  },
  chartBarTrack: {
    flex: 1,
    height: 14,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    overflow: "hidden",
  },
  chartBarFill: { height: "100%", borderRadius: 8 },
  chartValue: {
    width: 56,
    textAlign: "right",
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    color: "#0f172a",
  },
  pieWrap: { alignItems: "center", justifyContent: "center" },
  pieDisk: {
    width: PIE_SIZE,
    height: PIE_SIZE,
    borderRadius: PIE_SIZE / 2,
    overflow: "hidden",
    backgroundColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  pieSegment: {
    position: "absolute",
    width: 10,
    height: PIE_R,
    top: PIE_SIZE / 2 - PIE_R,
    left: PIE_SIZE / 2 - 5,
  },
  pieEmpty: {
    width: PIE_SIZE,
    height: PIE_SIZE,
    borderRadius: PIE_SIZE / 2,
    backgroundColor: "#e2e8f0",
  },
  pieHole: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: CARD_BG,
  },
  pieCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  pieCenterLabel: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: TEXT_SECONDARY,
  },
  pieCenterValue: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    color: TEXT_PRIMARY,
  },
  legend: { gap: 8, marginTop: 8 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, fontSize: 13, fontFamily: "Poppins_400Regular", color: TEXT_PRIMARY },
  legendPct: { fontSize: 13, fontFamily: "Poppins_700Bold", color: TEXT_PRIMARY },
  emptyText: {
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    color: TEXT_SECONDARY,
    textAlign: "center",
    paddingVertical: 12,
  },
});

export default GroupSpendingScreen;
