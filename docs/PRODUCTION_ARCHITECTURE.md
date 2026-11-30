# Production architecture

This describes planned deployment boundaries. Nothing in this document is provisioned.

Local Docker Compose is a developer machine only. Its MinIO service is not the production storage service, and its default credentials are not production secrets.

## Planned production boundaries

| Concern | Planned service |
| --- | --- |
| PostgreSQL | AWS RDS |
| Object storage | AWS S3 first, with a later move to Cloudflare R2 through the same storage interface |
| Redis | A managed Redis-compatible service |
| HTTP API | The Express application in `server/`, deployed on its own |
| Background work | The application in `worker/`, deployed on its own |
| Web clients | `school-admin`, `portal`, `admission-portal`, and `websites/landing`, each deployed on its own |
| Mobile | The Expo application in `mobile/`, distributed through the relevant app stores |

Each web client, the API, and the worker stay independent deployables. There is no shared UI package.

Real-time delivery uses a single Socket.IO server on the API with a Redis adapter for multi-instance fan-out. See `docs/realtime/README.md`.

Mobile push uses FCM via the worker (`PUSH_PROVIDER`, `FCM_*` env on server/worker). Default local push provider is `console`; production FCM credentials are not committed.

Do not add Terraform, CloudFormation, or production credentials until a deployment task explicitly asks for them.
