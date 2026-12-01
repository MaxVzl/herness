import type { Effects, EngineHerdr, Agents } from '../src/engine/effects.ts'
import type * as gitModule from '../src/git/git.ts'
import type * as forgeModule from '../src/forge/github.ts'
import type { PromptOutcome } from '../src/herdr/client.ts'
import type { RunResult } from '../src/exec.ts'
import { signals, timing } from '../src/herdr/layout.ts'
import { FakeHerdr } from './herdr/fake.ts'

// Engine tests do not wait and never send a real signal.
timing.retireDelayMs = 0
timing.pollMs = 0
signals.kill = () => {
  throw new Error('a real signal is forbidden in tests')
}

export type Call = { fn: string; args: unknown[] }
type Fn = (...a: any[]) => any

/** Scripted replies in order; the last one is repeated afterwards. */
export function seq<T>(...values: T[]): () => T {
  let i = 0
  return () => values[Math.min(i++, values.length - 1)] as T
}

/** Full herdr fake: the `FakeHerdr` layout, plus agents and notifications. */
export class FakeEngineHerdr extends FakeHerdr {
  started = new Set<string>()
  async agentStart(name: string, _kind: string, _pane: string, _args: string[], _timeoutMs: number): Promise<void> {
    this.started.add(name)
  }
  async agentPrompt(_name: string, _text: string, opts: { wait: boolean; timeoutMs?: number }): Promise<PromptOutcome> {
    return opts.wait ? 'idle' : 'sent'
  }
  async agentWait(_name: string, _opts: { until: ('idle' | 'done' | 'blocked')[]; timeoutMs: number }): Promise<PromptOutcome> {
    return 'idle'
  }
  async agentGet(name: string): Promise<{ state: string } | null> {
    return this.started.has(name) ? { state: 'idle' } : null
  }
  async agentRead(_name: string, _lines: number): Promise<string> {
    return ''
  }
  async notify(_title: string, _body: string, _sound: 'done' | 'request'): Promise<void> {}
  override async paneSendKeys(pane: string, ...keys: string[]): Promise<void> {
    const agent = this.pane(pane).agent
    await super.paneSendKeys(pane, ...keys)
    if (keys.includes('ctrl+c') && agent && this.pane(pane).agent === undefined) this.started.delete(agent)
  }
}

const HERDR_METHODS = [
  'workspaceList', 'worktreeCreate', 'workspaceFocus', 'workspaceClose', 'tabList', 'tabCreate', 'tabRename', 'tabFocus',
  'paneList', 'paneSplit', 'paneRename', 'paneRun', 'paneWaitOutput', 'paneLayout', 'paneProcessInfo', 'paneSendKeys', 'paneCurrent',
  'agentStart', 'agentPrompt', 'agentWait', 'agentGet', 'agentRead', 'notify',
] as const satisfies readonly (keyof EngineHerdr)[]

export interface FakeOverrides {
  herdr?: Partial<EngineHerdr>
  agents?: Partial<Agents>
  git?: Partial<typeof gitModule>
  forge?: Partial<typeof forgeModule>
  runInPane?: Effects['runInPane']
  run?: Effects['run']
  now?: () => Date
  sleep?: Effects['sleep']
}

export interface FakeEffects extends Effects {
  herdr: FakeEngineHerdr
  /** Every call, in order: `herdr.agentPrompt`, `git.commitFiles`, `runInPane`, `run`, `sleep`… */
  calls: Call[]
  /** Arguments of each call to `fn`. */
  callsOf(fn: string): unknown[][]
}

const ok: RunResult = { stdout: '', stderr: '', exitCode: 0 }

/**
 * Fake effects: each call is recorded in `calls`, and each function returns a default reply
 * (success) that `overrides` replaces. `seq(...)` scripts successive replies.
 */
export function fakeEffects(overrides: FakeOverrides = {}): FakeEffects {
  const calls: Call[] = []
  const rec = <F extends Fn>(fn: string, impl: F): F =>
    ((...args: unknown[]) => {
      calls.push({ fn, args })
      return impl(...args)
    }) as F
  const wrapAll = <T extends object>(prefix: string, base: T, over: Partial<T> = {}): T => {
    const out = {} as T
    for (const k of Object.keys(base) as (keyof T)[]) {
      const f = (over[k] ?? base[k]) as Fn
      out[k] = rec(`${prefix}.${String(k)}`, f) as T[keyof T]
    }
    return out
  }

  const herdr = new FakeEngineHerdr()
  for (const m of HERDR_METHODS) {
    const impl = ((overrides.herdr?.[m] as Fn | undefined) ?? (herdr[m] as Fn).bind(herdr))
    ;(herdr as unknown as Record<string, Fn>)[m] = rec(`herdr.${m}`, impl)
  }

  const git: typeof gitModule = {
    headSha: async () => 'sha-head',
    currentBranch: async () => 'herness/provisoire',
    isClean: async () => false,
    renameBranch: async () => {},
    fetchMain: async () => {},
    refExists: async () => true,
    fetchBranch: async () => {},
    // Default: no remote branch, the local branch is kept.
    localOnlyCommits: async () => null,
    deleteBranch: async () => {},
    identity: async () => ({ name: 'Moi', email: 'moi@example.com' }),
    controlCommits: async () => ({ ok: true, commits: 1 }),
    diffPackage: async (_wt, base) => ({ base, head: 'sha-head', commits: 1 }),
    commitFiles: async () => 'sha-commit',
    push: async () => {},
    mergeBase: async () => 'sha-base',
    changedFiles: async () => [],
    branchFiles: async () => [],
    worktreeAddDetached: async () => {},
    worktreeRemove: async () => {},
    rebaseOnto: async () => ({ ok: true, changedCode: false }),
    unpushedCount: async () => 1,
    isAncestor: async () => true,
  }
  const forge: typeof forgeModule = {
    readIssue: async () => ({ title: 'titre', body: 'corps', comments: [] }),
    createPr: async () => 'https://github.com/o/r/pull/1',
    findPr: async () => null,
  }
  const agents: Agents = {
    // A started agent is visible to `herdr.agentGet`, as with the real `AgentRunner`.
    start: async (name: string, _role: string, pane: string) => {
      herdr.started.add(name)
      const p = herdr.pane(pane)
      p.busy = true
      p.agent = name
    },
    ask: async () => 'done',
    wait: async () => 'done',
    nudge: async () => 'absent',
  }

  return {
    herdr,
    agents: wrapAll('agents', agents, overrides.agents),
    git: wrapAll('git', git, overrides.git),
    forge: wrapAll('forge', forge, overrides.forge),
    runInPane: rec('runInPane', overrides.runInPane ?? (async () => ({ exitCode: 0, logPath: '/dev/null', tail: '', durationMs: 1 }))),
    // By default everything succeeds, including environment checks (`cursor-agent status` connected).
    run: rec('run', overrides.run ?? (async (cmd: string) => (cmd === 'cursor-agent' ? { ...ok, stdout: 'Logged in' } : ok))),
    now: overrides.now ?? (() => new Date('2026-10-29T10:00:00Z')),
    sleep: rec('sleep', overrides.sleep ?? (async () => {})),
    calls,
    callsOf: (fn) => calls.filter((c) => c.fn === fn).map((c) => c.args),
  }
}
