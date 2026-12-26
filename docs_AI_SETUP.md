# Turning on online AI

You need three accounts: Supabase (sign-in), Cloudflare (your server) and an AI provider. A web browser is enough.

## 1. Choose an AI provider
| Provider | AI_PROVIDER_URL | Model names |
|---|---|---|
| Google Gemini | https://generativelanguage.googleapis.com/v1beta/openai/chat/completions | Copy a current name from Google's model list |
| Anthropic Claude | https://api.anthropic.com/v1/chat/completions | For example claude-haiku-5-5 (quick), claude-sonnet-5-6 (deep). Anthropic describes this compatibility endpoint as mainly for testing |

Create an API key with the provider and check its price and data terms first.
Gemini's free (unpaid) tier: Google's terms have told users not to submit sensitive or personal information, and reviewers may read it. Use a paid (billing-enabled) project for personal data.

## 2. Supabase
1. Create a project.
2. Under Authentication, add your own user (email and password), then turn off new sign-ups.
3. Copy the project URL and the anon (publishable) key.

## 3. Cloudflare Worker
1. Create a Worker, open its code editor, replace the code with Cloudflare-worker/index.js and deploy.
2. Under Settings > Variables and Secrets add:
   - ALLOWED_ORIGIN = https://localhost
   - ALLOWED_EMAILS = your sign-in email
   - SUPABASE_URL = your project URL
   - AI_PROVIDER_URL and AI_MODEL (AI_MODEL_DEEP is optional)
   - AI_PROVIDER_KEY (as a Secret)
   - SUPABASE_JWT_SECRET (Secret; only if your project signs tokens with the legacy HS256 secret)

## 4. GitHub
Under Settings > Secrets and variables > Actions > Variables add VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_AI_WORKER_URL (your Worker's address). Run the build again and install the new APK.

## 5. In the app
Settings: sign in, turn on Online AI, choose what to share, fill in My Style. Then open AI Central Brain and tap "Analyse my patterns". Patterns need a week or two of logging.
