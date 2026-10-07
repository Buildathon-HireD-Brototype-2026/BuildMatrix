import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  SafeAreaView,
  Pressable,
  Platform,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";

export default function WalletScreen() {
  const { theme, isDark } = useTheme();

  const mockTransactions = [
    {
      id: "#TXN-9021",
      title: "Trip Payout • #TRP-4089",
      date: "Yesterday, 06:30 PM",
      amount: "+₹1,800",
      type: "credit",
    },
    {
      id: "#TXN-9018",
      title: "Fastag Toll Reimbursement",
      date: "Oct 5, 02:10 PM",
      amount: "+₹320",
      type: "credit",
    },
    {
      id: "#TXN-8995",
      title: "Bank Payout to HDFC A/C ••4012",
      date: "Oct 3, 09:00 AM",
      amount: "-₹5,000",
      type: "debit",
    },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Driver Wallet
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Available earnings and payout transactions
          </Text>
        </View>

        {/* Balance Highlight Card */}
        <View
          style={[
            styles.balanceCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <Text style={[styles.balanceCaption, { color: theme.textSecondary }]}>
            AVAILABLE BALANCE
          </Text>
          <Text style={[styles.balanceAmount, { color: theme.textPrimary }]}>
            ₹12,450
          </Text>

          <View style={styles.balanceActionRow}>
            <Pressable
              style={[
                styles.withdrawBtn,
                { backgroundColor: theme.primary },
              ]}
            >
              <Text style={[styles.withdrawBtnText, { color: theme.onPrimary }]}>
                Request Payout
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Recent Transactions List */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Recent Transactions
          </Text>
        </View>

        <View
          style={[
            styles.historyCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {mockTransactions.map((tx, index) => {
            const isLast = index === mockTransactions.length - 1;
            const isCredit = tx.type === "credit";

            return (
              <View
                key={tx.id}
                style={[
                  styles.txRow,
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.txIconBox,
                    {
                      backgroundColor: isCredit
                        ? isDark
                          ? "rgba(81, 223, 142, 0.15)"
                          : theme.tertiaryContainer
                        : isDark
                        ? "rgba(255, 180, 171, 0.15)"
                        : theme.errorLight,
                    },
                  ]}
                >
                  <Text style={styles.txIconEmoji}>
                    {isCredit ? "↓" : "↑"}
                  </Text>
                </View>

                <View style={styles.txDetails}>
                  <Text style={[styles.txTitle, { color: theme.textPrimary }]}>
                    {tx.title}
                  </Text>
                  <Text style={[styles.txDate, { color: theme.textSecondary }]}>
                    {tx.date}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.txAmount,
                    {
                      color: isCredit ? theme.tertiary : theme.error,
                    },
                  ]}
                >
                  {tx.amount}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 16,
    paddingBottom: 40,
  },
  headerRow: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  balanceCard: {
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    marginBottom: 26,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  balanceCaption: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  balanceAmount: {
    fontSize: 34,
    fontWeight: "900",
    marginBottom: 18,
  },
  balanceActionRow: {
    flexDirection: "row",
  },
  withdrawBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  withdrawBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  historyCard: {
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  txIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  txIconEmoji: {
    fontSize: 18,
    fontWeight: "800",
  },
  txDetails: {
    flex: 1,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  txDate: {
    fontSize: 12,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: "800",
  },
});