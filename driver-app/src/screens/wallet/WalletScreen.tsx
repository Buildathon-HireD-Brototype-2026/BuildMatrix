import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
  Alert,
  Modal,
  Image,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { EarningsIcon } from "../../components/common/DashboardIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { useKycStore } from "../../store/kyc.store";
import type { KycState } from "../../types/kyc";
import {
  getDriverWallet,
  getDriverExpenses,
  DriverWalletData,
  DriverExpenseItem,
  DriverExpenseSummary,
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

  // Dedicated Route Expenses & Claims State
  const [expensesData, setExpensesData] = useState<{
    summary: DriverExpenseSummary;
    items: DriverExpenseItem[];
  } | null>(null);
  const [isExpensesLoading, setIsExpensesLoading] = useState<boolean>(false);
  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState<string | null>(null);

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

  const fetchExpenses = useCallback(async () => {
    try {
      setIsExpensesLoading(true);
      const res = await getDriverExpenses();
      if (res && res.data) {
        setExpensesData(res.data);
      }
    } catch (err: any) {
      console.warn("Could not load driver expenses data:", err?.message);
    } finally {
      setIsExpensesLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchKycState(true), fetchWallet(), fetchExpenses()]);
    setIsRefreshing(false);
  };

  useEffect(() => {
    fetchKycState();
    fetchWallet();
    fetchExpenses();
  }, [fetchKycState, fetchWallet, fetchExpenses]);

  const isVerifiedActive = kycState?.status === "active";

  const getExpenseIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case "toll":
        return "🛣️";
      case "fuel":
        return "⛽";
      case "parking":
        return "🅿️";
      default:
        return "📦";
    }
  };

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

        {/* Verification Lifecycle Gate */}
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

            {/* Dedicated Route Expenses & Claims Card */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                  Route Expenses & Claims
                </Text>
                <View
                  style={[
                    styles.claimsCountBadge,
                    {
                      backgroundColor: isDark
                        ? "rgba(59, 130, 246, 0.16)"
                        : "#EFF6FF",
                    },
                  ]}
                >
                  <Text style={[styles.claimsCountText, { color: theme.primary }]}>
                    {expensesData?.summary?.count || 0} Claims
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.claimsCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  shadowColor: isDark ? "#000000" : "#0F172A",
                },
              ]}
            >
              {/* Summary Metrics Row */}
              <View
                style={[
                  styles.claimsMetricsRow,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.02)"
                      : "rgba(248, 250, 252, 0.8)",
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <View style={styles.claimMetricBox}>
                  <Text
                    style={[styles.claimMetricLabel, { color: theme.textSecondary }]}
                  >
                    CLAIMED
                  </Text>
                  <Text
                    style={[styles.claimMetricVal, { color: theme.textPrimary }]}
                  >
                    {formatIndianCurrency(
                      Number(expensesData?.summary?.total_expenses || 0)
                    )}
                  </Text>
                </View>

                <View
                  style={[styles.claimMetricDivider, { backgroundColor: theme.border }]}
                />

                <View style={styles.claimMetricBox}>
                  <Text
                    style={[
                      styles.claimMetricLabel,
                      { color: isDark ? "#34D399" : "#059669" },
                    ]}
                  >
                    REIMBURSED
                  </Text>
                  <Text
                    style={[
                      styles.claimMetricVal,
                      { color: isDark ? "#34D399" : "#059669" },
                    ]}
                  >
                    {formatIndianCurrency(
                      Number(expensesData?.summary?.total_reimbursed || 0)
                    )}
                  </Text>
                </View>

                <View
                  style={[styles.claimMetricDivider, { backgroundColor: theme.border }]}
                />

                <View style={styles.claimMetricBox}>
                  <Text
                    style={[
                      styles.claimMetricLabel,
                      { color: isDark ? "#FBBF24" : "#D97706" },
                    ]}
                  >
                    PENDING
                  </Text>
                  <Text
                    style={[
                      styles.claimMetricVal,
                      { color: isDark ? "#FBBF24" : "#D97706" },
                    ]}
                  >
                    {formatIndianCurrency(
                      Number(expensesData?.summary?.total_pending || 0)
                    )}
                  </Text>
                </View>
              </View>

              {/* Claims Items List */}
              {!expensesData?.items || expensesData.items.length === 0 ? (
                <View style={styles.emptyClaimsContainer}>
                  <Text
                    style={[styles.emptyClaimsTitle, { color: theme.textPrimary }]}
                  >
                    No Route Expenses Logged
                  </Text>
                  <Text
                    style={[styles.emptyClaimsDesc, { color: theme.textSecondary }]}
                  >
                    Toll, fuel, and parking expenses logged during your trips will
                    appear here and are reimbursed directly to this wallet.
                  </Text>
                </View>
              ) : (
                expensesData.items.map((exp, index) => {
                  const isLast = index === expensesData.items.length - 1;
                  const isReimbursed = exp.status === "reimbursed";
                  const formattedDate = exp.created_at
                    ? new Date(exp.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Recent";

                  return (
                    <View
                      key={String(exp.id || index)}
                      style={[
                        styles.claimItemRow,
                        !isLast && {
                          borderBottomWidth: 1,
                          borderBottomColor: theme.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.claimIconBox,
                          {
                            backgroundColor: isReimbursed
                              ? isDark
                                ? "rgba(5, 150, 105, 0.16)"
                                : "#ECFDF5"
                              : isDark
                              ? "rgba(245, 158, 11, 0.16)"
                              : "#FFFBEB",
                          },
                        ]}
                      >
                        <Text style={styles.claimIconEmoji}>
                          {getExpenseIcon(exp.expense_type)}
                        </Text>
                      </View>

                      <View style={styles.claimItemContent}>
                        <View style={styles.claimHeaderLine}>
                          <Text
                            style={[
                              styles.claimCategoryTitle,
                              { color: theme.textPrimary },
                            ]}
                          >
                            {exp.expense_type.toUpperCase()}
                          </Text>
                          <Text
                            style={[
                              styles.claimAmountText,
                              { color: theme.textPrimary },
                            ]}
                          >
                            {formatIndianCurrency(Number(exp.amount))}
                          </Text>
                        </View>

                        <Text style={[styles.claimTripText, { color: theme.primary }]}>
                          Trip #{exp.trip_number || exp.trip_id}
                        </Text>

                        {exp.description ? (
                          <Text
                            style={[
                              styles.claimDescriptionText,
                              { color: theme.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            "{exp.description}"
                          </Text>
                        ) : null}

                        <View style={styles.claimFooterLine}>
                          <Text
                            style={[
                              styles.claimDateText,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {formattedDate}
                          </Text>

                          <View style={styles.claimBadgesContainer}>
                            {exp.receipt_url ? (
                              <Pressable
                                onPress={() =>
                                  setSelectedReceiptUrl(exp.receipt_url || null)
                                }
                                style={[
                                  styles.receiptPreviewBtn,
                                  { borderColor: theme.border },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.receiptPreviewText,
                                    { color: theme.primary },
                                  ]}
                                >
                                  View Bill 📄
                                </Text>
                              </Pressable>
                            ) : null}

                            <View
                              style={[
                                styles.claimStatusPill,
                                {
                                  backgroundColor: isReimbursed
                                    ? isDark
                                      ? "rgba(5, 150, 105, 0.18)"
                                      : "#ECFDF5"
                                    : isDark
                                    ? "rgba(245, 158, 11, 0.18)"
                                    : "#FFFBEB",
                                  borderColor: isReimbursed
                                    ? isDark
                                      ? "rgba(5, 150, 105, 0.3)"
                                      : "#A7F3D0"
                                    : isDark
                                    ? "rgba(245, 158, 11, 0.3)"
                                    : "#FDE68A",
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.claimStatusLabel,
                                  {
                                    color: isReimbursed
                                      ? isDark
                                        ? "#34D399"
                                        : "#059669"
                                      : isDark
                                      ? "#FBBF24"
                                      : "#D97706",
                                  },
                                ]}
                              >
                                {isReimbursed
                                  ? "✓ Credited to Wallet"
                                  : "⏳ Pending Review"}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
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
              {!walletData?.transactions ||
              walletData.transactions.length === 0 ? (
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
                    Earnings, trip shares, and approved route reimbursements are
                    credited directly to this wallet.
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
                          {tx.description
                            ? tx.description
                            : tx.trip_number
                            ? `Trip Payout • #${tx.trip_number}`
                            : `Transaction #${tx.id}`}
                        </Text>
                        <Text
                          style={[styles.txDate, { color: theme.textSecondary }]}
                        >
                          {formattedDate} • Bal:{" "}
                          {formatIndianCurrency(Number(tx.balance_after || 0))}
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

      {/* Receipt Document Viewer Modal */}
      {selectedReceiptUrl && (
        <Modal
          visible={Boolean(selectedReceiptUrl)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedReceiptUrl(null)}
        >
          <View style={styles.modalBackdrop}>
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View
                style={[
                  styles.modalHeader,
                  { borderBottomColor: theme.border },
                ]}
              >
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  Receipt Document Proof
                </Text>
                <Pressable
                  onPress={() => setSelectedReceiptUrl(null)}
                  style={styles.modalCloseBtn}
                >
                  <Text
                    style={[styles.modalCloseText, { color: theme.textSecondary }]}
                  >
                    ✕
                  </Text>
                </Pressable>
              </View>

              <View style={styles.modalImageContainer}>
                <Image
                  source={{ uri: selectedReceiptUrl }}
                  style={styles.modalImage}
                  resizeMode="contain"
                />
              </View>

              <View
                style={[styles.modalFooter, { borderTopColor: theme.border }]}
              >
                <Pressable
                  onPress={() => setSelectedReceiptUrl(null)}
                  style={[
                    styles.modalDoneBtn,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    style={[styles.modalDoneText, { color: theme.onPrimary }]}
                  >
                    Close Preview
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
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
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  claimsCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  claimsCountText: {
    fontSize: 12,
    fontWeight: "700",
  },

  claimsCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 24,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  claimsMetricsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  claimMetricBox: {
    flex: 1,
    alignItems: "center",
  },
  claimMetricLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  claimMetricVal: {
    fontSize: 14,
    fontWeight: "800",
  },
  claimMetricDivider: {
    width: 1,
    height: 26,
  },

  emptyClaimsContainer: {
    padding: 24,
    alignItems: "center",
  },
  emptyClaimsTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  emptyClaimsDesc: {
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },

  claimItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
  },
  claimIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  claimIconEmoji: {
    fontSize: 18,
  },
  claimItemContent: {
    flex: 1,
  },
  claimHeaderLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  claimCategoryTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  claimAmountText: {
    fontSize: 15,
    fontWeight: "800",
  },
  claimTripText: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 1,
  },
  claimDescriptionText: {
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 2,
  },
  claimFooterLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  claimDateText: {
    fontSize: 11,
  },
  claimBadgesContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  receiptPreviewBtn: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  receiptPreviewText: {
    fontSize: 11,
    fontWeight: "600",
  },
  claimStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  claimStatusLabel: {
    fontSize: 11,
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

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxHeight: "80%",
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalImageContainer: {
    height: 320,
    backgroundColor: "rgba(0,0,0,0.05)",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  modalImage: {
    width: "100%",
    height: "100%",
  },
  modalFooter: {
    padding: 14,
    borderTopWidth: 1,
  },
  modalDoneBtn: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDoneText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
