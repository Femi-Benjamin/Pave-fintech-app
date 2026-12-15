import React, { useState } from "react";
import { friendlyTransactionTitle } from "../utils/transactionReceipt";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Zap,
  Phone,
  Plus,
  Bell,
  Eye,
  EyeOff,
  Landmark,
  ArrowDownLeft,
  RotateCw,
} from "lucide-react";
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import Logo, { BrandText } from "../components/Logo";
import { Badge } from "../components/UI";
import { Screen, fmt, pct } from "../pave-data";
import { useLocalStore } from "../hooks/useLocalStore";
import { Skeleton } from "../components/Skeleton";
import {
  useAllTransactionsQuery,
  useSavingsQuery,
  useWalletBalanceQuery,
} from "../hooks/usePaveApi";
import { useGroupSavingsQuery } from "../hooks/useGroupSavingApi";
import { useNotificationsQuery } from "../hooks/useNotificationsApi";
import type { TransactionRecord } from "../api/transactions";
import type { Saving } from "../api/savings";
import { isGroupSavingMember } from "../api/groupSaving";
import {
  getApiErrorMessage,
  getAuthenticatedUserEmail,
  getAuthenticatedUserId,
} from "../api/auth";

function homeTransaction(record: TransactionRecord, index: number) {
  const kind =
    `${record.transactionType ?? ""} ${record.type ?? ""}`.toLowerCase();
  const type =
    kind.includes("credit") || kind.includes("deposit") ? "credit" : "debit";
  const description =
    `${record.destination ?? ""} ${record.description ?? ""} ${record.type ?? ""}`.toLowerCase();
  const category = description.includes("saving")
    ? "savings"
    : description.includes("bill")
      ? "bills"
      : description.includes("airtime")
        ? "airtime"
        : description.includes("transfer")
          ? "transfer"
          : "wallet";

  return {
    id: record.id ?? record._id ?? record.reference ?? `transaction-${index}`,
    type,
    desc: record.description ?? record.type ?? "Transaction",
    amount: Number(record.amount) || 0,
    date: record.createdAt
      ? new Date(record.createdAt).toLocaleDateString()
      : "",
    category,
  };
}

function getWeeklySpending(transactions: TransactionRecord[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - 6);

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return {
      date,
      key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
      day: date.toLocaleDateString(undefined, { weekday: "short" }),
      amount: 0,
    };
  });
  const amountsByDay = new Map(days.map((day) => [day.key, day]));

  transactions.forEach((transaction) => {
    const status = transaction.status?.toLowerCase();
    if (!status || !["success", "successful", "completed"].includes(status)) {
      return;
    }

    const kind =
      `${transaction.transactionType ?? ""} ${transaction.type ?? ""}`.toLowerCase();
    if (kind.includes("credit") || kind.includes("deposit")) return;

    const createdAt = transaction.createdAt
      ? new Date(transaction.createdAt)
      : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) return;

    const key = `${createdAt.getFullYear()}-${createdAt.getMonth()}-${createdAt.getDate()}`;
    const day = amountsByDay.get(key);
    if (day) day.amount += Number(transaction.amount) || 0;
  });

  return days.map(({ day, amount }) => ({ day, amount }));
}

export function HomeScreen({
  onNav,
  onSelectGroup,
  onSelectSaving,
}: {
  onNav: (s: Screen) => void;
  onSelectGroup: (groupId: string) => void;
  onSelectSaving: (savingId: string) => void;
}) {
  const { authUser } = useLocalStore();
  const unreadNotifications = useNotificationsQuery().data?.unreadCount ?? 0;
  const currentUserId = getAuthenticatedUserId(authUser);
  const userEmail = getAuthenticatedUserEmail(authUser);
  const walletBalanceQuery = useWalletBalanceQuery();
  const savingsQuery = useSavingsQuery();
  const groupSavingsQuery = useGroupSavingsQuery();
  const transactionsQuery = useAllTransactionsQuery();
  const savings = savingsQuery.data?.data.savings ?? [];
  const groupSavings = (groupSavingsQuery.data?.data ?? []).filter((group) =>
    isGroupSavingMember(group, currentUserId, userEmail),
  );
  const transactions =
    transactionsQuery.data?.transactions.map(homeTransaction) ?? [];
  const weeklySpending = getWeeklySpending(
    transactionsQuery.data?.transactions ?? [],
  );
  const hasWeeklySpending = weeklySpending.some((day) => day.amount > 0);
  const walletBalance = walletBalanceQuery.data
    ? Number(walletBalanceQuery.data.balance)
    : null;
  const [balVisible, setBalVisible] = useState(true);
  const firstName =
    authUser?.firstName?.trim() ||
    authUser?.fullName?.trim().split(" ")[0] ||
    "there";

  const handleRefresh = () => {
    void Promise.all([
      walletBalanceQuery.refetch(),
      savingsQuery.refetch(),
      groupSavingsQuery.refetch(),
      transactionsQuery.refetch(),
    ]);
  };

  const quickActions = [
    {
      icon: <Plus size={20} />,
      label: "Fund",
      color: "#7C3AED",
      bg: "#F5F3FF",
      screen: "fund-wallet",
    },
    {
      icon: <Phone size={20} />,
      label: "Airtime",
      color: "#7C3AED",
      bg: "#F5F3FF",
      screen: "airtime",
    },
    {
      icon: <Zap size={20} />,
      label: "Bills",
      color: "#059669",
      bg: "#ECFDF5",
      screen: "bills",
    },
    {
      icon: <ArrowUpRight size={20} />,
      label: "Transfer",
      color: "#3730A3",
      bg: "#EEF2FF",
      screen: "transfer",
      disabled: true,
    },
  ];

  return (
    <div className="flex-1 w-full p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto flex flex-col gap-6">
      {/* Top Welcome Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="lg:hidden">
            <Logo size="sm" showText={false} />
          </div>
          <div>
            <h1
              className="text-2xl sm:text-3xl font-extrabold text-[#0D0F1C]"
              style={{ fontFamily: "var(--font-family-display)" }}
            >
              {`Welcome, ${firstName} 👋`}
            </h1>
            {/* <p className="hidden sm:block text-sm text-[#4B5563]">
              Here's what's happening with your finances today.
            </p> */}
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* <button
            onClick={handleRefresh}
            title="Refresh finances"
            className="hidden sm:flex w-10 h-10 rounded-full bg-white border border-[#E5E7EB] items-center justify-center cursor-pointer shadow-xs hover:bg-[#F9FAFB] text-[#4B5563] hover:text-[#3730A3] transition-colors"
          >
            <RotateCw size={16} />
          </button> */}
          <button
            onClick={() => onNav("notifications")}
            className="relative w-11 h-11 rounded-full bg-white border border-[#D5DAEE] flex items-center justify-center cursor-pointer shadow-sm hover:bg-[#EEF2FF] hover:border-[#A5B4FC] active:scale-95 transition-all duration-200"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={19} className="text-[#1F2937]" />
            {unreadNotifications > 0 && (
              <div className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#B45309] text-white text-[11px] font-bold rounded-full flex items-center justify-center animate-badge-pulse">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </div>
            )}
          </button>
        </div>
      </div>

      {/* Main Grid: 2 columns on lg (8 cols and 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Balance + Quick Actions + Savings + Recent Activity */}
        <div className="lg:col-span-8 flex flex-col gap-6 stagger">
          {/* Wallet Balance Card */}
          <div
            style={{
              background: "linear-gradient(145deg, #1E1B4B 0%, #3730A3 100%)",
            }}
            className="p-6 sm:p-8 rounded-3xl text-white shadow-xl shadow-[#3730A3]/30 relative overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#6366F1]/30 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-[#10B981]/15 blur-3xl"
            />
            <div className="relative flex items-center justify-between mb-2">
              <span className="text-white/90 text-sm font-semibold">
                Total Wallet Balance
              </span>
              <button
                type="button"
                onClick={() => setBalVisible(!balVisible)}
                aria-label={balVisible ? "Hide balance" : "Show balance"}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/90 transition-all hover:bg-white/20 hover:text-white active:scale-90 cursor-pointer"
              >
                {balVisible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div
              className="relative text-white mb-6 tabular-nums"
              style={{
                fontFamily: "var(--font-family-display)",
                fontWeight: 800,
                fontSize: 40,
                letterSpacing: "-0.5px",
              }}
            >
              {walletBalanceQuery.isLoading && balVisible ? (
                <Skeleton dark className="h-10 w-56 rounded-xl" />
              ) : balVisible ? (
                walletBalance === null ? (
                  "Unavailable"
                ) : (
                  fmt(walletBalance)
                )
              ) : (
                "₦ ••••••••"
              )}
            </div>
            {walletBalanceQuery.isError && (
              <p role="alert" className="mb-3 text-xs text-white">
                {getApiErrorMessage(
                  walletBalanceQuery.error,
                  "Unable to load your wallet balance.",
                )}
              </p>
            )}

            <div className="relative flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/25">
              <div className="flex items-center gap-2">
                <Landmark size={16} className="text-white/85" />
                <span className="text-white/90 text-sm">Virtual Account:</span>
                <p className="text-white text-sm font-semibold">
                  View details in Wallet
                </p>
              </div>
              <span className="text-xs text-white bg-white/15 ring-1 ring-inset ring-white/20 px-3 py-1 rounded-full flex items-center gap-1.5">
                Wema Bank • <BrandText variant="light" className="text-[11px]" />
              </span>
            </div>
          </div>

          {/* Quick Actions Grid */}
          <div className="pave-card p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#374151] mb-4">
              Quick Financial Actions
            </div>
            <div className="grid grid-cols-4 gap-3 sm:gap-4">
              {quickActions.map((a) => (
                <button
                  key={a.label}
                  onClick={() => onNav(a.screen as Screen)}
                  disabled={a.disabled}
                  aria-disabled={a.disabled || undefined}
                  className={`group flex flex-col items-center gap-2 p-2 rounded-xl transition-all duration-200 ${
                    a.disabled
                      ? "cursor-not-allowed opacity-60"
                      : "hover:bg-[#F5F6FD] hover:-translate-y-0.5 active:scale-95 cursor-pointer"
                  }`}
                >
                  <div
                    className={`row-chip w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center ring-1 ring-black/5 shadow-sm transition-transform duration-200 ${
                      a.disabled ? "" : "group-hover:scale-110"
                    }`}
                    style={{ background: a.bg, color: a.color }}
                  >
                    {a.icon}
                  </div>
                  <span className="text-sm text-[#1F2937] font-semibold">
                    {a.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Personal Savings Goals */}
          <div className="pave-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3
                  className="text-lg font-bold text-[#0D0F1C]"
                  style={{ fontFamily: "var(--font-family-display)" }}
                >
                  My Savings Goals
                </h3>
                <p className="text-sm text-[#4B5563]">
                  Your personal savings progress
                </p>
              </div>
              <button
                onClick={() => onNav("savings")}
                className="text-sm text-[#3730A3] font-bold hover:underline underline-offset-4 cursor-pointer"
              >
                View all ({savings.length})
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {savings.slice(0, 2).map((saving: Saving) => (
                <button
                  key={saving.id}
                  onClick={() => {
                    onSelectSaving(saving.id);
                    onNav("savings-detail");
                  }}
                  className="pave-card pave-card-interactive !rounded-2xl p-4 text-left cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3 gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm sm:text-base font-bold text-[#0F172A]">
                        {saving.name}
                      </div>
                      <div className="mt-1 text-xs sm:text-sm font-semibold capitalize text-[#475569]">
                        {saving.frequency}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm sm:text-base font-bold text-[#0F172A]">
                        {fmt(Number(saving.totalSaved) || 0)}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#475569]">
                        of {fmt(Number(saving.targetAmount) || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${
                          Number(saving.targetAmount) > 0
                            ? pct(
                                Number(saving.totalSaved),
                                Number(saving.targetAmount),
                              )
                            : 0
                        }%`,
                      }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className="h-full rounded-full bg-[#059669]"
                    />
                  </div>
                  <div className="flex justify-between items-center text-xs sm:text-sm font-semibold text-[#334155]">
                    <span className="font-bold text-[#047857]">
                      {Number(saving.targetAmount) > 0
                        ? pct(
                            Number(saving.totalSaved),
                            Number(saving.targetAmount),
                          )
                        : 0}
                      % saved
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-xs font-bold capitalize">
                      {saving.status ?? "active"}
                    </span>
                  </div>
                </button>
              ))}
              {savingsQuery.isLoading &&
                [1, 2].map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-[#E2E6F3] p-4"
                  >
                    <Skeleton className="mb-3 h-4 w-2/3 rounded-md" />
                    <Skeleton className="mb-4 h-3 w-1/2 rounded-md" />
                    <Skeleton className="h-2 w-full rounded-full" />
                  </div>
                ))}
              {savingsQuery.isError && (
                <p role="alert" className="text-sm text-red-600">
                  {getApiErrorMessage(
                    savingsQuery.error,
                    "Unable to load your savings goals.",
                  )}
                </p>
              )}
              {!savingsQuery.isLoading &&
                !savingsQuery.isError &&
                savings.length === 0 && (
                  <p className="text-sm text-[#4B5563]">
                    You don't have any savings goals yet.
                  </p>
                )}
            </div>
          </div>

          {/* My AJO Groups */}
          <div className="pave-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3
                  className="text-lg font-bold text-[#0D0F1C]"
                  style={{ fontFamily: "var(--font-family-display)" }}
                >
                  My AJO Groups
                </h3>
                <p className="text-sm text-[#4B5563]">
                  Group balances and progress
                </p>
              </div>
              <button
                onClick={() => onNav("group-savings")}
                className="text-sm text-[#3730A3] font-bold hover:underline underline-offset-4 cursor-pointer"
              >
                View all ({groupSavings.length})
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groupSavings.slice(0, 2).map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    onSelectGroup(s.id);
                    onNav("group-saving-detail");
                  }}
                  className="pave-card pave-card-interactive !rounded-2xl p-4 text-left cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF2FF] text-[#3730A3] font-bold text-base border border-[#C7D2FE]">
                        {s.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <div className="text-sm sm:text-base font-bold text-[#0F172A]">
                          {s.name}
                        </div>
                        <div className="text-xs sm:text-sm font-semibold capitalize text-[#475569]">
                          {s.frequency}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm sm:text-base font-bold text-[#0F172A]">
                        {fmt(Number(s.currentBalance) || 0)}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#475569]">
                        of {fmt(Number(s.targetAmount) || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="mb-2 h-2.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${
                          Number(s.targetAmount) > 0
                            ? pct(
                                Number(s.currentBalance),
                                Number(s.targetAmount),
                              )
                            : 0
                        }%`,
                      }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className="h-full rounded-full"
                      style={{ background: "#3730A3" }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-xs sm:text-sm font-semibold text-[#334155]">
                    <span className="font-bold text-[#3730A3]">
                      {Number(s.targetAmount) > 0
                        ? pct(Number(s.currentBalance), Number(s.targetAmount))
                        : 0}
                      % reached
                    </span>
                    <span className="px-2 py-0.5 bg-indigo-50 text-[#3730A3] border border-[#C7D2FE] rounded-md text-xs font-bold capitalize">
                      {s.status ?? "active"}
                    </span>
                  </div>
                </button>
              ))}
              {groupSavingsQuery.isLoading &&
                [1, 2].map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-[#E2E6F3] p-4"
                  >
                    <Skeleton className="h-4 w-2/3 rounded-md mb-3" />
                    <Skeleton className="h-3 w-1/2 rounded-md mb-4" />
                    <Skeleton className="h-2 w-full rounded-full" />
                  </div>
                ))}
              {groupSavingsQuery.isError && (
                <p role="alert" className="text-sm text-red-600">
                  {getApiErrorMessage(
                    groupSavingsQuery.error,
                    "Unable to load your AJO groups.",
                  )}
                </p>
              )}
              {!groupSavingsQuery.isLoading &&
                !groupSavingsQuery.isError &&
                groupSavings.length === 0 && (
                  <p className="text-sm text-[#4B5563]">
                    You haven't joined any AJO groups yet. Join with an
                    invitation code to see your groups here.
                  </p>
                )}
            </div>
          </div>

          {/* Recent Activity List */}
          <div className="pave-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-lg font-bold text-[#0D0F1C]"
                style={{ fontFamily: "var(--font-family-display)" }}
              >
                Recent Transactions
              </h3>
              <button
                onClick={() => onNav("transactions")}
                className="text-sm text-[#3730A3] font-bold hover:underline underline-offset-4 cursor-pointer"
              >
                See all activity
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {transactions.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl flex items-center justify-between bg-[#FAFBFF] border border-[#EDF0FA] hover:bg-[#F1F3FF] hover:border-[#C7D2FE] transition-all duration-200"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${t.type === "credit" ? "bg-[#D1FAE5]" : "bg-[#EEF0F8]"}`}
                    >
                      {t.type === "credit" ? (
                        <ArrowDownLeft size={18} className="text-[#047857]" />
                      ) : (
                        <ArrowUpRight size={18} className="text-[#4B5563]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0D0F1C] line-clamp-2 break-words">
                        {friendlyTransactionTitle(t.desc, t.type === "credit" ? "credit" : "debit")}
                      </div>
                      <div className="text-[13px] text-[#4B5563]">
                        {t.date} • {t.category}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`ml-3 shrink-0 text-sm font-bold tabular-nums ${t.type === "credit" ? "text-[#047857]" : "text-[#0D0F1C]"}`}
                  >
                    {t.type === "credit" ? "+" : "-"}
                    {fmt(t.amount)}
                  </div>
                </div>
              ))}
              {transactionsQuery.isLoading &&
                [1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center gap-3 py-2">
                    <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-2/3 rounded-md mb-2" />
                      <Skeleton className="h-3 w-1/2 rounded-md" />
                    </div>
                    <Skeleton className="h-4 w-16 rounded-md" />
                  </div>
                ))}
              {transactionsQuery.isError && (
                <p role="alert" className="text-sm text-red-600">
                  {getApiErrorMessage(
                    transactionsQuery.error,
                    "Unable to load recent transactions.",
                  )}
                </p>
              )}
              {!transactionsQuery.isLoading &&
                !transactionsQuery.isError &&
                transactions.length === 0 && (
                  <p className="text-sm text-[#4B5563]">
                    No recent transactions.
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols on lg): Spending Chart + Marketplace */}
        <div className="lg:col-span-4 flex flex-col gap-6 stagger">
          {/* Spending Analysis Chart Card */}
          <div className="pave-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="font-bold text-base text-[#0D0F1C]"
                style={{ fontFamily: "var(--font-family-display)" }}
              >
                Weekly Spending
              </h3>
              <Badge color="indigo">Last 7 days</Badge>
            </div>
            {transactionsQuery.isLoading ? (
              <div
                className="flex h-40 items-center justify-center text-sm text-[#4B5563]"
                role="status"
              >
                Loading spending...
              </div>
            ) : transactionsQuery.isError ? (
              <div
                className="flex h-40 items-center justify-center text-center text-sm text-red-600"
                role="alert"
              >
                {getApiErrorMessage(
                  transactionsQuery.error,
                  "Unable to load weekly spending.",
                )}
              </div>
            ) : hasWeeklySpending ? (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={weeklySpending}>
                  <defs>
                    <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3730A3" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#3730A3" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 12, fill: "#4B5563" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) =>
                      `₦${Number(value ?? 0).toLocaleString()}`
                    }
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #E2E6F3",
                      boxShadow: "0 8px 24px rgba(55,48,163,0.14)",
                      fontSize: 13,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#3730A3"
                    strokeWidth={2.5}
                    fill="url(#spendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-40 items-center justify-center text-center text-sm text-[#4B5563]">
                No successful spending in the last 7 days.
              </div>
            )}
          </div>

          {/* Marketplace Promo Card */}
          <div
            className="rounded-2xl p-5 text-white shadow-lg shadow-[#3730A3]/25 transition-transform duration-300 hover:-translate-y-0.5"
            style={{
              background: "linear-gradient(145deg, #3730A3 0%, #1E1B4B 100%)",
            }}
          >
            <div className="text-xs uppercase tracking-wider text-white/90 font-bold mb-1">
              BNPL Marketplace
            </div>
            <div
              className="font-bold text-base mb-2"
              style={{ fontFamily: "var(--font-family-display)" }}
            >
              Secure by paying small small
            </div>
            <p className="text-sm text-white/90 leading-relaxed mb-4">
              Get top electronics, home essentials, and fashion with flexible
              installments.
            </p>
            <button
              onClick={() => onNav("marketplace")}
              className="bg-white text-[#312E81] font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm hover:bg-[#EEF2FF] hover:shadow-md active:scale-95 transition-all duration-200 cursor-pointer"
            >
              Explore Marketplace →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
