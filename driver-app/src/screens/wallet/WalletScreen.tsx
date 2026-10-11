import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { EarningsIcon } from "../../components/common/DashboardIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { getKycState } from "../../services/kyc.service";
import type { KycState } from "../../types/kyc";

export default function WalletScreen() {
  const { theme, isDark } = useTheme();

  const [kycState, setKycState] = useState<KycState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const fetchKyc = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    try {
      const res = await getKycState();
      if (res && res.data) {
        setKycState(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch KYC state on wallet screen:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchKyc();
  }, [fetchKyc]);

  const isVerifiedActive = kycState?.status === "active";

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
    <View style={[styles.safeArea, { backgroundColor: theme.surface }]}>
      {/* Unified Static Header (Branding & Global Controls) */}
      <AppHeader />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: theme.background },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchKyc(true)}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Page Title Section */}
        <View style={styles.headerRow}>
          <View style={styles.titleWithIcon}>
            <View
              style={[
                styles.titleIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(5, 150, 105, 0.18)"
                    : "#ECFDF5",
                },
              ]}
            >
              <EarningsIcon color={theme.tertiary} size={20} />
            </View>
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Driver Wallet
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {isVerifiedActive
                  ? "Available earnings and payout transactions"
                  : "Verification status and payout eligibility"}
              </Text>
            </View>
          </View>
        </View>

        {/* Verification Lifecycle Gate:
            Drivers in onboarding, under review, or unverified status ONLY see their current verification status */}
        {!isVerifiedActive ? (
          <VerificationStatusGate
            pageType="wallet"
            kycState={kycState}
            isLoading={isLoading}
            onRefresh={() => fetchKyc(true)}
            isRefreshing={isRefreshing}
          />
        ) : (
          <>
            {/* Balance Highlight Card (strictly shown after verification approval) */}
            <View
              style={[
                styles.balanceCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  shadowColor: isDark ? "#000000" : "#0F172A",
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
                  style={({ pressed }) => [
                    styles.withdrawBtn,
                    { backgroundColor: theme.primary },
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={[styles.withdrawBtnText, { color: theme.onPrimary }]}>
                    Request Payout
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Recent Transactions List (strictly shown after verification approval) */}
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
                  shadowColor: isDark ? "#000000" : "#0F172A",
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
                              ? "rgba(5, 150, 105, 0.16)"
                              : "#ECFDF5"
                            : isDark
                            ? "rgba(220, 38, 38, 0.16)"
                            : theme.errorLight,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.txIconSymbol,
                          { color: isCredit ? theme.tertiary : theme.error },
                        ]}
                      >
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
                          color: isCredit ? theme.tertiary : theme.textPrimary,
                        },
                      ]}
                    >
                      {tx.amount}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },

  headerRow: {
    marginBottom: 20,
  },
  titleWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  titleIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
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
    marginBottom: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  balanceCaption: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  balanceAmount: {
    fontSize: 34,
    fontWeight: "900",
    marginVertical: 8,
    letterSpacing: -0.5,
  },
  balanceActionRow: {
    marginTop: 10,
  },
  withdrawBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPressed: {
    opacity: 0.88,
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
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  txIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  txIconSymbol: {
    fontSize: 18,
    fontWeight: "800",
  },
  txDetails: {
    flex: 1,
  },
  txTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 2,
  },
  txDate: {
    fontSize: 12,
  },
  txAmount: {
    fontSize: 16,
    fontWeight: "800",
  },
});