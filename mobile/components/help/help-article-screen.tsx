import { useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { ActivityIndicator, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { fetchHelpArticle, type HelpArticleDetail } from "../../services/portal/help-api"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"

export function HelpArticleScreen({ role: _role }: { role: PortalRole }) {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const insets = useSafeAreaInsets()
  const [article, setArticle] = useState<HelpArticleDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug || typeof slug !== "string") return
    void fetchHelpArticle(slug)
      .then((res) => setArticle(res.article))
      .catch(() => setArticle(null))
      .finally(() => setLoading(false))
  }, [slug])

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Help article" showBack />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator />
        ) : !article ? (
          <Text className="text-sm text-muted-foreground">Article not found.</Text>
        ) : (
          <>
            <Text className="text-xl font-semibold text-foreground">{article.title}</Text>
            <Text className="mt-2 text-sm text-muted-foreground">{article.summary}</Text>
            <Text className="mt-4 text-sm leading-6 text-foreground">{article.bodyMarkdown}</Text>
          </>
        )}
      </ScrollView>
    </View>
  )
}