import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { auth } from "../../../firbase";
import {
  getFirestore,
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { playOuchSound, playWowSound } from "../../utils/toastWithSound";
import { formatExpenseDateTime } from "../../utils/date";
import { getUserNetOnExpense, roundMoney } from "../../utils/balances";
import { TEAL, AVATAR_COLORS } from "./HomeScreen.constants";
import styles from "./HomeScreen.styles";

const getColorFromName = (name) => {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
};

const Avatar = ({ name }) => {
  const bgColor = getColorFromName(name);
  return (
    <View style={[styles.avatar, { backgroundColor: bgColor }]}>
      <Text style={[styles.avatarText, { color: "#fff" }]}>{name ? name.charAt(0).toUpperCase() : "?"}</Text>
    </View>
  );
};

const ActivityItem = ({ item }) => {
  const isPositive = item.netAmount >= 0;

  return (
    <View style={styles.activityRow}>
      <Avatar name={item.paidByName} />
      <View style={styles.activityInfo}>
        <Text style={styles.activityName} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.activitySubtitle} numberOfLines={1}>
          {item.paidByName} • {formatExpenseDateTime(item.createdAt)}
        </Text>
      </View>
      <View style={[styles.amountBadge, isPositive ? { backgroundColor: "#ccfbf1" } : { backgroundColor: "#ffe3e3" }]}>
        <Text style={[styles.activityAmount, isPositive ? { color: "#0f766e" } : { color: "#e03131" }]}>
          {isPositive ? "+" : "-"}₹{Math.abs(item.netAmount).toFixed(2)}
        </Text>
      </View>
    </View>
  );
};

const HomeScreen = () => {
  const navigation = useNavigation();
  const [totalBalance, setTotalBalance] = useState(0);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      const fetchDashboardData = async () => {
        setLoading(true);
        try {
          const db = getFirestore();
          const user = auth.currentUser;
          if (!user) return;

          const groupsQuery = query(
            collection(db, "groups"),
            where("members", "array-contains", user.uid)
          );
          const groupsSnapshot = await getDocs(groupsQuery);
          const groupIds = groupsSnapshot.docs.map((d) => d.id);

          let allExpenses = [];
          let netBalance = 0;

          for (const gId of groupIds) {
            const expSnapshot = await getDocs(collection(db, "groups", gId, "expenses"));
            expSnapshot.docs.forEach((d) => {
              const data = d.data();
              const isPayer = data.paidBy === user.uid;
              const isSplit = data.splitAmong?.includes(user.uid);

              if (isPayer || isSplit) {
                const myNetTransaction = getUserNetOnExpense(data, user.uid);
                netBalance += myNetTransaction;

                allExpenses.push({
                  id: d.id,
                  groupId: gId,
                  netAmount: myNetTransaction,
                  ...data,
                });
              }
            });
          }

          allExpenses.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

          setTotalBalance(roundMoney(netBalance));
          setRecentActivities(allExpenses.slice(0, 5));
        } catch (err) {
          console.error("Error fetching home data:", err);
        } finally {
          setLoading(false);
        }
      };

      fetchDashboardData();
    }, [])
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.8} onPress={playOuchSound}>
            <Image
              source={require("../../../assets/header.png")}
              style={{ width: 140, height: 44 }}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.profileBtn} activeOpacity={0.7} onPress={() => { playWowSound(); navigation.navigate("Profile"); }}>
            <Ionicons name="person-circle-outline" size={36} color={TEAL} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
             <ActivityIndicator size="large" color={TEAL} style={{ marginTop: 40 }} />
          ) : (
            <>
              <View style={[styles.balanceCard, totalBalance < 0 && { backgroundColor: "#fee2e2", borderColor: "#fca5a5" }]}>
                <View style={styles.balanceHeader}>
                   <Text style={[styles.balanceLabel, totalBalance < 0 && { color: "#ef4444" }]}>TOTAL BALANCE</Text>
                   <View style={[styles.statusBadge, totalBalance < 0 ? { backgroundColor: "#fecaca" } : { backgroundColor: "rgba(255,255,255,0.15)" }]}>
                      <Text style={[styles.statusText, totalBalance < 0 ? { color: "#b91c1c" } : { color: "#ccfbf1" }]}>
                        {totalBalance === 0 ? "All Good" : totalBalance > 0 ? "Getting Paid" : "In Debt"}
                      </Text>
                   </View>
                </View>
                <Text style={styles.balanceAmount}>
                  <Text style={[styles.balanceCurrency, totalBalance < 0 && { color: "#ef4444" }]}>₹</Text>
                  <Text style={[styles.balanceValue, totalBalance < 0 && { color: "#ef4444" }]}>
                    {Math.abs(totalBalance).toFixed(2)}
                  </Text>
                </Text>
              </View>

              <TouchableOpacity
                 style={styles.settleBtn}
                 activeOpacity={0.85}
                 onPress={() => navigation.navigate("Groups", { screen: "Settle", initial: false })}
              >
                 <Text style={styles.settleBtnText}>💸 SETTLE UP</Text>
                 <View style={styles.settleIconCircle}>
                    <Ionicons name="arrow-forward" size={18} color="#fff" />
                 </View>
              </TouchableOpacity>

              <View style={styles.sectionHeader}>
                 <Text style={styles.sectionTitle}>LATEST ACTIVITY</Text>
              </View>

              {recentActivities.length === 0 ? (
                <View style={[styles.listCard, styles.emptyCard]}>
                   <Ionicons name="receipt-outline" size={48} color="#e5e7eb" />
                   <Text style={styles.emptyText}>No recent activity.</Text>
                </View>
              ) : (
                <View style={styles.listCard}>
                  {recentActivities.map((item) => (
                    <ActivityItem key={item.id} item={item} />
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

export default HomeScreen;
