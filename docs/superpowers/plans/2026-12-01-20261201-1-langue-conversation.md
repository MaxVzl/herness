# Conversation language of the orchestrator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a project fix the language the orchestrator replies in (`conversationLanguage`), and make the fallback "user's language" rule firm when it is not set.

**Architecture:** A new optional field in `ProjectConfigSchema`; `src/lifecycle.ts` turns it into one rule sentence (`conversationRule`) rendered into the orchestrator prompt through a new `{{conversation}}` placeholder that replaces today's loose sentence. Documentation (example config, README, init refinement prompt) describes the field; `herness init` does not write it.

**Tech Stack:** TypeScript (Node, ESM), zod, vitest, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-01-20261201-1-langue-conversation.md`

## Global Constraints

- `conversationLanguage`: free language code (`'fr'`, `'en'`…), optional, **no default** (absent = not set).
- `language` keeps covering spec, plan, commits and PR only; its behavior does not change.
- Nothing else of herness changes language: CLI, cockpit, tasks panel, `[herness]` messages, opening message and other agent prompts stay English.
- `herness init` must not write `conversationLanguage`.
- No other rule of the orchestrator prompt is lost or reworded.
- Preflight green: `pnpm run typecheck`, `pnpm run test`. Text tests are updated, never weakened.

## Review Focus

- A project config without `conversationLanguage` (every existing config except after a manual edit) must still load and render a prompt with the fallback rule, with no `undefined` in the text — covered in Task 1 (`conversationRule(undefined)` test and the `dev` test).
- `conversationLanguage: ''` (empty string) must behave like "not set", not produce "reply in ``" — covered in Task 1 (`conversationRule('')` test).
- The rendered orchestrator prompt keeps "Write the spec and the plan in {{language}}." and its English plan markers — covered by the existing render test, which must stay green unchanged in its assertions.
- The example config (`projects/example/config.ts`) must stay valid against the schema with the field commented out — covered in Task 2.
- `herness init` output must not contain the field — covered in Task 2.

---

### Task 1: `conversationLanguage` setting and orchestrator conversation rule

**Files:**
- Modify: `src/config/project.ts` (schema, right after `language`)
- Modify: `src/prompts/orchestrator.md` (first paragraph, line 3)
- Modify: `src/lifecycle.ts` (`orchestratorPrompt`, around lines 52-74; new exported function)
- Test: `test/config/project.test.ts`, `test/prompts/render.test.ts`, `test/cli/lifecycle.test.ts`

**Interfaces:**
- Produces: `ProjectConfig['conversationLanguage']: string | undefined`; `export function conversationRule(code: string | undefined): string` in `src/lifecycle.ts`; template key `conversation` for the `orchestrator` template.

**Test:** `pnpm exec vitest run test/config/project.test.ts test/prompts/render.test.ts test/cli/lifecycle.test.ts`

- [ ] **Step 1: Write the failing tests**

In `test/config/project.test.ts`, next to the `language` tests:

```ts
test('conversationLanguage is optional, with no default', () => {
  expect(ProjectConfigSchema.parse(demo).conversationLanguage).toBeUndefined()
  expect(ProjectConfigSchema.parse({ ...demo, conversationLanguage: 'fr' }).conversationLanguage).toBe('fr')
})
```

In `test/prompts/render.test.ts`, add `'conversation'` to `SETS.orchestrator` (after `'language'`), and add in the `render` describe:

```ts
it('renders the conversation rule in place of the old loose sentence', async () => {
  const out = await render('orchestrator', { ...full(SETS.orchestrator!), conversation: 'RULE.' })
  expect(out).toContain('then you stay available for the whole mission. RULE. Write the spec and the plan in')
  expect(out).not.toContain('the language of the request at the start')
})
```

In `test/cli/lifecycle.test.ts`, import `conversationRule` from `../../src/lifecycle.ts` and add:

```ts
test('conversationRule with a code: always that language, even after [herness] messages', () => {
  const rule = conversationRule('fr')
  expect(rule).toContain('You always reply to the user in the language whose code is `fr`')
  expect(rule).toContain('including the ones that follow a `[herness]` message')
  expect(rule).not.toContain('in their language')
})

test('conversationRule without a code (absent or empty): the user language, never inferred from the prompt or [herness]', () => {
  for (const code of [undefined, '']) {
    const rule = conversationRule(code)
    expect(rule).toContain('You reply to the user in their language')
    expect(rule).toContain('Never infer it from this prompt or from `[herness]` messages')
    expect(rule).not.toContain('undefined')
    expect(rule).not.toContain('``')
  }
})
```

In the existing `dev creates the workspace…` test, set `cfg = { ...cfg, language: 'fr', conversationLanguage: 'fr' }` and, after reading `prompt`, add `expect(prompt).toContain(conversationRule('fr'))`. In the existing test `dev with free text: today's id and the request written as given`, add `expect(await readFile(join(missionDir(id), 'orchestrator.md'), 'utf8')).toContain(conversationRule(undefined))` (the demo fixture has no `conversationLanguage`).

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm exec vitest run test/config/project.test.ts test/prompts/render.test.ts test/cli/lifecycle.test.ts`
Expected: FAIL (`conversationRule` not exported, unknown schema key stripped, `conversation` not rendered).

- [ ] **Step 3: Implement**

- `src/config/project.ts`: `conversationLanguage: z.string().optional(),` right after `language`.
- `src/prompts/orchestrator.md` line 3: replace the sentence `You reply to the user in their language, the language of the request at the start.` with `{{conversation}}` (keep the single spaces around it; the rest of the paragraph is unchanged).
- `src/lifecycle.ts`: add a short doc comment and `export function conversationRule(code: string | undefined): string`, returning exactly (with `<code>` replaced by the trimmed code):
  - non-empty code: ``You always reply to the user in the language whose code is `<code>`: every message, including the ones that follow a `[herness]` message, whatever the language of the request, of this prompt or of the engine messages.``
  - absent or empty (after trim): ``You reply to the user in their language: the language of their own messages, or, at the start, the language of the request's content (the ticket text once read, not its link). Never infer it from this prompt or from `[herness]` messages, which are always in English. Keep it for every reply, including the ones that follow a `[herness]` message.``
- In `orchestratorPrompt`, pass `conversation: conversationRule(cfg.conversationLanguage)` to `render('orchestrator', …)`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm exec vitest run test/config/project.test.ts test/prompts/render.test.ts test/cli/lifecycle.test.ts`
Expected: PASS. Then `pnpm run typecheck`: no error.

- [ ] **Step 5: Commit**

```bash
git add src/config/project.ts src/prompts/orchestrator.md src/lifecycle.ts test/config/project.test.ts test/prompts/render.test.ts test/cli/lifecycle.test.ts
git commit -m "fix: conversationLanguage setting for the orchestrator replies"
```

### Task 2: Document `conversationLanguage` (example config, README, init prompt)

**Files:**
- Modify: `projects/example/config.ts` (after the `language` line, ~line 29)
- Modify: `README.md` (section "Upgrading from 0.8", ~line 44; fields table, after the `language` row, ~line 208)
- Modify: `src/prompts/init.md` (fields table, after the `language` row, line 15)
- Test: `test/config/project.test.ts`, `test/repo/readme.test.ts`, `test/prompts/render.test.ts`, `test/config/init.test.ts`

**Interfaces:**
- Consumes: `ProjectConfig['conversationLanguage']` from Task 1 (optional string, no default).

**Test:** `pnpm exec vitest run test/config/project.test.ts test/repo/readme.test.ts test/prompts/render.test.ts test/config/init.test.ts`

- [ ] **Step 1: Write the failing tests**

In `test/config/project.test.ts` (add `readFile` to the `node:fs/promises` import):

```ts
test('the example config documents conversationLanguage, commented out', async () => {
  const src = await readFile(join(import.meta.dirname, '..', '..', 'projects', 'example', 'config.ts'), 'utf8')
  expect(src).toContain("// conversationLanguage: 'fr',")
  expect(ProjectConfigSchema.parse(exemple).conversationLanguage).toBeUndefined()
})
```

In `test/repo/readme.test.ts`:

```ts
test('conversationLanguage is documented: field table and upgrade advice', () => {
  expect(readme).toContain('| `conversationLanguage` |')
  expect(readme).toContain("conversationLanguage: 'fr'")
  expect(readme).toMatch(/follows the user's language/)
})
```

In `test/prompts/render.test.ts`:

```ts
it('the init prompt lists conversationLanguage in its field table', async () => {
  const out = await render('init', full(SETS.init!))
  expect(out).toContain('| `conversationLanguage` |')
})
```

In `test/config/init.test.ts`, in the test that asserts `commitFormat: .+\n {2}language: "en",` (~line 96), add `expect(src).not.toContain('conversationLanguage')`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm exec vitest run test/config/project.test.ts test/repo/readme.test.ts test/prompts/render.test.ts test/config/init.test.ts`
Expected: FAIL on the three documentation tests (the `init` assertion already passes: it guards against regressions).

- [ ] **Step 3: Write the documentation**

- `projects/example/config.ts`, after `language: 'en',`:
  ```ts
  // Optional: language code ('fr', 'en'…) the orchestrator always replies to you in.
  // Absent: it follows the user's language.
  // conversationLanguage: 'fr',
  ```
- `README.md`, "Upgrading from 0.8", right after the `language: 'fr'` paragraph: a paragraph saying to add `conversationLanguage: 'fr'` to a project's config to have the orchestrator always reply in French, whatever the project's `language`; without it, the orchestrator follows the user's language.
- `README.md` fields table, row after `language`: `| \`conversationLanguage\` | Optional language code (\`'fr'\`, \`'en'\`…) the orchestrator always replies to the user in, independent of \`language\`. Absent: it follows the user's language. \`herness init\` does not write it |`
- `src/prompts/init.md` fields table, row after `language`: `| \`conversationLanguage\` | Optional language code the orchestrator always replies to the user in; absent, it follows the user's language. Ask the user before setting it |`
- Do not change `configSource` in `src/config/init.ts`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm exec vitest run test/config/project.test.ts test/repo/readme.test.ts test/prompts/render.test.ts test/config/init.test.ts`
Expected: PASS. Then `pnpm run typecheck`: no error.

- [ ] **Step 5: Commit**

```bash
git add projects/example/config.ts README.md src/prompts/init.md test/config/project.test.ts test/repo/readme.test.ts test/prompts/render.test.ts test/config/init.test.ts
git commit -m "docs: document conversationLanguage"
```
