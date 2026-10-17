import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  RefreshControl,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import {
  CalendarIcon,
  ClockIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TrashIcon,
  CheckIcon,
  ShieldAlertIcon,
} from "../../components/calendar/CalendarIcons";
import {
  getAvailabilitySlots,
  createAvailabilitySlot,
  updateAvailabilitySlot,
  deleteAvailabilitySlot,
} from "../../services/availability.service";
import { getKycState } from "../../services/kyc.service";
import type { KycState } from "../../types/kyc";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import type {
  DriverAvailabilitySlot,
  AvailabilityStatus,
} from "../../types/availability";

interface PresetShift {
  label: string;
  start: string;
  end: string;
  status: AvailabilityStatus;
}

const PRESET_SHIFTS: PresetShift[] = [
  { label: "Regular Shift (08:00 - 17:00)", start: "08:00", end: "17:00", status: "available" },
  { label: "Morning Shift (06:00 - 14:00)", start: "06:00", end: "14:00", status: "available" },
  { label: "Evening Shift (14:00 - 22:00)", start: "14:00", end: "22:00", status: "available" },
  { label: "Full Day Availability (08:00 - 20:00)", start: "08:00", end: "20:00", status: "available" },
  { label: "Scheduled Leave (Full Day)", start: "00:00", end: "23:59", status: "leave" },
];

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const formatLocalDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function DriverAvailabilityScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  // Current calendar view state
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatLocalDate(today), [today]);
  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth()); // 0-indexed
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    return formatLocalDate(new Date());
  });

  const isPastDate = selectedDateStr < todayStr;

  const [slots, setSlots] = useState<DriverAvailabilitySlot[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSlotId, setEditingSlotId] = useState<number | null>(null);
  const [modalDate, setModalDate] = useState<string>(selectedDateStr);
  const [startTime, setStartTime] = useState<string>("08:00");
  const [endTime, setEndTime] = useState<string>("17:00");
  const [slotStatus, setSlotStatus] = useState<AvailabilityStatus>("available");
  const [slotNotes, setSlotNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [kycState, setKycState] = useState<KycState | null>(null);
  const [isLoadingKyc, setIsLoadingKyc] = useState<boolean>(true);
  const [isRefreshingKyc, setIsRefreshingKyc] = useState<boolean>(false);

  const fetchKyc = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshingKyc(true);
    } else {
      setIsLoadingKyc(true);
    }
    try {
      const res = await getKycState();
      if (res && res.data) {
        setKycState(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch KYC state on availability screen:", err);
    } finally {
      setIsLoadingKyc(false);
      setIsRefreshingKyc(false);
    }
  }, []);

  useEffect(() => {
    fetchKyc();
  }, [fetchKyc]);

  const isVerifiedActive = kycState?.status === "active";

  // Compute month bounds
  const fetchMonthSlots = useCallback(async () => {
    try {
      const startOfMonth = new Date(currentYear, currentMonth, 1);
      const endOfMonth = new Date(currentYear, currentMonth + 1, 0);

      const startStr = startOfMonth.toISOString().split("T")[0];
      const endStr = endOfMonth.toISOString().split("T")[0];

      const data = await getAvailabilitySlots(startStr, endStr);
      setSlots(data || []);
    } catch (err: any) {
      console.warn("Failed to load availability slots:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [currentYear, currentMonth]);

  useEffect(() => {
    if (isVerifiedActive) {
      setIsLoading(true);
      fetchMonthSlots();
    }
  }, [fetchMonthSlots, isVerifiedActive]);

  const onRefresh = useCallback(() => {
    fetchKyc(true);
    if (isVerifiedActive) {
      setIsRefreshing(true);
      fetchMonthSlots();
    }
  }, [fetchKyc, isVerifiedActive, fetchMonthSlots]);

  // Navigate Months
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setSelectedDateStr(formatLocalDate(now));
  };

  // Month Title Formatter
  const monthName = useMemo(() => {
    const d = new Date(currentYear, currentMonth, 1);
    return d.toLocaleString("default", { month: "long", year: "numeric" });
  }, [currentYear, currentMonth]);

  // Calendar Grid Builder
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const days: { day: number; dateStr: string; isCurrentMonth: boolean }[] = [];

    // Leading days from previous month
    const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const prevDate = new Date(currentYear, currentMonth - 1, d);
      days.push({
        day: d,
        dateStr: prevDate.toISOString().split("T")[0],
        isCurrentMonth: false,
      });
    }

    // Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(currentMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      days.push({
        day: d,
        dateStr: `${currentYear}-${mm}-${dd}`,
        isCurrentMonth: true,
      });
    }

    // Trailing days from next month to complete the 7-day row
    const remainder = 7 - (days.length % 7);
    if (remainder < 7) {
      for (let d = 1; d <= remainder; d++) {
        const nextDate = new Date(currentYear, currentMonth + 1, d);
        days.push({
          day: d,
          dateStr: nextDate.toISOString().split("T")[0],
          isCurrentMonth: false,
        });
      }
    }

    return days;
  }, [currentYear, currentMonth]);

  // Slots lookup by date string
  const slotsByDate = useMemo(() => {
    const map = new Map<string, DriverAvailabilitySlot[]>();
    slots.forEach((s) => {
      const d = s.date.split("T")[0];
      const list = map.get(d) || [];
      list.push(s);
      map.set(d, list);
    });
    return map;
  }, [slots]);

  // Selected date slots
  const selectedDateSlots = useMemo(() => {
    return slotsByDate.get(selectedDateStr) || [];
  }, [slotsByDate, selectedDateStr]);

  // Open Add Modal
  const handleOpenAddModal = (dateStr: string = selectedDateStr) => {
    if (dateStr < todayStr) {
      Alert.alert("Past Date", "Schedules cannot be added for past dates.");
      return;
    }
    setEditingSlotId(null);
    setModalDate(dateStr);
    setStartTime("08:00");
    setEndTime("17:00");
    setSlotStatus("available");
    setSlotNotes("");
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (slot: DriverAvailabilitySlot) => {
    const slotDateStr = slot.date.split("T")[0];
    if (slotDateStr < todayStr) {
      Alert.alert("Past Date", "Past shift schedules cannot be modified.");
      return;
    }
    if (slot.status === "booked") {
      Alert.alert(
        "Shift Locked",
        "This shift slot is booked for an active dispatch order and cannot be modified."
      );
      return;
    }
    setEditingSlotId(slot.id);
    setModalDate(slotDateStr);
    setStartTime(slot.start_time.slice(0, 5));
    setEndTime(slot.end_time.slice(0, 5));
    setSlotStatus(slot.status);
    setSlotNotes(slot.notes || "");
    setIsModalOpen(true);
  };

  // Apply Preset
  const handleApplyPreset = (preset: PresetShift) => {
    setStartTime(preset.start);
    setEndTime(preset.end);
    setSlotStatus(preset.status);
  };

  // Save Modal
  const handleSaveSlot = async () => {
    if (modalDate < todayStr) {
      Alert.alert("Invalid Date", "Schedules cannot be added for past dates.");
      return;
    }

    if (!startTime || !endTime) {
      Alert.alert("Time Required", "Please specify both start time and end time (HH:mm).");
      return;
    }

    if (startTime >= endTime) {
      Alert.alert("Invalid Time Range", "End time must be later than start time.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingSlotId) {
        await updateAvailabilitySlot(editingSlotId, {
          date: modalDate,
          start_time: startTime,
          end_time: endTime,
          status: slotStatus,
          notes: slotNotes.trim() || undefined,
        });
        Alert.alert("Shift Updated", "Your shift schedule was updated successfully.");
      } else {
        await createAvailabilitySlot({
          date: modalDate,
          start_time: startTime,
          end_time: endTime,
          status: slotStatus,
          notes: slotNotes.trim() || undefined,
        });
        Alert.alert("Shift Added", "Your availability slot has been scheduled.");
      }
      setIsModalOpen(false);
      await fetchMonthSlots();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || "Failed to save shift slot.";
      Alert.alert("Save Failed", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Slot
  const handleDeleteSlot = (slot: DriverAvailabilitySlot) => {
    const slotDateStr = slot.date.split("T")[0];
    if (slotDateStr < todayStr) {
      Alert.alert("Past Date", "Past shift schedules cannot be removed.");
      return;
    }
    if (slot.status === "booked") {
      Alert.alert("Cannot Delete", "This slot has an assigned dispatch order.");
      return;
    }

    Alert.alert(
      "Remove Schedule Slot",
      `Are you sure you want to remove the ${slot.start_time.slice(0, 5)} - ${slot.end_time.slice(0, 5)} slot on ${slot.date.split("T")[0]}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteAvailabilitySlot(slot.id);
              await fetchMonthSlots();
            } catch (err: any) {
              Alert.alert("Error", err.message || "Could not delete slot");
            }
          },
        },
      ]
    );
  };

  // Status Color Helper
  const getStatusColor = (status: AvailabilityStatus) => {
    switch (status) {
      case "available":
        return {
          bg: isDark ? "rgba(16, 185, 129, 0.16)" : "#ECFDF5",
          border: isDark ? "rgba(16, 185, 129, 0.35)" : "#A7F3D0",
          text: theme.tertiary,
          label: "AVAILABLE",
        };
      case "booked":
        return {
          bg: isDark ? "rgba(2, 132, 199, 0.16)" : "#E0F2FE",
          border: isDark ? "rgba(2, 132, 199, 0.35)" : "#BAE6FD",
          text: theme.secondary,
          label: "BOOKED TRIP",
        };
      case "leave":
        return {
          bg: isDark ? "rgba(217, 119, 6, 0.16)" : "#FEF3C7",
          border: isDark ? "rgba(217, 119, 6, 0.35)" : "#FDE68A",
          text: theme.warning,
          label: "ON LEAVE",
        };
      case "unavailable":
      default:
        return {
          bg: isDark ? "rgba(100, 116, 139, 0.16)" : "#F1F5F9",
          border: isDark ? "rgba(100, 116, 139, 0.35)" : "#CBD5E1",
          text: theme.textSecondary,
          label: "UNAVAILABLE",
        };
    }
  };

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.surface }]}>
      {/* Unified Static Header (Branding & Global Controls) */}
      <AppHeader />

      <ScrollView
        contentContainerStyle={[styles.scrollBody, { backgroundColor: theme.background }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing || isRefreshingKyc}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Page Title Section matching My Trips / HireD standard */}
        <View style={styles.headerRow}>
          <View style={styles.titleWithIcon}>
            <View
              style={[
                styles.titleIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.18)"
                    : "#EEF2FF",
                },
              ]}
            >
              <CalendarIcon color={theme.primary} size={22} />
            </View>
            <View style={styles.titleTextCol}>
              <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
                Availability Calendar
              </Text>
              <Text style={[styles.pageSubtitle, { color: theme.textSecondary }]}>
                {isVerifiedActive
                  ? "Intelligent Dispatch & Shift Slots"
                  : "Verification status and shift eligibility"}
              </Text>
            </View>
          </View>

          {isVerifiedActive && (
            <Pressable
              onPress={handleJumpToToday}
              style={({ pressed }) => [
                styles.todayBtn,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.2)"
                    : "#EEF2FF",
                  borderColor: isDark
                    ? "rgba(129, 140, 248, 0.3)"
                    : "rgba(79, 70, 229, 0.2)",
                  borderWidth: 1,
                },
                pressed && styles.pressed,
              ]}
              hitSlop={6}
            >
              <Text style={[styles.todayBtnText, { color: theme.primary }]}>Today</Text>
            </Pressable>
          )}
        </View>
        {!isVerifiedActive ? (
          <VerificationStatusGate
            pageType="calendar"
            kycState={kycState}
            isLoading={isLoadingKyc}
            onRefresh={() => fetchKyc(true)}
            isRefreshing={isRefreshingKyc}
          />
        ) : (
          <>
            {/* 2. Dispatch Intelligence Banner */}
        <View
          style={[
            styles.dispatchBanner,
            {
              backgroundColor: isDark ? "rgba(79, 70, 229, 0.12)" : "#EEF2FF",
              borderColor: isDark ? "rgba(129, 140, 248, 0.3)" : "rgba(79, 70, 229, 0.25)",
            },
          ]}
        >
          <View style={styles.bannerIconBox}>
            <CalendarIcon color={theme.primary} size={20} />
          </View>
          <View style={styles.bannerTextCol}>
            <Text style={[styles.bannerTitle, { color: theme.textPrimary }]}>
              Automated Fleet Dispatch Engine
            </Text>
            <Text style={[styles.bannerDesc, { color: theme.textSecondary }]}>
              Orders are matched to drivers with active <Text style={{ fontWeight: "700", color: theme.tertiary }}>Available</Text> shifts. Mark planned leave in advance to protect your acceptance rating.
            </Text>
          </View>
        </View>

        {/* 3. Month Selector & Navigation */}
        <View style={[styles.monthCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.monthHeaderRow}>
            <Pressable
              onPress={handlePrevMonth}
              style={({ pressed }) => [styles.arrowBtn, pressed && styles.pressed]}
            >
              <ChevronLeftIcon color={theme.textPrimary} size={22} />
            </Pressable>

            <View style={styles.monthTitleBox}>
              <Text style={[styles.monthTitle, { color: theme.textPrimary }]}>
                {monthName}
              </Text>
            </View>

            <Pressable
              onPress={handleNextMonth}
              style={({ pressed }) => [styles.arrowBtn, pressed && styles.pressed]}
            >
              <ChevronRightIcon color={theme.textPrimary} size={22} />
            </Pressable>
          </View>

          {/* Weekday Names Header */}
          <View style={styles.weekdayRow}>
            {WEEK_DAYS.map((wd, i) => (
              <Text
                key={wd}
                style={[
                  styles.weekdayLabel,
                  { color: i === 0 || i === 6 ? theme.textMuted : theme.textSecondary },
                ]}
              >
                {wd}
              </Text>
            ))}
          </View>

          {/* Calendar Day Matrix */}
          {isLoading && !isRefreshing ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={theme.primary} size="small" />
            </View>
          ) : (
            <View style={styles.calendarGrid}>
              {calendarDays.map((cell, idx) => {
                const isSelected = cell.dateStr === selectedDateStr;
                const isToday = cell.dateStr === todayStr;
                const isPast = cell.dateStr < todayStr;
                const daySlots = slotsByDate.get(cell.dateStr) || [];

                return (
                  <Pressable
                    key={`${cell.dateStr}-${idx}`}
                    onPress={() => setSelectedDateStr(cell.dateStr)}
                    style={[
                      styles.dayCell,
                      isSelected && {
                        backgroundColor: theme.primary,
                        borderRadius: 10,
                      },
                      !isSelected && isToday && {
                        borderColor: theme.primary,
                        borderWidth: 1.5,
                        borderRadius: 10,
                      },
                      !isSelected && !isToday && isPast && {
                        opacity: 0.6,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        {
                          color: isSelected
                            ? "#FFFFFF"
                            : isPast
                            ? theme.textMuted
                            : !cell.isCurrentMonth
                            ? theme.textMuted
                            : theme.textPrimary,
                          fontWeight: isSelected || isToday ? "800" : "500",
                        },
                      ]}
                    >
                      {cell.day}
                    </Text>

                    {/* Dot indicators */}
                    <View style={styles.dotContainer}>
                      {daySlots.slice(0, 3).map((s) => {
                        const col = getStatusColor(s.status).text;
                        return (
                          <View
                            key={s.id}
                            style={[
                              styles.statusDot,
                              { backgroundColor: isSelected ? "#FFFFFF" : col },
                            ]}
                          />
                        );
                      })}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Legend row */}
          <View style={[styles.legendRow, { borderTopColor: theme.border }]}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme.tertiary }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Available</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme.secondary }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Booked</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme.warning }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Leave</Text>
            </View>
          </View>
        </View>

        {/* 4. Selected Date Detail Card */}
        <View
          style={[
            styles.selectedDateCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.selectedDateHeader}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={[styles.selectedDateTitle, { color: theme.textPrimary }]}>
                  {new Date(selectedDateStr + "T00:00:00").toLocaleDateString("default", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </Text>
                {isPastDate && (
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 6,
                      backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#F1F5F9",
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: "600", color: theme.textMuted }}>
                      PAST
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.selectedDateSub, { color: theme.textSecondary }]}>
                {selectedDateSlots.length === 0
                  ? isPastDate
                    ? "No shifts recorded for this date"
                    : "No active shift slots"
                  : `${selectedDateSlots.length} schedule slot(s) assigned`}
              </Text>
            </View>

            {/* Schedule adding option removed for previous days */}
            {!isPastDate && (
              <Pressable
                onPress={() => handleOpenAddModal(selectedDateStr)}
                style={({ pressed }) => [
                  styles.addSlotBtn,
                  { backgroundColor: theme.primary },
                  pressed && styles.pressed,
                ]}
              >
                <PlusIcon color="#FFFFFF" size={16} />
                <Text style={styles.addSlotBtnText}>Add Shift</Text>
              </Pressable>
            )}
          </View>

          {/* Slots List */}
          {selectedDateSlots.length === 0 ? (
            <View
              style={[
                styles.emptySlotBox,
                { backgroundColor: isDark ? "rgba(255, 255, 255, 0.03)" : "#F8FAFC" },
              ]}
            >
              <ClockIcon color={theme.textMuted} size={28} />
              <Text style={[styles.emptySlotTitle, { color: theme.textPrimary }]}>
                {isPastDate ? "No Past Shifts" : "Off Duty for This Date"}
              </Text>
              <Text style={[styles.emptySlotDesc, { color: theme.textSecondary }]}>
                {isPastDate
                  ? "Schedules cannot be added for previous dates."
                  : 'Tap "Add Shift" to declare shift hours and receive order dispatches.'}
              </Text>
            </View>
          ) : (
            <View style={styles.slotsList}>
              {selectedDateSlots.map((slot) => {
                const conf = getStatusColor(slot.status);
                const isBooked = slot.status === "booked";

                return (
                  <View
                    key={slot.id}
                    style={[
                      styles.slotItemCard,
                      {
                        backgroundColor: isDark ? "rgba(255, 255, 255, 0.03)" : "#F8FAFC",
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <View style={styles.slotTopLine}>
                      <View style={styles.timeBadgeRow}>
                        <ClockIcon color={theme.primary} size={16} />
                        <Text style={[styles.slotTimeText, { color: theme.textPrimary }]}>
                          {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: conf.bg, borderColor: conf.border },
                        ]}
                      >
                        <Text style={[styles.statusPillText, { color: conf.text }]}>
                          {conf.label}
                        </Text>
                      </View>
                    </View>

                    {slot.notes ? (
                      <Text style={[styles.slotNotesText, { color: theme.textSecondary }]}>
                        Note: {slot.notes}
                      </Text>
                    ) : null}

                    {/* Actions */}
                    <View style={styles.slotActionsRow}>
                      {!isBooked && !isPastDate && (
                        <Pressable
                          onPress={() => handleOpenEditModal(slot)}
                          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                        >
                          <Text style={[styles.editBtnText, { color: theme.primary }]}>
                            Edit Timing
                          </Text>
                        </Pressable>
                      )}

                      {!isBooked && !isPastDate && (
                        <Pressable
                          onPress={() => handleDeleteSlot(slot)}
                          style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
                        >
                          <TrashIcon color={theme.danger} size={15} />
                          <Text style={[styles.deleteBtnText, { color: theme.danger }]}>
                            Remove
                          </Text>
                        </Pressable>
                      )}

                      {isBooked && (
                        <Text style={[styles.bookedNotice, { color: theme.secondary }]}>
                          Order assigned by dispatch planner (Read-only)
                        </Text>
                      )}

                      {isPastDate && !isBooked && (
                        <Text style={[styles.bookedNotice, { color: theme.textMuted }]}>
                          Past schedule record (Read-only)
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
          </>
        )}
      </ScrollView>

      {/* 5. Add / Edit Shift Modal (strictly for active, verified drivers) */}
      {isVerifiedActive && (
        <Modal
          visible={isModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setIsModalOpen(false)}
        >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                {editingSlotId ? "Edit Shift Slot" : "Schedule Shift Slot"}
              </Text>
              <Pressable
                onPress={() => setIsModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={[styles.modalCloseText, { color: theme.textSecondary }]}>✕</Text>
              </Pressable>
            </View>

            <Text style={[styles.modalDateIndicator, { color: theme.textSecondary }]}>
              Date: <Text style={{ fontWeight: "700", color: theme.textPrimary }}>{modalDate}</Text>
            </Text>

            {/* Quick Presets */}
            <Text style={[styles.inputLabel, { color: theme.textPrimary, marginTop: 12 }]}>
              Quick Presets
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetsRow}>
              {PRESET_SHIFTS.map((p, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => handleApplyPreset(p)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    {
                      backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F1F5F9",
                      borderColor: theme.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.presetChipText, { color: theme.textPrimary }]}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Start and End Times */}
            <View style={styles.timeInputsRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[styles.inputLabel, { color: theme.textPrimary }]}>
                  Start Time (HH:mm)
                </Text>
                <TextInput
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="08:00"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F8FAFC",
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[styles.inputLabel, { color: theme.textPrimary }]}>
                  End Time (HH:mm)
                </Text>
                <TextInput
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="17:00"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F8FAFC",
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
              </View>
            </View>

            {/* Status Selector */}
            <Text style={[styles.inputLabel, { color: theme.textPrimary, marginTop: 12 }]}>
              Availability Status
            </Text>
            <View style={styles.statusChipsRow}>
              {(["available", "leave", "unavailable"] as AvailabilityStatus[]).map((st) => {
                const isChosen = slotStatus === st;
                const conf = getStatusColor(st);
                return (
                  <Pressable
                    key={st}
                    onPress={() => setSlotStatus(st)}
                    style={[
                      styles.statusToggleChip,
                      {
                        backgroundColor: isChosen ? conf.bg : "transparent",
                        borderColor: isChosen ? conf.text : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusToggleText,
                        { color: isChosen ? conf.text : theme.textSecondary },
                      ]}
                    >
                      {conf.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Notes */}
            <Text style={[styles.inputLabel, { color: theme.textPrimary, marginTop: 12 }]}>
              Remarks / Notes (Optional)
            </Text>
            <TextInput
              value={slotNotes}
              onChangeText={setSlotNotes}
              placeholder="e.g. Regular Kochi-Alappuzha corridor shift"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.textInput,
                {
                  backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F8FAFC",
                  borderColor: theme.border,
                  color: theme.textPrimary,
                  height: 60,
                  textAlignVertical: "top",
                },
              ]}
              multiline
            />

            {/* Save Button */}
            <Pressable
              onPress={handleSaveSlot}
              disabled={isSubmitting}
              style={({ pressed }) => [
                styles.modalSubmitBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
                isSubmitting && { opacity: 0.6 },
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.modalSubmitBtnText}>
                  {editingSlotId ? "Update Schedule" : "Confirm Shift Slot"}
                </Text>
              )}
            </Pressable>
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  titleWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  titleIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  titleTextCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  todayBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.7,
  },
  scrollBody: {
    padding: 16,
    paddingBottom: 48,
  },

  // Banner
  dispatchBanner: {
    flexDirection: "row",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    alignItems: "flex-start",
  },
  bannerIconBox: {
    marginRight: 10,
    marginTop: 2,
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  bannerDesc: {
    fontSize: 12,
    lineHeight: 17,
  },

  // Month Card
  monthCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  monthHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  monthTitleBox: {
    alignItems: "center",
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  weekdayRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingBottom: 8,
  },
  weekdayLabel: {
    width: 36,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
  },
  loadingBox: {
    height: 200,
    justifyContent: "center",
    alignItems: "center",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
  },
  dayCell: {
    width: "14%",
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 2,
  },
  dayNumber: {
    fontSize: 13,
  },
  dotContainer: {
    flexDirection: "row",
    gap: 3,
    marginTop: 3,
    height: 5,
    alignItems: "center",
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },

  // Legend
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontWeight: "600",
  },

  // Selected Date Card
  selectedDateCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  selectedDateHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  selectedDateTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  selectedDateSub: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  addSlotBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addSlotBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  // Empty Slot
  emptySlotBox: {
    padding: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  emptySlotTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 4,
  },
  emptySlotDesc: {
    fontSize: 12,
    textAlign: "center",
  },

  // Slots List
  slotsList: {
    gap: 10,
  },
  slotItemCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  slotTopLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timeBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  slotTimeText: {
    fontSize: 14,
    fontWeight: "700",
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  slotNotesText: {
    fontSize: 12,
    marginTop: 6,
    fontStyle: "italic",
  },
  slotActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(100, 116, 139, 0.2)",
  },
  editBtn: {},
  editBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  deleteBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  bookedNotice: {
    fontSize: 11,
    fontWeight: "600",
  },

  // Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalDateIndicator: {
    fontSize: 13,
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  presetsRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: "600",
  },
  timeInputsRow: {
    flexDirection: "row",
  },
  textInput: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  statusChipsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statusToggleChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  statusToggleText: {
    fontSize: 11,
    fontWeight: "700",
  },
  modalSubmitBtn: {
    height: 46,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
  },
  modalSubmitBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
