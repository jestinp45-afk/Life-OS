# LIFE OS — Phase 2: Central Brain and User-Controlled Memory

## Included in this patch

- Structured memory metadata: origin, certainty, sensitivity, purpose and confirmation time.
- Explicit distinction between user-confirmed information, inferred patterns and unknown information.
- Relevance-ranked memory retrieval for the Central Brain.
- Share-scope enforcement: private memories are local-only; shareable memories are eligible only when the Personal goals data group is enabled.
- Sensitive memories are always excluded from online context in this phase.
- Purpose-scoped memories are sent only when the current request matches the recorded purpose; uncertain cases are excluded.
- Conversation continuity uses only messages that were explicitly marked as shared when they were created.
- The AI gateway receives explicit epistemic and privacy instructions: never present inferences as facts, never invent unknown personal details, and ask when information is missing or a new sensitive-data purpose is involved.
- Memory UI labels whether a detail was stated by the user or suggested by the assistant and later confirmed.
- Existing local encrypted vault, chat history, feedback, and agent routing are preserved.

## Files to replace

- `src/App.tsx`
- `src/memory.ts`
- `src/agents/online.ts`
- `src/agents/engine.ts`
- `src/styles.css`
- `Cloudflare-worker/index.js`
- `tests/core.test.ts`

## File to add

- `src/agents/memory.ts`
- `docs_PHASE_2_CENTRAL_BRAIN_MEMORY.md`

## Privacy behaviour

1. Private memories are never included in remote AI requests.
2. Sensitive memories are local-only, even if the user chooses the Shareable scope.
3. Shareable memories are included only when Personal goals sharing is enabled and the memory is relevant to the current request.
4. A memory with a stated purpose is withheld when the request does not match that purpose.
5. Conversation history is reused remotely only when its messages were explicitly shared at creation and all associated data groups remain enabled.
6. Existing records are normalised safely. Legacy memories without a scope remain private.
7. The assistant is instructed to distinguish known facts, inferred patterns and unknown information.

## Apply

Apply Phase 1 first. Then replace the listed files and add the new files from this Phase 2 patch. Deploy the updated `Cloudflare-worker/index.js` to the existing Cloudflare Worker before expecting the new server-side memory policy to apply to online conversations.

## Verification

The memory modules passed a standalone TypeScript check and the worker passed `node --check`. A full `npm run build` and Vitest run were not completed because dependency installation timed out in the build environment. Run `npm install`, `npm test`, and `npm run build` in GitHub Actions before treating this phase as production-ready.
