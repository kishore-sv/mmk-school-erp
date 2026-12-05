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

function ObligationCard({ obligation }: { obligation: PortalFeeObligation }) {
  const today = new Date().toISOString().slice(0, 10)
  return (
    <View className="mb-4 rounded-xl border border-border bg-card p-4">
      <Text className="text-base font-semibold text-foreground">{obligation.structureName}</Text>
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
                  <Text className="text-sm text-foreground">{formatInr(inst.amountPaise - inst.paidPaise)}</Text>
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
      ) : obligations.length === 0 ? (
        <View className="flex-1 px-4" style={{ paddingBottom: scrollBottomPadding }}>
          <ScreenState
            illustration={require("../../assets/illustrations/no-content.png")}
            title="No fee assignments"
            description={
            role === "parent"
              ? "There are no active fee structures assigned for the selected child this year."
              : "There are no active fee structures assigned to you this year."
          }
          />
          <Text className="mb-3 text-sm text-muted-foreground">
            Online payments open in a secure web view. Card and UPI details are never entered in the app.
          </Text>
          <PrimaryButton label="Pay fees" onPress={() => router.push("/modals/fee-payment")} />
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: scrollBottomPadding }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View className="my-4 flex-row items-center justify-between rounded-xl bg-primary/10 px-4 py-3">
            <View>
              <Text className="text-xs text-muted-foreground">Total outstanding</Text>
              <Text className="text-xl font-bold text-foreground">{formatInr(totalBalancePaise)}</Text>
            </View>
            {totalBalancePaise > 0 ? (
              <Ionicons name="wallet-outline" size={28} color="#625DF2" />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={28} color="#16a34a" />
            )}
          </View>
          {obligations.map((obligation) => (
            <ObligationCard key={obligation.assignmentId} obligation={obligation} />
          ))}
          <Text className="mb-2 mt-2 text-base font-semibold text-foreground">Payment history</Text>
          {payments.length === 0 ? (
            <Text className="mb-4 text-sm text-muted-foreground">No recorded payments yet.</Text>
          ) : (
            payments.map((row) => (
              <View key={row.id} className="mb-3 flex-row items-center justify-between rounded-lg border border-border px-3 py-3">
                <View className="mr-2 flex-1">
                  <Text className="text-sm font-medium text-foreground">{row.structureName ?? "Fee payment"}</Text>
                  <Text className="text-xs text-muted-foreground">
                    {new Date(row.paymentDate).toLocaleDateString("en-IN")} · {row.paymentMethod.replaceAll("_", " ")}
                  </Text>
                  <Text className="text-sm text-foreground">{formatInr(row.amountPaise)}</Text>
                </View>
                {row.receiptId ? (
                  <Pressable
                    accessibilityRole="button"
                    className="rounded-lg border border-primary px-3 py-2"
                    onPress={() => setReceiptId(row.receiptId)}
                  >
                    <Text className="text-xs font-semibold text-primary">Receipt</Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
          {totalBalancePaise > 0 ? (
            <>
              <Text className="mb-3 text-sm text-muted-foreground">
                Tap below to pay online. You will complete payment on the school portal in a secure web view.
              </Text>
              <PrimaryButton label="Pay fees" onPress={() => router.push("/modals/fee-payment")} />
            </>
          ) : null}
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