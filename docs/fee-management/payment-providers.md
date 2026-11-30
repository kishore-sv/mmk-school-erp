# Payment providers

## Abstraction

`server/src/features/school/fees/payment-providers/` defines:

- `provider.types.ts` - validate, create order, verify callback, fetch status.
- `provider.registry.ts` - resolves adapter by provider id.
- `paytm.adapter.ts` - Paytm checksum and initiate/status APIs.

Fee calculation and allocation never import Paytm-specific code.

## School configuration

Table `fee_payment_provider_configs` stores merchant metadata and `encrypted_secrets` JSON (ciphertext, iv, authTag, keyVersion).

APIs never return decrypted keys. UI shows masked values after save.

## Active provider policy

One **active** online provider per school (enforced on activation). Data model allows multiple rows for future routing.

## Environment

| Variable | Purpose |
| --- | --- |
| `FEE_CREDENTIAL_ENCRYPTION_KEY` | 32-byte key for AES-256-GCM (required except `NODE_ENV=test` default) |

See `paytm-integration.md` for callback and verification flow.