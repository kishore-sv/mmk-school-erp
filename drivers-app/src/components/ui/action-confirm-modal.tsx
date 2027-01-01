import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native"

import { APP_THEME, PRIMARY_COLOR, PRIMARY_RIPPLE, PRIMARY_RIPPLE_LIGHT } from "@/lib/theme-colors"

export type ActionConfirmTone = "primary" | "destructive"

const CONFIRM_RIPPLE = {
  destructive: "rgba(239, 68, 68, 0.22)",
  primary: PRIMARY_RIPPLE,
} as const

const CANCEL_RIPPLE = PRIMARY_RIPPLE_LIGHT

type ActionConfirmModalProps = {
  visible: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  confirmTone?: ActionConfirmTone
  loading?: boolean
  /** One centered action only (e.g. error acknowledgements). */
  acknowledgeOnly?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ActionConfirmModal({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmTone = "primary",
  loading = false,
  acknowledgeOnly = false,
  onConfirm,
  onCancel,
}: ActionConfirmModalProps) {
  const confirmColor = confirmTone === "destructive" ? APP_THEME.destructive : PRIMARY_COLOR
  const dismiss = acknowledgeOnly && !loading ? onConfirm : onCancel
  const confirmRippleColor =
    confirmTone === "destructive" ? CONFIRM_RIPPLE.destructive : CONFIRM_RIPPLE.primary

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          disabled={loading}
          onPress={dismiss}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={onConfirm}
              className="p-3"
              android_ripple={{ color: confirmRippleColor }}
              style={({ pressed }) => [
                styles.actionRow,
                !acknowledgeOnly && styles.actionRowWithDivider,
                pressed && styles.actionPressed,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={confirmColor} />
              ) : (
                <Text style={[styles.actionLabel, { color: confirmColor }]}>{confirmLabel}</Text>
              )}
            </Pressable>
            {!acknowledgeOnly ? (
              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={onCancel}
                className="p-3"
                android_ripple={{ color: CANCEL_RIPPLE }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <Text style={[styles.actionLabel, styles.cancelLabel]}>{cancelLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    backgroundColor: APP_THEME.overlay,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    zIndex: 1,
    borderRadius: 22,
    backgroundColor: APP_THEME.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: APP_THEME.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    backgroundColor: APP_THEME.primaryForeground,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: APP_THEME.border,
  },
  title: {
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: APP_THEME.foreground,
  },
  message: {
    marginTop: 10,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    color: APP_THEME.mutedForeground,
  },
  actions: {
    width: "100%",
    backgroundColor: APP_THEME.background,
  },
  actionRow: {
    width: "100%",
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  actionRowWithDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: APP_THEME.border,
  },
  actionPressed: {
    backgroundColor: APP_THEME.muted,
  },
  actionLabel: {
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 22,
  },
  cancelLabel: {
    color: APP_THEME.destructive,
  },
})