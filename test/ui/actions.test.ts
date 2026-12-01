import { writeSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { missionDir } from '../../src/paths.ts'
import { close, open, remove, refuse, restart, restartDetached, resume, startNew, validate, type ActionDeps, type Spawner } from '../../src/ui/actions.ts'
import type { MissionState } from '../../src/mission/state.ts'

function mk(over: Partial<ActionDeps> = {}, focused: string[] = []): ActionDeps {
  return {
    lifecycle: { e: { herdr: { workspaceFocus: async (id: string) => { focused.push(id) } } } as never },
    decide: (async () => {}) as never,
    resume: (async () => {}) as never,
    close: (async () => true) as never,
    remove: (async () => true) as never,
    start: (async () => 'm1') as never,
    cwd: '/x',
    ...over,
  }
}

test('validate posts a decision and returns its lines', async () => {
  const seen: unknown[] = []
  const d = mk({
    decide: (async (id: string, decision: string, opts: { gateId?: string; note?: string; isTTY: boolean; confirm: () => Promise<boolean>; out?: (l: string) => void }) => {
      seen.push([id, decision, opts.gateId, opts.note, opts.isTTY, await opts.confirm()])
      opts.out?.('decision posted')
    }) as never,
  })
  expect(await validate('m1', 'g1', 'ok', d)).toEqual({ ok: true, lines: ['decision posted'] })
  expect(seen).toEqual([['m1', 'approved', 'g1', 'ok', true, true]])
})

test('refuse without a note posts nothing', async () => {
  let called = false
  const d = mk({ decide: (async () => { called = true }) as never })
  expect(await refuse('m1', 'g1', '  ', d)).toEqual({ ok: false, lines: ['a note is required to reject'] })
  expect(called).toBe(false)
})

test('refuse posts refused and an exception becomes ok:false', async () => {
  const d = mk({ decide: (async () => { throw new Error('boom') }) as never })
  expect(await refuse('m1', 'g1', 'no', d)).toEqual({ ok: false, lines: ['boom'] })
})

test('close forwards closeMission confirmation question to confirm', async () => {
  const asked: string[] = []
  const d = mk({
    close: (async (_id: string, deps: { isTTY?: boolean; confirm?: (q: string) => Promise<boolean> }) => {
      expect(deps.isTTY).toBe(true)
      return deps.confirm!('sure?')
    }) as never,
  })
  const r = await close('m1', d, async (q) => { asked.push(q); return false })
  expect(asked).toEqual(['sure?'])
  expect(r.ok).toBe(false)
})

test('startNew returns the checkEnv error without throwing', async () => {
  const d = mk({ start: (async () => { throw new Error('incomplete environment') }) as never })
  expect(await startNew('text', d)).toEqual({ ok: false, lines: ['incomplete environment'] })
})

test('startNew returns the launch output without a duplicate line', async () => {
  const d = mk({ start: (async (_input: string, _cwd: string, deps: { out: (l: string) => void }) => { deps.out('Mission m1 started: herdr workspace "m1"'); return 'm1' }) as never })
  expect(await startNew('text', d)).toEqual({ ok: true, lines: ['Mission m1 started: herdr workspace "m1"'] })
})

test('resume and restart pass { restart } to resumeMission', async () => {
  const opts: unknown[] = []
  const d = mk({ resume: (async (_id: string, _deps: unknown, o: unknown) => { opts.push(o) }) as never })
  await resume('m1', d)
  await restart('m1', d)
  await resume('m1', d, { focus: false })
  await restart('m1', d, { focus: false })
  expect(opts).toEqual([{ restart: false }, { restart: true }, { restart: false, focus: false }, { restart: true, focus: false }])
})

test('open focuses the workspace, or returns a message', async () => {
  const focused: string[] = []
  const d = mk({}, focused)
  const s = { herdr: { workspace: 'w1', tabs: {}, panes: {} } } as unknown as MissionState
  expect((await open(s, d)).ok).toBe(true)
  expect(focused).toEqual(['w1'])
  const none = { herdr: { tabs: {}, panes: {} } } as unknown as MissionState
  expect(await open(none, d)).toEqual({ ok: false, lines: ['unknown herdr workspace'] })
})

test('restartDetached spawns detached herness resume --restart via node, output in a log; a spawn error becomes ok:false', async () => {
  const home = await mkdtemp(join(tmpdir(), 'herness-'))
  process.env.HERNESS_HOME = home
  try {
    const seen: unknown[] = []
    const spawn: Spawner = (cmd, args, opts) => {
      seen.push([cmd, args, opts])
      writeSync(opts.stdio[1], 'restart output\n')
      return { unref: () => seen.push('unref'), once: (ev: string, fn: (e?: Error) => void) => { if (ev === 'spawn') fn() } }
    }
    const r = await restartDetached('m1', spawn, () => new Date('2026-11-02T10:11:12.000Z'))
    const log = join(missionDir('m1'), 'logs', 'restart-2026-11-02T10-11-12-000Z.log')
    expect(r).toEqual({ ok: true, lines: [`restart started (this panel will relaunch); log: ${log}`] })
    const [cmd, args, opts] = seen[0] as [string, string[], { detached: boolean; stdio: unknown[] }]
    expect(cmd).toBe('node')
    expect(args[0]).toMatch(/bin\/herness\.js$/)
    expect(args.slice(1)).toEqual(['resume', 'm1', '--restart'])
    expect(opts.detached).toBe(true)
    expect(opts.stdio[0]).toBe('ignore')
    expect(typeof opts.stdio[1]).toBe('number')
    expect(opts.stdio[2]).toBe(opts.stdio[1])
    expect(seen[1]).toBe('unref')
    expect(await readFile(log, 'utf8')).toBe('restart output\n')
    const bad: Spawner = () => ({ unref: () => {}, once: (ev: string, fn: (e?: Error) => void) => { if (ev === 'error') fn(new Error('node not found')) } })
    expect(await restartDetached('m1', bad)).toEqual({ ok: false, lines: ['node not found'] })
  } finally {
    delete process.env.HERNESS_HOME
    await rm(home, { recursive: true, force: true })
  }
})

test('remove deletes without asking again: confirmation already happened in the UI', async () => {
  const seen: unknown[] = []
  const d = mk({
    remove: (async (id: string, deps: { out?: (l: string) => void }, o: { force?: boolean }) => {
      seen.push([id, o.force])
      deps.out?.(`Mission ${id} deleted.`)
      return true
    }) as never,
  })
  expect(await remove('m1', d)).toEqual({ ok: true, lines: ['Mission m1 deleted.'] })
  expect(seen).toEqual([['m1', true]])
})

test('startNew forwards the note to startMission', async () => {
  const seen: unknown[] = []
  const d = mk({ start: (async (input: string, _cwd: string, _deps: unknown, o: { note?: string }) => { seen.push([input, o.note]); return 'm1' }) as never })
  await startNew('link', d, 'detail')
  await startNew('link', d)
  expect(seen).toEqual([['link', 'detail'], ['link', undefined]])
})

test('startNew forwards a base, and a note without a base stays { note }', async () => {
  const seen: unknown[] = []
  const d = mk({ start: (async (_input: string, _cwd: string, _deps: unknown, o: { note?: string; base?: string }) => { seen.push(o); return 'm1' }) as never })
  await startNew('x', d, undefined, 'chantier/xyz')
  await startNew('x', d, 'detail')
  expect(seen).toEqual([{ base: 'chantier/xyz' }, { note: 'detail' }])
})
