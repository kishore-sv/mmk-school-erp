const WORKSPACE_PACKAGES = ["@mmk/entitlements", "@mmk/email", "@mmk/payment"] as const

for (const name of WORKSPACE_PACKAGES) {
  try {
    await import(name)
  } catch {
    console.error(`Cannot find module '${name}'.`)
    console.error("")
    console.error("The API depends on monorepo packages under packages/. After git pull, install from server:")
    console.error("  cd server && bun install")
    console.error("")
    console.error("Or from the repo root:")
    console.error("  ./scripts/install-server.sh")
    process.exit(1)
  }
}