import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, View } from "react-native"
import { useCallback, useEffect, useState } from "react"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import Toast from "react-native-toast-message"

import { formatInr } from "../../lib/money"
import { downloadFeeReceiptPdf } from "../../lib/fees/download-fee-receipt"
import { fetchPortalFeeReceipt, type FeeReceiptSnapshot } from "../../services/portal/fees-api"

export function FeeReceiptSheet({
  visible,
  receiptId,
  schoolCode,
  accessToken,
  onClose,
}: {
  visible: boolean
  receiptId: string | null
  schoolCode: string
  accessToken: string
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [snapshot, setSnapshot] = useState<FeeReceiptSnapshot | null>(null)
  const [meta, setMeta] = useState<{ receiptNumber: string; generatedAt: string } | null>(null)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    if (!receiptId) return
    setLoading(true)
    setError("")
    try {
      const res = await fetchPortalFeeReceipt(schoolCode, accessToken, receiptId)
      setSnapshot(res.receipt.snapshot)
      setMeta({ receiptNumber: res.receipt.receiptNumber, generatedAt: res.receipt.generatedAt })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Receipt could not be loaded.")
      setSnapshot(null)
    } finally {
      setLoading(false)
    }
  }, [accessToken, receiptId, schoolCode])

  useEffect(() => {
    if (visible && receiptId) {
      void load()
    }
  }, [load, receiptId, visible])

  async function onDownload() {
    if (!snapshot || !meta || downloading) return
    setDownloading(true)
    try {
      await downloadFeeReceiptPdf(snapshot, meta.generatedAt)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Receipt could not be saved."
      Toast.show({ type: "error", text1: "Download failed", text2: message })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text className="text-lg font-semibold text-foreground">Fee receipt</Text>
          <Pressable accessibilityRole="button" onPress={onClose} className="p-2">
            <Ionicons name="close" size={24} color="#6b7280" />
          </Pressable>
        </View>
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#625DF2" />
          </View>
        ) : error ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-center text-sm text-destructive">{error}</Text>
          </View>
        ) : snapshot && meta ? (
          <ScrollView className="flex-1 px-4 py-4" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
            <View className="mb-4 flex-row items-center gap-3">
              {snapshot.school.logoUrl ? (
                <Image
                  source={{ uri: snapshot.school.logoUrl }}
                  className="size-14 rounded-lg border border-border"
                  resizeMode="contain"
                />
              ) : null}
              <View className="flex-1">
                <Text className="text-base font-semibold text-foreground">{snapshot.school.name}</Text>
                <Text className="mt-1 font-mono text-xs text-muted-foreground">{meta.receiptNumber}</Text>
              </View>
            </View>
            <View className="mt-4 rounded-xl border border-border bg-card p-4">
              <Text className="text-xs text-muted-foreground">Student</Text>
              <Text className="text-sm font-medium text-foreground">{snapshot.student?.name ?? "—"}</Text>
              <Text className="mt-3 text-xs text-muted-foreground">Amount received</Text>
              <Text className="text-xl font-bold text-foreground">{snapshot.payment.amountFormatted}</Text>
              <Text className="mt-3 text-xs text-muted-foreground">Payment mode</Text>
              <Text className="text-sm capitalize text-foreground">{snapshot.payment.method.replaceAll("_", " ")}</Text>
              {snapshot.assignment ? (
                <>
                  <Text className="mt-3 text-xs text-muted-foreground">Fee structure</Text>
                  <Text className="text-sm text-foreground">{snapshot.assignment.structureName}</Text>
                </>
              ) : null}
              {snapshot.lineItems.length > 0 ? (
                <View className="mt-4 border-t border-border pt-3">
                  {snapshot.lineItems.map((line) => (
                    <View key={line.code} className="mb-2 flex-row justify-between">
                      <Text className="text-sm text-foreground">{line.name}</Text>
                      <Text className="text-sm text-foreground">{formatInr(line.amountPaise)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Download receipt"
              className="mt-4 flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3"
              disabled={downloading}
              onPress={() => void onDownload()}
            >
              {downloading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Ionicons name="download-outline" size={20} color="#fff" />
              )}
              <Text className="text-sm font-semibold text-primary-foreground">
                {downloading ? "Preparing PDF…" : "Download receipt"}
              </Text>
            </Pressable>
            <Text className="mt-2 text-center text-xs text-muted-foreground">
              Save as PDF to Files or your device downloads folder.
            </Text>
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  )
}