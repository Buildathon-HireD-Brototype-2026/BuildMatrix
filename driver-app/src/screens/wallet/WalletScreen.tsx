import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
  Alert,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { EarningsIcon } from "../../components/common/DashboardIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { useKycStore } from "../../store/kyc.store";
import type { KycState } from "../../types/kyc";
import {
  getDriverWallet,
  DriverWalletData,
  WalletTransactionItem,
} from "../../services/wallet.service";
import { formatIndianCurrency } from "../../utils/indianFormatters";

export default function WalletScreen() {
  const { theme, isDark } = useTheme();

  const kycState = useKycStore((state) => state.kycState);
  const fetchKycState = useKycStore((state) => state.fetchKycState);
  const isLoading = useKycStore((state) => state.isLoading);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [walletData, setWalletData] = useState<DriverWalletData | null>(null);
  const [isWalletLoading, setIsWalletLoading] = useState<boolean>(false);

  const fetchWallet = useCallback(async () => {
    try {
      setIsWalletLoading(true);
      const res = await getDriverWallet();
      if (res && res.data) {
        setWalletData(res.data);
      }
    } catch (err: any) {
      console.warn("Could not load driver wallet data:", err?.message);
    } finally {
      setIsWalletLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchKycState(true), fetchWallet()]);
    setIsRefreshing(false);
  };

  useEffect(() => {
    fetchKycState();
    fetchWallet();
  }, [fetchKycState, fetchWallet]);

  const isVerifiedActive = kycState?.status === "active";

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
            onRefresh={handleRefresh}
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
            onRefresh={() => fetchKycState(true)}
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
                AVAILABLE EARNINGS BALANCE
              </Text>
              <Text style={[styles.balanceAmount, { color: theme.textPrimary }]}>
                {formatIndianCurrency(Number(walletData?.wallet?.balance || 0))}
              </Text>

              <View style={styles.balanceActionRow}>
                <Pressable
                  onPress={() => {
                    const bal = Number(walletData?.wallet?.balance || 0);
                    if (bal <= 0) {
                      Alert.alert(
                        "No Balance Available",
                        "You do not currently have any available earnings to withdraw. Complete assigned trips to earn payouts!"
                      );
                      return;
                    }
                    Alert.alert(
                      "Payout Request Initiated",
                      `A withdrawal request for ${formatIndianCurrency(bal)} has been submitted. Transfer to your registered bank account will process within 24-48 hours.`
                    );
                  }}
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
                Recent Transactions ({walletData?.transactions?.length || 0})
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
              {(!walletData?.transactions || walletData.transactions.length === 0) ? (
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "600",
                      color: theme.textPrimary,
                      marginBottom: 4,
                    }}
                  >
                    No Transactions Yet
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: theme.textSecondary,
                      textAlign: "center",
                      lineHeight: 18,
                    }}
                  >
                    Earnings and payout share from completed trips are credited directly to this wallet.
                  </Text>
                </View>
              ) : (
                walletData.transactions.map((tx, index) => {
                  const isLast = index === walletData.transactions.length - 1;
                  const isCredit = tx.transaction_type === "credit";
                  const formattedDate = tx.created_at
                    ? new Date(tx.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Recent";

                  return (
                    <View
                      key={String(tx.id || index)}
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
                        <Text
                          style={[styles.txTitle, { color: theme.textPrimary }]}
                          numberOfLines={1}
                        >
                          {tx.trip_number
                            ? `Trip Payout • #${tx.trip_number}`
                            : (tx.description || `Transaction #${tx.id}`)}
                        </Text>
                        <Text style={[styles.txDate, { color: theme.textSecondary }]}>
                          {formattedDate} • Bal: {formatIndianCurrency(Number(tx.balance_after || 0))}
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
                        {isCredit ? "+" : "-"}
                        {formatIndianCurrency(Number(tx.amount || 0))}
                      </Text>
                    </View>
                  );
                })
              )}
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