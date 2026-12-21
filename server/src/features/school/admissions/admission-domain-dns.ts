import { Resolver, promises as dns } from "node:dns"

const PUBLIC_RESOLVERS = ["8.8.8.8", "1.1.1.1"]

function normalizeDnsName(host: string): string {
  return host.trim().toLowerCase().replace(/\.+$/g, "")
}

/** Resolve TXT using public DNS first so verification matches what schools configure at their registrar. */
export async function resolveAdmissionDomainTxt(host: string): Promise<string[][]> {
  const name = normalizeDnsName(host)
  const resolver = new Resolver()
  resolver.setServers(PUBLIC_RESOLVERS)
  try {
    return await resolver.resolveTxt(name)
  } catch (publicError) {
    try {
      return await dns.resolveTxt(name)
    } catch {
      throw publicError
    }
  }
}