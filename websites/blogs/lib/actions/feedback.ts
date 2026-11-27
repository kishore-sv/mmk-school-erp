"use server"

import { pageFeedback, type ActionResponse, type PageFeedback } from "@/components/feedback/schema"

export async function onPageFeedbackAction(
  feedback: PageFeedback,
): Promise<ActionResponse> {
  const parsed = pageFeedback.parse(feedback)
  console.info("[blog feedback]", {
    opinion: parsed.opinion,
    url: parsed.url,
    message: parsed.message,
  })
  return {}
}