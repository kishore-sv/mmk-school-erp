import { useRouter } from "expo-router"
import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import {
  fetchHelpSummary,
  searchHelp,
  type HelpArticle,
  type HelpSummary,
  type SupportContact,
} from "../../services/portal/help-api"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"

function ContactSection({ contact }: { contact: SupportContact }) {
  const hasEmail = Boolean(contact.email)
  const hasPhone = Boolean(contact.phone)

  return (
    <View className="mx-4 mt-4 rounded-2xl border border-border bg-background p-4">
      <Text className="text-base font-semibold text-foreground">Contact your school</Text>
      {contact.message ? <Text className="mt-2 text-sm text-muted-foreground">{contact.message}</Text> : null}
      {hasEmail ? (
        <Pressable className="mt-3" onPress={() => void Linking.openURL(`mailto:${contact.email}`)}>
          <Text className="text-sm font-medium text-primary">{contact.email}</Text>
        </Pressable>
      ) : null}
      {hasPhone ? (
        <Pressable className="mt-2" onPress={() => void Linking.openURL(`tel:${contact.phone!.replace(/\s/g, "")}`)}>
          <Text className="text-sm font-medium text-primary">{contact.phone}</Text>
        </Pressable>
      ) : null}
      {contact.availability ? (
        <Text className="mt-2 text-sm text-muted-foreground">{contact.availability}</Text>
      ) : null}
      {!hasEmail && !hasPhone ? (
        <Text className="mt-3 text-sm text-muted-foreground">
          Please contact your school administration for assistance.
        </Text>
      ) : null}
    </View>
  )
}

export function HelpScreen({ role }: { role: PortalRole }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<HelpArticle[] | null>(null)
  const [categories, setCategories] = useState<HelpSummary["categories"]>([])
  const [faqs, setFaqs] = useState<HelpArticle[]>([])
  const [contact, setContact] = useState<SupportContact>({})
  const [error, setError] = useState<string | null>(null)

  const openArticle = useCallback(
    (slug: string) => {
      const group = role === "parent" ? "(parent)" : role === "student" ? "(student)" : "(teacher)"
      router.push(`/${group}/help/${slug}`)
    },
    [role, router],
  )

  useEffect(() => {
    void fetchHelpSummary()
      .then((data) => {
        setCategories(data.categories)
        setFaqs(data.faqs)
        setContact(data.contact)
      })
      .catch(() => setError("Help could not be loaded."))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setSearchResults(null)
      return
    }
    const timer = setTimeout(() => {
      setSearching(true)
      void searchHelp(q)
        .then((res) => setSearchResults(res.articles))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Help & Support" showBack />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text className="px-4 pt-2 text-sm text-muted-foreground">
          Find answers or contact your school for assistance.
        </Text>
        <TextInput
          className="mx-4 mt-3 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
          placeholder="Search help articles and FAQs"
          value={query}
          onChangeText={setQuery}
          placeholderTextColor="#9ca3af"
        />
        {loading ? (
          <ActivityIndicator className="mt-8" />
        ) : error ? (
          <Text className="mt-6 px-4 text-sm text-destructive">{error}</Text>
        ) : query.trim() ? (
          <View className="mt-4 px-4">
            <Text className="mb-2 text-base font-semibold">Search results</Text>
            {searching ? (
              <Text className="text-sm text-muted-foreground">Searching…</Text>
            ) : searchResults?.length === 0 ? (
              <Text className="text-sm text-muted-foreground">No articles found.</Text>
            ) : (
              searchResults?.map((article) => (
                <Pressable key={article.id} className="mb-3" onPress={() => openArticle(article.slug)}>
                  <Text className="font-medium text-foreground">{article.title}</Text>
                  <Text className="text-sm text-muted-foreground">{article.summary}</Text>
                </Pressable>
              ))
            )}
          </View>
        ) : (
          <>
            <View className="mt-4 px-4">
              <Text className="mb-2 text-base font-semibold">Quick help</Text>
              {categories.map((cat) => (
                <View key={cat.id} className="mb-4 rounded-2xl border border-border p-3">
                  <Text className="font-medium text-foreground">{cat.title}</Text>
                  {cat.articles.slice(0, 4).map((article) => (
                    <Pressable key={article.id} className="mt-2" onPress={() => openArticle(article.slug)}>
                      <Text className="text-sm text-primary">{article.title}</Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
            <View className="px-4">
              <Text className="mb-2 text-base font-semibold">FAQs</Text>
              {faqs.map((article) => (
                <Pressable key={article.id} className="mb-3" onPress={() => openArticle(article.slug)}>
                  <Text className="font-medium text-foreground">{article.title}</Text>
                  <Text className="text-sm text-muted-foreground">{article.summary}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
        {!loading && !error ? <ContactSection contact={contact} /> : null}
      </ScrollView>
    </View>
  )
}