# Conversation language of the orchestrator

## Intent

Since herness switched to English (#42), the orchestrator often answers the user in English, even on a project configured with `language: 'fr'`, and sometimes mixes both languages in one message ("Here's what I understood…" followed by French content). The #42 spec intended the conversation to follow the user's language, but the orchestrator prompt states it in a single loose sentence ("You reply to the user in their language, the language of the request at the start"), while everything the orchestrator receives is English: its system prompt, the opening message (`Start mission <id>. Read your system prompt.`) and every `[herness]` engine message. When the request is a Wrike link, the request itself carries no visible language. The model therefore settles on English.

The user wants the orchestrator to answer in French: what they read in the orchestrator chat. Nothing else changes: the rest of herness (CLI, cockpit, tasks panel, `[herness]` messages, agent prompts) stays English by design.

`language` cannot simply be reused: it sets the language of versioned documents (spec, plan, commits, PR), and a project can have English documents with a French-speaking user (herness itself has no `language` line, so `'en'`).

## Goals

1. **New optional project setting `conversationLanguage`** in `ProjectConfigSchema`: a free language code (`'fr'`, `'en'`…), no default (absent means "not set").
2. **When set**, the orchestrator prompt tells the orchestrator, explicitly, to always reply to the user in that language: every message, including the ones that follow a `[herness]` message, whatever the language of the request, of the prompt or of the engine messages.
3. **When not set**, the orchestrator keeps following the user's language, with a firmer rule: the user's language is the language of the user's own messages, or at the start the language of the request's content (the ticket text once read, not its link); never infer it from the system prompt or from `[herness]` messages, which are always in English; keep it for every reply, including the ones that follow a `[herness]` message.
4. **Documentation**: the example config (`projects/example/config.ts`) shows the field (commented out, with its explanation), the README documents it (fields table and the "after update" advice next to `language: 'fr'`), and the init refinement prompt (`src/prompts/init.md`) lists it in its fields table.

## Non-goals

- Translating the CLI, the cockpit, the tasks panel, `[herness]` messages, the opening message or any agent prompt.
- A global (cross-project) setting or an environment variable.
- Changing what `language` covers (spec, plan, commits, PR).
- Rewriting the `orchestrator.md` of missions already started: the new prompt applies to missions created after the update.

## Anti-goals

- An orchestrator that still answers in English on a project with `conversationLanguage: 'fr'`, at the start (Wrike link, French ticket) or after a `[herness]` message.
- Losing any other rule of the orchestrator prompt.
- `herness init` writing `conversationLanguage` with a value that would force a language the user did not choose.

## Approaches

1. **Per-project `conversationLanguage` setting, firmer fallback rule** (chosen by the user): deterministic from the first message, even with a Wrike link; follows the existing `language` model. Cost: one line to add in each project config (funeo and herness for the user).
2. Firmer prompt only, no setting: nothing to configure, but still depends on the model guessing; at the start it often has no text from the user (Wrike link, English `[herness]` messages), which is exactly today's failure.
3. Global setting (`HERNESS_LANGUAGE` or a global config file): set once for all projects, but herness has no global config today, so the mechanism must be created, and it is less visible than a config line.

## Design

- `src/config/project.ts`: `conversationLanguage: z.string().optional()`.
- `src/prompts/orchestrator.md`: the sentence "You reply to the user in their language, the language of the request at the start." is replaced by a `{{conversation}}` placeholder; the rest of the first paragraph ("Write the spec and the plan in {{language}}.") stays.
- `src/lifecycle.ts` (`orchestratorPrompt`): builds the `conversation` value: the explicit rule of goal 2 with the configured code when `conversationLanguage` is set, the fallback rule of goal 3 otherwise.
- `herness init` does not write the field (`configSource` unchanged); the user adds it by hand. After the update, the user adds `conversationLanguage: 'fr'` to the funeo and herness configs (outside the code).

## Constraints

- Preflight green: `pnpm run typecheck`, `pnpm run test`.
- Text tests (prompt rendering, README, example config) updated with the new texts, not weakened; `test/prompts/render.test.ts` lists the new `conversation` key for the orchestrator template.

## Left to the builder

The exact English wording of both rules (faithful to goals 2 and 3), and of the comments and documentation lines.
