import zhCN from "./zh-CN.json";

const catalog: Readonly<Record<string, string>> = zhCN;

type Replacement = string | ((...matches: string[]) => string);
type Rule = readonly [RegExp, Replacement];

function pattern(source: RegExp, replacement: Replacement): Rule {
  return [new RegExp(source.source, source.flags), replacement];
}

// Dynamic interface copy that cannot be represented by one exact dictionary
// entry. These rules only run on strings passed explicitly to the native
// translator, never on task, agent, project or comment content.
const RULES: readonly Rule[] = [
  pattern(/^(\d+) agents?$/i, "$1 个 Agent"),
  pattern(/^(\d+) decisions?$/i, "$1 个决策"),
  pattern(/^(\d+) unread(?: chats?)?$/i, "$1 条未读"),
  pattern(/^(\d+) unread messages? from (.+)$/i, "来自 $2 的 $1 条未读消息"),
  pattern(/^(\d+) running, (\d+) paused, (\d+) errors$/i, "$1 运行中，$2 已暂停，$3 异常"),
  pattern(/^(\d+) open, (\d+) blocked$/i, "$1 待处理，$2 已阻塞"),
  pattern(/^(\d+) tasks? (?:is|are) blocked\.?$/i, "$1 个任务已阻塞。"),
  pattern(/^(\d+) tasks? (?:is|are) waiting to run once you connect a model provider\.$/i, "连接模型服务商后，$1 个任务将等待运行。"),
  pattern(/^(\d+) imported agents? (?:is|are) paused and will not run\.$/i, "$1 个导入的 Agent 已暂停，不会运行。"),
  pattern(/^(\d+) agents? paused · (\d+) projects? paused$/i, "$1 个 Agent 已暂停 · $2 个项目已暂停"),
  pattern(/^(\d+) agent\(s\) attached\.$/i, "已关联 $1 个 Agent。"),
  pattern(/^(\d+) agents? with access$/i, "$1 个 Agent 有访问权限"),
  pattern(/^(\d+) tools? · (.+)$/i, "$1 个工具 · $2"),
  pattern(/^(\d+) tasks?$/i, "$1 个任务"),
  pattern(/^(\d+) projects?$/i, "$1 个项目"),
  pattern(/^(\d+) routines?$/i, "$1 个例行任务"),
  pattern(/^(\d+) runs?$/i, "$1 次运行"),
  pattern(/^(\d+) files?$/i, "$1 个文件"),
  pattern(/^(\d+) messages?$/i, "$1 条消息"),
  pattern(/^(\d+) secrets?$/i, "$1 个密钥"),
  pattern(/^(\d+)m ago$/, "$1 分钟前"),
  pattern(/^(\d+)h ago$/, "$1 小时前"),
  pattern(/^(\d+)d ago$/, "$1 天前"),
  pattern(/^(\d+)w ago$/, "$1 周前"),
  pattern(/^(\d+)mo ago$/, "$1 个月前"),
  pattern(/^Finished (.+ ago)$/, (_, time) => `完成于 ${relativeTime(time)}`),
  pattern(/^Updated (.+ ago)$/, (_, time) => `更新于 ${relativeTime(time)}`),
  pattern(/^Succeeded (.+ ago)$/, (_, time) => `成功于 ${relativeTime(time)}`),
  pattern(/^Failed (.+ ago)$/, (_, time) => `失败于 ${relativeTime(time)}`),
  pattern(/^Last successful run (.+ ago)$/, (_, time) => `上次成功运行于 ${relativeTime(time)}`),
  pattern(/^Running, started (.+ ago)$/, (_, time) => `运行中，开始于 ${relativeTime(time)}`),
  pattern(/^Open (.+) organization switcher$/, "打开 $1 组织切换器"),
  pattern(/^Open actions for (.+)$/, "打开 $1 的操作"),
  pattern(/^Set by (.+)$/, "由 $1 设置"),
  pattern(/^Select (.+)$/i, "选择 $1"),
  pattern(/^Pin (.+)$/, "将 $1 固定到侧边栏"),
  pattern(/^Unpin (.+)$/, "取消固定 $1"),
  pattern(/^Chat with (.+)$/, "与 $1 对话"),
  pattern(/^Open chat with (.+)$/, "打开与 $1 的对话"),
  pattern(/^Open ([A-Z0-9-]+): (.+)$/, "打开 $1：$2"),
  pattern(/^Open (.+) harness settings$/, "打开 $1 的 Harness 设置"),
  pattern(/^(.+) avatar$/, "$1 头像"),
  pattern(/^(.+) is still being set up\.$/, "$1 仍在配置中。"),
  pattern(/^(\d+) selected$/, "已选择 $1 个"),
  pattern(/^(\d+) hidden by filters$/, "已筛选隐藏 $1 个"),
  pattern(/^(\d+) of (\d+) selected$/, "已选择 $1 / $2 个"),
  pattern(/^Edit (\d+) (.+)$/, "编辑 $1 个 $2"),
  pattern(/^Attempt (\d+) of (\d+)$/, "第 $1 次尝试，共 $2 次"),
  pattern(/^Automatic retries used up$/, "自动重试次数已用完"),
  pattern(/^(\d+) failed in the last 2 days$/, "最近 2 天有 $1 次失败"),
  pattern(/^(\d+) enabled$/, "已启用 $1 个"),
  pattern(/^Open task (.+)$/, "打开任务 $1"),
  pattern(/^Unread messages? from (.+)$/i, "来自 $1 的未读消息"),
  pattern(/^Change view — currently All tasks$/, "切换视图：当前为全部任务"),
  pattern(/^Change view — currently Mine$/, "切换视图：当前为我的任务"),
  pattern(/^Change view — currently (.+)$/, "切换视图：当前为 $1"),
  pattern(/^All agents in this organization are paused — nothing will run\.$/, "此组织中的全部 Agent 已暂停，不会运行任何任务。"),
];

function relativeTime(value: string): string {
  return value.replace(/^(\d+)(m|h|d|w|mo) ago$/, (_, amount: string, unit: string) => {
    const suffix = { m: "分钟前", h: "小时前", d: "天前", w: "周前", mo: "个月前" }[unit] ?? unit;
    return `${amount} ${suffix}`;
  });
}

function translateStatus(source: string): string {
  if (source === "Blocked") return "已阻塞";
  if (!source.startsWith("Blocked · ")) return source;
  const rest = source.slice("Blocked · ".length);
  const combined = /^(.+); (\d+) covered by active work$/.exec(rest);
  if (combined) {
    const attention = translateStatus(`Blocked · ${combined[1]}`).replace(/^已阻塞 · /, "");
    return `已阻塞 · ${attention}；${combined[2]} 项由活动工作覆盖`;
  }
  const replacements: ReadonlyArray<readonly [RegExp, string]> = [
    [/^waiting on active sub-task (.+)$/, "等待活动子任务 $1"],
    [/^waiting on 1 active sub-task$/, "等待 1 个活动子任务"],
    [/^waiting on (\d+) active sub-tasks$/, "等待 $1 个活动子任务"],
    [/^covered by active dependency (.+)$/, "由活动依赖 $1 覆盖"],
    [/^covered by 1 active dependency$/, "由 1 个活动依赖覆盖"],
    [/^covered by (\d+) active dependencies$/, "由 $1 个活动依赖覆盖"],
    [/^review stalled on (.+)$/, "评审停滞于 $1"],
    [/^review stalled with no clear next step$/, "评审停滞，暂无明确下一步"],
    [/^(\d+) reviews stalled with no clear next step$/, "$1 项评审停滞，暂无明确下一步"],
    [/^1 unresolved blocker needs attention$/, "1 个未解决阻塞项需要关注"],
    [/^(\d+) unresolved blockers need attention$/, "$1 个未解决阻塞项需要关注"],
    [/^1 blocker needs attention$/, "1 个阻塞项需要关注"],
    [/^(\d+) blockers need attention$/, "$1 个阻塞项需要关注"],
    [/^0 blockers need attention$/, "0 个阻塞项需要关注"],
    [/^covered by active work$/, "由活动工作覆盖"],
    [/^stale$/, "已过期"],
  ];
  for (const [regex, replacement] of replacements) {
    if (regex.test(rest)) return `已阻塞 · ${rest.replace(regex, replacement)}`;
  }
  return `已阻塞 · ${rest}`;
}

function translateRecovery(source: string): string {
  const match = /^Attempt (\d+) of (\d+) · (.+)$/.exec(source);
  if (!match) return source;
  const offset = (value: string): string => {
    if (value === "now") return "现在";
    const relative = /^in (\d+)(m|h|d|w)$/.exec(value);
    if (!relative) return value;
    return `${relative[1]} ${{ m: "分钟", h: "小时", d: "天", w: "周" }[relative[2]]}后`;
  };
  const rest = match[3]
    .replace(/^attempt running now$/, "当前正在尝试")
    .replace(/^retries used up$/, "重试次数已用完")
    .replace(/^next try now$/, "立即重试")
    .replace(/^next try (.+)$/, (_, value: string) => `下次重试 ${offset(value)}`)
    .replace(/^retry missed (.+)$/, (_, value: string) => `已错过重试 ${offset(value)}`)
    .replace(/^retry missed$/, "已错过重试");
  return `第 ${match[1]} 次尝试，共 ${match[2]} 次 · ${rest}`;
}

function interpolate(source: string, values?: Record<string, unknown>): string {
  if (!values) return source;
  return source.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name: string) =>
    values[name] === undefined ? whole : String(values[name]));
}

/** Lookup for native `t()` calls. Callers opt in explicitly, so user-authored
 * task titles, descriptions, comments and Markdown never pass through here. */
export function translateInterface(source: string, values?: Record<string, unknown>): string {
  const text = interpolate(source, values);
  const exact = catalog[text];
  if (exact !== undefined) return exact;
  if (/^[\d,.$+-]/.test(text)) {
    for (const [regex, replacement] of RULES) {
      if (!regex.test(text)) continue;
      const result = typeof replacement === "function"
        ? text.replace(regex, replacement as (...args: string[]) => string)
        : text.replace(regex, replacement);
      if (result !== text) return result;
    }
  }
  return translateRecovery(translateStatus(text));
}

export function hasInterfaceTranslation(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(catalog, text);
}
