import { GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3"
import type { Request, Response } from "express"

import { env } from "../../config"
import { settingsFromEnv } from "../../storage/providers/s3-compatible"
import { ApiError } from "../platform/errors"

const HELP_VIDEO_KEY_PREFIX = "help-videos/"
const FILE_NAME_RE = /^[a-zA-Z0-9._-]+\.mp4$/

let s3Client: S3Client | null = null

function getS3Client(): S3Client {
  if (!s3Client) {
    const settings = settingsFromEnv(env.STORAGE_PROVIDER, env)
    s3Client = new S3Client({
      region: settings.region,
      endpoint: settings.endpoint.length > 0 ? settings.endpoint : undefined,
      forcePathStyle: settings.forcePathStyle,
      ...(settings.accessKeyId && settings.secretAccessKey
        ? {
            credentials: {
              accessKeyId: settings.accessKeyId,
              secretAccessKey: settings.secretAccessKey,
            },
          }
        : {}),
    })
  }
  return s3Client
}

export function tutorialVideoObjectKey(fileName: string): string {
  if (!FILE_NAME_RE.test(fileName)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid tutorial video file name.")
  }
  return `${HELP_VIDEO_KEY_PREFIX}${fileName}`
}

export async function streamTutorialVideo(fileName: string, req: Request, res: Response): Promise<void> {
  const key = tutorialVideoObjectKey(fileName)
  const client = getS3Client()
  const bucket = env.STORAGE_BUCKET

  let size = 0
  let contentType = "video/mp4"
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    size = head.ContentLength ?? 0
    if (head.ContentType) {
      contentType = head.ContentType
    }
  } catch {
    throw new ApiError(404, "NOT_FOUND", "Tutorial video not found.")
  }

  if (size <= 0) {
    throw new ApiError(404, "NOT_FOUND", "Tutorial video not found.")
  }

  const rangeHeader = req.headers.range
  if (!rangeHeader) {
    const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    res.status(200)
    res.setHeader("Content-Type", contentType)
    res.setHeader("Content-Length", String(size))
    res.setHeader("Accept-Ranges", "bytes")
    res.setHeader("Cache-Control", "private, max-age=300")
    pipeObjectBody(object.Body, res)
    return
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader)
  if (!match) {
    res.status(416).setHeader("Content-Range", `bytes */${size}`).end()
    return
  }

  const start = match[1] ? Number.parseInt(match[1], 10) : 0
  const end = match[2] ? Number.parseInt(match[2], 10) : size - 1

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
    res.status(416).setHeader("Content-Range", `bytes */${size}`).end()
    return
  }

  const safeEnd = Math.min(end, size - 1)
  const chunkSize = safeEnd - start + 1

  const object = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: `bytes=${start}-${safeEnd}`,
    }),
  )

  res.status(206)
  res.setHeader("Content-Type", contentType)
  res.setHeader("Content-Length", String(chunkSize))
  res.setHeader("Content-Range", `bytes ${start}-${safeEnd}/${size}`)
  res.setHeader("Accept-Ranges", "bytes")
  res.setHeader("Cache-Control", "private, max-age=300")
  pipeObjectBody(object.Body, res)
}

function pipeObjectBody(body: unknown, res: Response): void {
  if (!body || typeof body !== "object" || !("pipe" in body) || typeof body.pipe !== "function") {
    res.status(500).end()
    return
  }
  const stream = body as NodeJS.ReadableStream
  stream.on("error", () => {
    if (!res.headersSent) {
      res.status(500).end()
    } else {
      res.destroy()
    }
  })
  stream.pipe(res)
}