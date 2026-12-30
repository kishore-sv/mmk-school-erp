import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3"
import type { SQL } from "bun"

import type { Env } from "./config/env"

export type LoadedEmailAttachment = {
  filename: string
  content: Uint8Array
}

function storageClient(env: Env): S3Client {
  const endpoint = env.STORAGE_ENDPOINT.trim().replace(/\/+$/, "")
  return new S3Client({
    region: env.STORAGE_REGION,
    endpoint: endpoint || undefined,
    forcePathStyle: env.STORAGE_FORCE_PATH_STYLE,
    credentials:
      env.STORAGE_ACCESS_KEY_ID && env.STORAGE_SECRET_ACCESS_KEY
        ? {
            accessKeyId: env.STORAGE_ACCESS_KEY_ID,
            secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
          }
        : undefined,
  })
}

export async function loadAttachmentsForComposedEmail(
  sql: SQL,
  env: Env,
  composedEmailId: string,
): Promise<LoadedEmailAttachment[]> {
  const rows = await sql`
    select a.original_filename, a.mime_type, s.object_key, s.content_type, s.status
    from admin_email_attachments a
    inner join storage_uploads s on s.id = a.storage_upload_id
    where a.composed_email_id = ${composedEmailId}::uuid
    order by a.created_at asc
  `
  if (rows.length === 0) {
    return []
  }
  const client = storageClient(env)
  const output: LoadedEmailAttachment[] = []
  for (const row of rows) {
    if (row.status !== "completed") {
      throw new Error(`Attachment upload ${String(row.object_key)} is not completed.`)
    }
    const response = await client.send(
      new GetObjectCommand({
        Bucket: env.STORAGE_BUCKET,
        Key: String(row.object_key),
      }),
    )
    const body = await response.Body?.transformToByteArray()
    if (!body) {
      throw new Error(`Failed to read attachment ${String(row.original_filename)}.`)
    }
    output.push({
      filename: String(row.original_filename),
      content: body,
    })
  }
  return output
}