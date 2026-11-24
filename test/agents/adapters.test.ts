import { describe, expect, it, vi } from 'vitest';
import { AgentRunner, agentArgs, type AgentApi } from '../../src/agents/adapters.js';

const base = { model: 'm', worktree: '/wt', missionDir: '/home/u/missions/42' };
const orch = { ...base, permissionMode: 'auto' as const };

describe('agentArgs', () => {
  it('the orchestrator receives its MCP server, its system prompt and the ban on herness approve', () => {
    const r = agentArgs('orchestrator', { ...orch, mcpConfigPath: '/m/mcp.json', systemPromptPath: '/m/p.md', sessionId: 'sid-1' });
    expect(r.kind).toBe('claude');
    expect(r.args).toEqual([
      '--model', 'm', '--effort', 'high', '--permission-mode', 'auto', '--session-id', 'sid-1',
      '--mcp-config', '/m/mcp.json', '--append-system-prompt-file', '/m/p.md',
      '--add-dir', '/home/u/missions/42', '--name', 'herness-42',
      '--disallowedTools', 'Bash(herness approve:*)', 'Bash(herness reject:*)', 'Edit(//home/u/missions/42/inbox/**)',
      'Bash(herdr:*)', 'Bash(script:*)', 'Bash(unbuffer:*)',
    ]);
  });

  it('the orchestrator applies the configured permission mode', () => {
    const r = agentArgs('orchestrator', { ...base, permissionMode: 'acceptEdits' });
    expect(r.args[r.args.indexOf('--permission-mode') + 1]).toBe('acceptEdits');
  });

  it('the orchestrator without a permission mode is refused', () => {
    expect(() => agentArgs('orchestrator', base)).toThrow('permission mode');
  });

  it('a resumed orchestrator uses --resume with the same session id', () => {
    const r = agentArgs('orchestrator', { ...orch, mcpConfigPath: '/m/mcp.json', systemPromptPath: '/m/p.md', sessionId: 'sid-1', resume: true });
    expect(r.args).toContain('--resume');
    expect(r.args[r.args.indexOf('--resume') + 1]).toBe('sid-1');
    expect(r.args).not.toContain('--session-id');
  });

  it('the reviewer is in dontAsk and can write only in the mission directory', () => {
    const r = agentArgs('reviewer', base);
    expect(r.kind).toBe('claude');
    expect(r.args).toEqual([
      '--model', 'm', '--effort', 'high', '--permission-mode', 'dontAsk',
      '--add-dir', '/home/u/missions/42',
      '--allowedTools', 'Read', 'Grep', 'Glob', 'Edit(//home/u/missions/42/**)',
      'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git show:*)',
    ]);
  });

  it('the diagnostician has the reviewer rights plus read-only git, without fetch or branch', () => {
    const r = agentArgs('diagnostic', base);
    const reviewer = agentArgs('reviewer', base).args;
    expect(r.kind).toBe('claude');
    expect(r.args).toEqual(expect.arrayContaining(reviewer));
    expect(r.args).toEqual(expect.arrayContaining([
      'Bash(git rev-parse:*)', 'Bash(git merge-base:*)', 'Bash(git status:*)', 'Bash(git rev-list:*)',
      'Bash(git reflog)', 'Bash(git reflog show:*)', 'Bash(git ls-files:*)', 'Bash(git blame:*)',
      'Bash(git cat-file:*)', 'Bash(git for-each-ref:*)',
    ]));
    expect(r.args.filter((a) => /^Bash\(git (fetch|branch|checkout|reset)|^Bash\(git reflog:\*\)/.test(a))).toEqual([]);
  });

  it('the implementer is a cursor agent with --force --trust on the requested model', () => {
    expect(agentArgs('implementer', { ...base, model: 'grok-4.7-high' })).toEqual({ kind: 'cursor', args: ['--model', 'grok-4.7-high', '--force', '--trust'] });
  });
});

function fake(outcome: string, state = 'working', tail = 'output', waitOutcome = outcome) {
  const calls: string[] = [];
  const api: AgentApi = {
    agentStart: async (n, k, p, a, t) => void calls.push(`start ${n} ${k} ${p} ${a.join(' ')} ${t}`),
    agentPrompt: async (n, text, o) => (calls.push(`prompt ${n} ${text} ${o.wait} ${o.timeoutMs}`), outcome as never),
    agentWait: async (n, o) => (calls.push(`wait ${n} ${o.until.join(',')} ${o.timeoutMs}`), waitOutcome as never),
    agentGet: async (n) => (calls.push(`get ${n}`), { state }),
    agentRead: async (n, l) => (calls.push(`read ${n} ${l}`), tail),
    paneSendKeys: async (p, ...k) => void calls.push(`keys ${p} ${k.join(' ')}`),
  };
  return { api, calls };
}

describe('AgentRunner', () => {
  it('start launches the agent with its arguments', async () => {
    const { api, calls } = fake('idle');
    await new AgentRunner(api, () => {}).start('a', 'implementer', 'w:p1', { kind: 'cursor', args: ['--force'] });
    expect(calls[0]).toMatch(/^start a cursor w:p1 --force \d+$/);
  });

  it('ask returns done on idle and done, blocked on blocked', async () => {
    for (const [o, e] of [['idle', 'done'], ['done', 'done'], ['blocked', 'blocked']] as const) {
      const { api, calls } = fake(o);
      expect(await new AgentRunner(api, () => {}).ask('a', '/p/brief.md', 5000)).toBe(e);
      expect(calls[0]).toBe('prompt a Read and fully execute the file /p/brief.md true 5000');
    }
  });

  it('ask returns stalled without resending the prompt', async () => {
    const { api, calls } = fake('stalled');
    const logs: string[] = [];
    expect(await new AgentRunner(api, (m) => logs.push(m)).ask('a', '/p/brief.md', 5000)).toBe('stalled');
    expect(calls.filter((c) => c.startsWith('prompt'))).toHaveLength(1);
    expect(calls).toContain('get a');
    expect(calls.some((c) => c.startsWith('read a'))).toBe(true);
    expect(logs.join('\n')).toContain('output');
  });

  it('nudge sends Enter when the brief is still in the input, then waits for the agent', async () => {
    const { api, calls } = fake('idle', 'working', '> Read and fully execute the file /p/x/brief.md', 'idle');
    expect(await new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/x/brief.md', 5000)).toBe('done');
    const keysAt = calls.indexOf('keys w:p1 Enter');
    const waitAt = calls.indexOf('wait a idle,done,blocked 5000');
    expect(keysAt).toBeGreaterThanOrEqual(0);
    expect(waitAt).toBeGreaterThan(keysAt);
    expect(calls.some((c) => c.startsWith('prompt'))).toBe(false);
  });

  it('nudge sends nothing when the brief is not visible', async () => {
    const { api, calls } = fake('idle', 'working', 'something else');
    expect(await new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/x/brief.md', 5000)).toBe('absent');
    expect(calls.some((c) => c.startsWith('keys'))).toBe(false);
    expect(calls.some((c) => c.startsWith('wait'))).toBe(false);
  });

  it('nudge ignores a file name quoted without the brief sentence', async () => {
    const { api, calls } = fake('idle', 'working', 'previous output: read brief.md');
    expect(await new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/x/brief.md', 5000)).toBe('absent');
    expect(calls.some((c) => c.startsWith('keys'))).toBe(false);
    expect(calls.some((c) => c.startsWith('wait'))).toBe(false);
  });

  it('nudge returns timeout without calling wait if the agent stays idle after Enter', async () => {
    vi.useFakeTimers();
    try {
      const { api, calls } = fake('idle', 'idle', '> Read and fully execute the file /p/brief.md', 'done');
      const pending = new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/brief.md', 5000);
      await vi.runAllTimersAsync();
      expect(await pending).toBe('timeout');
      expect(calls.filter((c) => c.startsWith('keys'))).toHaveLength(1);
      expect(calls.some((c) => c.startsWith('wait'))).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('nudge waits for the agent as soon as working or blocked activity appears within the guard', async () => {
    vi.useFakeTimers();
    try {
      const states = ['idle', 'idle', 'blocked'];
      const { api, calls } = fake('idle', 'idle', '> Read and fully execute the file /p/brief.md', 'blocked');
      api.agentGet = async (n) => (calls.push(`get ${n}`), { state: states.shift() ?? 'blocked' });
      const pending = new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/brief.md', 5000);
      await vi.runAllTimersAsync();
      expect(await pending).toBe('blocked');
      const waitAt = calls.indexOf('wait a idle,done,blocked 5000');
      const getsBeforeWait = calls.slice(0, waitAt).filter((c) => c.startsWith('get')).length;
      expect(getsBeforeWait).toBeGreaterThanOrEqual(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('nudge returns timeout if the agent stays stalled after Enter', async () => {
    const { api, calls } = fake('stalled', 'working', '> Read and fully execute the file /p/brief.md', 'stalled');
    expect(await new AgentRunner(api, () => {}).nudge('a', 'w:p1', '/p/brief.md', 5000)).toBe('timeout');
    expect(calls.filter((c) => c.startsWith('keys'))).toHaveLength(1);
  });

  it('ask treats an unknown status as a timeout', async () => {
    const { api, calls } = fake('sent');
    expect(await new AgentRunner(api, () => {}).ask('a', '/p/b.md', 1)).toBe('timeout');
    expect(calls.filter((c) => c.startsWith('prompt'))).toHaveLength(1);
  });

  it('wait waits without sending anything, with the same mapping as ask', async () => {
    for (const [o, e] of [['idle', 'done'], ['done', 'done'], ['blocked', 'blocked'], ['timeout', 'timeout']] as const) {
      const { api, calls } = fake(o);
      expect(await new AgentRunner(api, () => {}).wait('a', 5000)).toBe(e);
      expect(calls[0]).toBe('wait a idle,done,blocked 5000');
      expect(calls.some((c) => c.startsWith('prompt'))).toBe(false);
    }
  });
});
