# Life-OS login configuration fix

This patch updates only `.github/workflows/main.yml`.

## Configure Supabase

In GitHub repository Settings → Secrets and variables → Actions, add either **Variables** or **Secrets** with these exact names:

- `VITE_SUPABASE_URL`: the Project URL from Supabase → Project Settings → API.
- `VITE_SUPABASE_ANON_KEY`: the public anon key (or supported publishable key) from the same page.

The workflow accepts either location. If both exist, the Actions Variable takes precedence.

Do not use the `service_role` or secret server key in a Vite client build.

## Rebuild

Commit and push the workflow file to the `main` branch, or manually run Actions → Build LIFE OS Android APK → Run workflow. Download the newly generated `life-os-debug-apk` artifact and install that APK. An APK built before the configuration was added will continue to show the setup warning.

## If it still says Account setup required

Open the latest GitHub Actions run and inspect the `Validate online account configuration` step. If it passes, confirm that the APK installed is from that exact successful run, not an older artifact. If it fails, the variable/secret name or value is missing/incorrect.

Supabase also needs Email provider enabled under Authentication → Providers, and the project must allow the app's intended sign-up/sign-in flow.
