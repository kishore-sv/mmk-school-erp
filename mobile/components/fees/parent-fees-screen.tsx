import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { useScrollBottomPadding } from "../../lib/use-scroll-bottom-padding"
import { formatInr } from "../../lib/money"
import { FeeReceiptSheet } from "./fee-receipt-sheet"
import {
  fetchPortalFeeObligations,
  fetchPortalFeePayments,
  type PortalFeeObligation,
  type PortalFeePaymentRow,
} from "../../services/portal/fees-api"
import type { ApiFailure } from "../../services/api/api-error"
import { ScreenHeader } from "../navigation/screen-header"
import { PrimaryButton } from "../ui/primary-button"
import { ScreenState } from "../states/screen-state"

function installmentStatusLabel(status: string): string {
  if (status === "paid") return "Paid"
  if (status === "partially_paid") return "Partial"
  if (status === "waived") return "Waived"
  if (status === "overdue") return "Overdue"
  return "Due"
}

function assignmentStatusLabel(obligation: PortalFeeObligation): string {
  if (obligation.paymentStatus === "paid") return "Paid"
  if (obligation.paymentStatus === "waived") return "Waived"
  if (obligation.paymentStatus === "partially_paid") return "Partially paid"
  return "Unpaid"
}

function paymentMethodLabel(row: PortalFeePaymentRow): string {
  const base = row.paymentMethod.replaceAll("_", " ")
  return row.provider ? `${base} (${row.provider})` : base
}

function openPayFeesOnWeb() {
  router.push("/modals/fee-payment")
}

function ObligationCard({ obligation }: { obligation: PortalFeeObligation }) {
  const today = new Date().toISOString().slice(0, 10)
  const statusLabel = assignmentStatusLabel(obligation)
  return (
    <View className="mb-4 rounded-xl border border-border bg-card p-4">
      <View className="flex-row items-start justify-between gap-2">
        <Text className="flex-1 text-base font-semibold text-foreground">{obligation.structureName}</Text>
        <View className="rounded-md border border-border px-2 py-0.5">
          <Text className="text-xs font-medium text-muted-foreground">{statusLabel}</Text>
        </View>
      </View>
      <View className="mt-3 flex-row justify-between">
        <View>
          <Text className="text-xs text-muted-foreground">Payable</Text>
          <Text className="text-sm font-medium text-foreground">{formatInr(obligation.payableTotalPaise)}</Text>
        </View>
        <View>
          <Text className="text-xs text-muted-foreground">Paid</Text>
          <Text className="text-sm font-medium text-foreground">{formatInr(obligation.paidTotalPaise)}</Text>
        </View>
        <View className="items-end">
          <Text className="text-xs text-muted-foreground">Balance</Text>
          <Text
            className={`text-sm font-semibold ${
              obligation.balancePaise > 0 ? "text-destructive" : "text-foreground"
            }`}
          >
            {formatInr(obligation.balancePaise)}
          </Text>
        </View>
      </View>
      {obligation.installments.length > 0 ? (
        <View className="mt-4 border-t border-border pt-3">
          <Text className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Installments</Text>
          {obligation.installments.map((inst) => {
            const overdue = inst.status !== "paid" && inst.status !== "waived" && inst.dueDate < today
            const label = overdue ? "Overdue" : installmentStatusLabel(inst.status)
            return (
              <View key={inst.id} className="mb-2 flex-row items-center justify-between">
                <View className="mr-2 flex-1">
                  <Text className="text-sm text-foreground">{inst.name}</Text>
                  <Text className="text-xs text-muted-foreground">Due {inst.dueDate}</Text>
                </View>
                <View className="items-end">
                  <Text className="text-sm font-medium text-foreground">
                    {formatInr(inst.amountPaise - inst.paidPaise)}
                  </Text>
                  <Text className={`text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>{label}</Text>
                </View>
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

export function PortalFeesScreen({ role }: { role: "parent" | "student" }) {
  const scrollBottomPadding = useScrollBottomPadding(16)
  const { user, getAccessToken } = useAuth()
  const [obligations, setObligations] = useState<PortalFeeObligation[]>([])
  const [payments, setPayments] = useState<PortalFeePaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")
  const [receiptId, setReceiptId] = useState<string | null>(null)

  const totalBalancePaise = useMemo(
    () => obligations.reduce((sum, row) => sum + row.balancePaise, 0),
    [obligations],
  )

  const selectedChildId = user?.selectedStudent?.studentId ?? null

  const load = useCallback(async () => {
    if (!user) return
    if (role === "parent" && !selectedChildId && (user.linkedChildren?.length ?? 0) > 0) {
      setError("Choose a child in Settings to view fees.")
      setLoading(false)
      setRefreshing(false)
      return
    }
    const token = getAccessToken()
    if (!token) {
      setError("Sign in to view fees.")
      setLoading(false)
      return
    }
    setError("")
    try {
      const [obligationResult, paymentResult] = await Promise.all([
        fetchPortalFeeObligations(user.schoolCode, token),
        fetchPortalFeePayments(user.schoolCode, token),
      ])
      setObligations(obligationResult.obligations)
      setPayments(paymentResult.payments)
    } catch (caught) {
      const failure = caught as ApiFailure
      if (failure.status === 404) {
        setError(
          "The fees API is not available on this server. For local development, set EXPO_PUBLIC_API_BASE_URL to your API (e.g. http://localhost:4000) and restart Metro.",
        )
      } else {
        setError(caught instanceof Error ? caught.message : "Fees could not be loaded.")
      }
      setObligations([])
      setPayments([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [getAccessToken, role, selectedChildId, user])

  useEffect(() => {
    void load()
  }, [load])

  function onRefresh() {
    setRefreshing(true)
    void load()
  }

  const obligationsEmptyMessage =
    role === "parent"
      ? "When the school assigns a fee structure to your child, balances and installments appear here."
      : "When the school assigns a fee structure, balances and installments appear here."

  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="Fees" />
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#625DF2" />
        </View>
      ) : error ? (
        <View className="flex-1 px-4">
          <ScreenState
            illustration={require("../../assets/illustrations/no-content.png")}
            title="Could not load fees"
            description={error}
          />
          <PrimaryButton label="Try again" onPress={() => void load()} />
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View className="my-4 flex-row items-center justify-between rounded-xl bg-primary/10 px-4 py-3">
            <View className="flex-1 pr-3">
              <Text className="text-xs text-muted-foreground">Outstanding balance</Text>
              <Text className="text-xl font-bold text-foreground">{formatInr(totalBalancePaise)}</Text>
              <Text className="mt-1 text-xs text-muted-foreground">
                {totalBalancePaise <= 0
                  ? "No outstanding fee balance for the current academic year."
                  : "Pay online with UPI, card, or net banking on the school portal."}
              </Text>
            </View>
            {totalBalancePaise > 0 ? (
              <Ionicons name="wallet-outline" size={28} color="#625DF2" />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={28} color="#16a34a" />
            )}
          </View>

          <Text className="mb-2 text-base font-semibold text-foreground">Fee assignments</Text>
          {obligations.length === 0 ? (
            <Text className="mb-4 text-sm text-muted-foreground">{obligationsEmptyMessage}</Text>
          ) : (
            obligations.map((obligation) => (
              <ObligationCard key={obligation.assignmentId} obligation={obligation} />
            ))
          )}

          <Text className="mb-2 mt-2 text-base font-semibold text-foreground">Payment history</Text>
          <Text className="mb-3 text-xs text-muted-foreground">
            Successful payments for the current academic year. Tap Receipt to view or download.
          </Text>
          {payments.length === 0 ? (
            <Text className="mb-4 text-sm text-muted-foreground">No recorded payments yet.</Text>
          ) : (
            payments.map((row) => (
              <View
                key={row.id}
                className="mb-3 flex-row items-center justify-between rounded-lg border border-border px-3 py-3"
              >
                <View className="mr-2 flex-1">
                  <Text className="text-sm font-medium text-foreground">{row.structureName ?? "Fee payment"}</Text>
                  <Text className="text-xs text-muted-foreground">
                    {new Date(row.paymentDate).toLocaleDateString("en-IN")} · {paymentMethodLabel(row)}
                  </Text>
                  <Text className="text-sm font-semibold text-foreground">{formatInr(row.amountPaise)}</Text>
                </View>
                {row.receiptId ? (
                  <Pressable
                    accessibilityRole="button"
                    className="rounded-lg border border-primary px-3 py-2"
                    onPress={() => setReceiptId(row.receiptId)}
                  >
                    <Text className="text-xs font-semibold text-primary">Receipt</Text>
                  </Pressable>
                ) : (
                  <Text className="text-xs text-muted-foreground">Pending</Text>
                )}
              </View>
            ))
          )}

          <Text className="mb-3 text-sm text-muted-foreground">
            Tap Pay fees to open the school website. Payment is completed there in a secure browser - card and UPI details
            are never entered in the app.
          </Text>
          <PrimaryButton label="Pay fees" onPress={openPayFeesOnWeb} />
        </ScrollView>
      )}
      {user && getAccessToken() ? (
        <FeeReceiptSheet
          visible={receiptId !== null}
          receiptId={receiptId}
          schoolCode={user.schoolCode}
          accessToken={getAccessToken()!}
          onClose={() => setReceiptId(null)}
        />
      ) : null}
    </View>
  )
}