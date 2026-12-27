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
import { getFirestore, collection, getDocs, orderBy, query } from "firebase/firestore";
import { isSettlement } from "../../utils/balances";
import { formatExpenseDateTime } from "../../utils/date";

const TEAL = "#1a9f8f";
const BG = "#f5f7fa";
const CARD_BG = "#fff";
const TEXT_PRIMARY = "#1a1a1a";
const TEXT_SECONDARY = "#6b7280";

const cardShadow = Platform.select({
  ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 8 },
  android: { elevation: 2 },
});

const MemberExpensesScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { groupId, groupName, member, members } = route.params;

  const [loading, setLoading] = useState(true);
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
        } catch (err) {
          console.error("Error loading member expenses:", err);
        } finally {
          setLoading(false);
        }
      };
      load();
    }, [groupId])
  );

  const regularExpenses = expenses.filter((e) => !isSettlement(e));
  const memberExpenses = regularExpenses.filter((e) => e.paidBy === member.uid);

  const paidTotal = memberExpenses.reduce(
    (sum, e) => sum + (parseFloat(e.amount) || 0),
    0
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={TEXT_PRIMARY} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {member.name}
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

          <View style={[styles.summaryCard, cardShadow]}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Paid</Text>
                <Text style={styles.summaryValue}>₹{paidTotal.toFixed(2)}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>EXPENSES ({memberExpenses.length})</Text>

          {memberExpenses.length === 0 ? (
            <View style={[styles.itemCard, styles.emptyCard]}>
              <Ionicons name="receipt-outline" size={48} color="#e2e8f0" />
              <Text style={styles.emptyText}>No payments by this member</Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {memberExpenses.map((exp) => (
                  <TouchableOpacity
                    key={exp.id}
                    style={styles.itemCard}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate("ExpenseDetail", {
                        groupId,
                        members,
                        expenseId: exp.id,
                      })
                    }
                  >
                    <View style={styles.expenseIcon}>
                      <Ionicons name="arrow-up-outline" size={20} color="#0f766e" />
                    </View>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {exp.title}
                      </Text>
                      <Text style={styles.itemMeta} numberOfLines={1}>
                        Paid by them
                        {exp.category ? ` · ${exp.category}` : ""}
                      </Text>
                      {!!formatExpenseDateTime(exp.createdAt) && (
                        <Text style={styles.itemMeta}>
                          {formatExpenseDateTime(exp.createdAt)}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.expenseAmount}>
                      ₹{parseFloat(exp.amount).toFixed(2)}
                    </Text>
                  </TouchableOpacity>
              ))}
            </View>
          )}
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
  summaryCard: {
    backgroundColor: "#0f172a",
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
  },
  summaryRow: { flexDirection: "row" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryLabel: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    color: "#94a3b8",
    letterSpacing: 1,
    marginBottom: 6,
  },
  summaryValue: {
    fontSize: 22,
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
  listCard: { gap: 12 },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    ...cardShadow,
  },
  emptyCard: {
    flexDirection: "column",
    paddingVertical: 40,
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Poppins_400Regular",
    color: "#64748b",
    marginTop: 12,
    textAlign: "center",
  },
  expenseIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  itemInfo: { flex: 1, minWidth: 0, marginRight: 10 },
  itemName: { fontSize: 16, fontFamily: "Poppins_700Bold", color: "#0f172a" },
  itemMeta: { fontSize: 13, fontFamily: "Poppins_400Regular", color: "#64748b", marginTop: 2 },
  expenseAmount: { fontSize: 16, fontFamily: "Poppins_700Bold", color: "#0f172a" },
});

export default MemberExpensesScreen;
