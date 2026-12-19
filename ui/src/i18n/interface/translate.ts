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
  pattern(/^Finished (.+)$/, (_, time) => `完成于 ${time}`),
  pattern(/^Started (.+)$/, (_, time) => `开始于 ${time}`),
  pattern(/^Queued (.+)$/, (_, time) => `排队于 ${time}`),
  pattern(/^(\d+) more active\/recent runs?$/, "$1 条更多活动或近期运行"),
  pattern(/^(\d+) active$/, "$1 个活动"),
  pattern(/^(\d+) recent$/, "$1 个近期"),
  pattern(/^(\d+) failed$/, "$1 个失败"),
  pattern(/^(\d+) succeeded$/, "$1 个成功"),
  pattern(/^(\d+) recovered$/, "$1 个已恢复"),
  pattern(/^(\d+) paused$/, "$1 个已暂停"),
  pattern(/^(\d+) blocked$/, "$1 个已阻塞"),
  pattern(/^(\d+) errors?$/, "$1 个异常"),
  pattern(/^(\d+) running$/, "$1 个运行中"),
  pattern(/^(\d+) open$/, "$1 个待处理"),
  pattern(/^(\d+) pending$/, "$1 个待处理"),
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
  pattern(/^How (.+) runs: harness, model and environment\.$/, "「$1」的运行方式：Harness、模型与环境。"),
  pattern(/^What (.+) may do without asking, and where\.$/, "$1 无需询问即可执行的操作及其范围。"),
  pattern(/^Everything (.+) did and everything done to (.+)\.$/, (_, a, b) => `「${a}」的全部操作以及针对「${b}」的全部操作。`),
  pattern(/^Every execution of (.+), newest first\.$/, "$1 的全部执行记录，最新在前。"),
  pattern(/^What (.+) spent, by model\.$/, "$1 的支出（按模型统计）。"),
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

  // Budget policy card dynamic copy.
  pattern(/^Soft alert at (\d+(?:\.\d+)?)%$/, "软提醒阈值 $1%"),
  pattern(/^(\d+(?:\.\d+)?)% of limit$/, "已达上限的 $1%"),
  pattern(/^Budget utilization: (\d+)% used$/, "预算使用率：已使用 $1%"),
  pattern(/^Attempted starts \((.+)\)$/, (_, window) => `已尝试启动（${trWindowShort(window)}）`),
  pattern(/^(\d+) completed runs await accounting\.$/, "$1 次已完成的运行等待核算。"),
  pattern(/^(\d+) usage events are unpriced\. Known spend excludes their unknown cost\.$/, "$1 条用量事件尚未定价。已知支出不包含其未知成本。"),
  pattern(/^(\d+) run$/, "$1 次运行"),
  pattern(/^(\d+) runs$/, "$1 次运行"),
  pattern(/^(.+) attempted-run cap$/, (_, window) => `${trWindowShort(window)}已尝试运行次数上限`),
  pattern(/^(.+) budget$/, (_, window) => `${trWindowShort(window)}预算`),
  // Agent lifecycle failures.
  pattern(/^Agent verification failed$/, "Agent 验证失败"),
  pattern(/^Agent preparation failed$/, "Agent 准备失败"),
  pattern(/^Agent pause failed$/, "Agent 暂停失败"),
  pattern(/^Agent resume failed$/, "Agent 恢复失败"),
  pattern(/^Agent termination failed$/, "Agent 终止失败"),
  pattern(/^Agent cleanup failed$/, "Agent 清理失败"),
  pattern(/^Execution configuration check: (.+?) failed\. (.+?)(?: Automatic verification is paused\. Update Configuration or choose Retry now\.)?$/, (_, step, reason) => `执行配置检查：${trStep(step)}失败。${trReason(reason)}自动验证已暂停。请更新配置或选择“立即重试”。`),
  pattern(/^Execution configuration check failed\. (.+?)(?: Automatic verification is paused\. Update Configuration or choose Retry now\.)?$/, (_, reason) => `执行配置检查失败。${trReason(reason)}自动验证已暂停。请更新配置或选择“立即重试”。`),
  pattern(/^Execution configuration check failed\.$/, "执行配置检查失败。"),
  pattern(/^Agent (preparation|verification|pause|resume|termination|resource cleanup) failed\. (.+?)(?: Automatic verification is paused\. Update Configuration or choose Retry now\.)?$/, (_, phase, reason) => `Agent ${trPhase(phase)}失败。${trReason(reason)}`),
  pattern(/^Agent (preparation|verification|pause|resume|termination|resource cleanup) failed\. Execution configuration check failed\. (.+?)(?: Automatic verification is paused\. Update Configuration or choose Retry now\.)?$/, (_, phase, reason) => `Agent ${trPhase(phase)}失败。执行配置检查失败。${trReason(reason)}`),
  pattern(/^Execution configuration check failed\. Authentication failed\.$/, "执行配置检查失败。身份验证失败。"),
  pattern(/^Automatic verification is paused\. Update Configuration or choose Retry now\.$/, "自动验证已暂停。请更新配置或选择“立即重试”。"),
  // Connection access defaults summary (identity + reach).
  pattern(/^No sign-in needed, (.+)\.$/, (_, reach) => `无需登录，${trReach(reach)}。`),
  pattern(/^Connects as you, (.+)\.$/, (_, reach) => `以你的身份连接，${trReach(reach)}。`),
  pattern(/^Connects as a dedicated agent account, (.+)\.$/, (_, reach) => `以专用 Agent 账户连接，${trReach(reach)}。`),
  pattern(/^Connects for everyone in your organization, (.+)\.$/, (_, reach) => `为组织内所有成员连接，${trReach(reach)}。`),
  pattern(/^Retry now checks the saved configuration again immediately\.$/, "“立即重试”会马上重新检查已保存的配置。"),
  // Connection method labels that embed the app name.
  pattern(/^Sign in with (.+)$/, (_, name) => `使用 ${name} 登录`),
  pattern(/^Sign in to (.+)$/, (_, name) => `登录 ${name}`),
  pattern(/^Connect (.+)$/, (_, name) => `连接 ${name}`),
  pattern(/^Use a (.+) API key$/, (_, name) => `使用 ${name} API Key`),
  pattern(/^Use your own (.+) OAuth app$/, (_, name) => `使用你自己的 ${name} OAuth 应用`),
  pattern(/^Use a personal API key$/, "使用个人 API Key"),
  pattern(/^Use an API key$/, "使用 API Key"),
  pattern(/^Use the Paperclip robot account$/, "使用 Paperclip 机器人账号"),
  pattern(/^Use this connection as an agent tool$/, "将此连接用作 Agent 工具"),
  pattern(/^Connect (.+) with an API key$/, (_, name) => `使用 API Key 连接 ${name}`),
  pattern(/^Reconnect (.+)$/, (_, name) => `重新连接 ${name}`),
];


function trReach(reach: string): string {
  const map: Record<string, string> = {
    "agent access stays as it is": "Agent 访问权限保持不变",
    "available to the agent that asked for it": "仅对发起请求的 Agent 可用",
    "available only to the chosen agent": "仅对所选的 Agent 可用",
    "choose the one agent that uses it": "请选择使用该连接的唯一 Agent",
    "available to all agents": "对所有 Agent 可用",
    "no agents selected yet": "尚未选择 Agent",
  };
  if (map[reach]) return map[reach];
  const selected = /^available to (\d+) selected agents?$/.exec(reach);
  if (selected) return `对所选的 ${selected[1]} 个 Agent 可用`;
  return reach;
}

function trPhase(phase: string): string {
  const map: Record<string, string> = { preparation: "准备", verification: "验证", pause: "暂停", resume: "恢复", termination: "终止", "resource cleanup": "资源清理" };
  return map[phase] ?? phase;
}

function trWindowShort(window: string): string {
  const map: Record<string, string> = {
    "24h": "24 小时",
    "72h": "72 小时",
    "7d": "7 天",
    Month: "本月",
    Lifetime: "生命周期",
    "Monthly UTC": "UTC 自然月",
    "Rolling 24 hours": "滚动 24 小时",
    "Rolling 72 hours": "滚动 72 小时",
    "Rolling 7 days": "滚动 7 天",
  };
  return map[window] ?? window;
}

function trStep(step: string): string {
  const map: Record<string, string> = {
    "required plugin step": "必需插件步骤",
    "finding required plugins": "查找必需插件",
    "saving progress": "保存进度",
  };
  return map[step] ?? step;
}

function trReason(reason: string): string {
  const embedded = /^Execution configuration check failed\. (.+)$/.exec(reason);
  if (embedded) return `执行配置检查失败。${trReason(embedded[1])}`;
  const map: Record<string, string> = {
    "Authentication failed.": "身份验证失败。",
    "The selected model is unavailable.": "所选模型不可用。",
    "The execution test did not pass.": "执行测试未通过。",
    "The execution test timed out.": "执行测试超时。",
    "The execution command was not found.": "未找到执行命令。",
    "The working directory is unavailable.": "工作目录不可用。",
    "The agent's environment requires a managed AI connection and an isolated Runner home.": "此 Agent 的环境需要受管 AI 连接和隔离的 Runner 主目录。",
    "A required plugin is unavailable.": "必需的插件不可用。",
    "A required plugin returned an invalid result.": "必需插件返回了无效结果。",
    "The test environment is unavailable.": "测试环境不可用。",
    "The execution test keeps stopping before it finishes, so this agent cannot start yet.": "执行测试在完成前反复中断，因此此 Agent 暂时无法启动。",
    "The remote Runner is being updated to match this Paperclip version.": "远程 Runner 正在更新以匹配此 Paperclip 版本。",
    "Paperclip could not complete this step.": "Paperclip 无法完成此步骤。",
    "Authentication failed. Check the agent's AI connection or sign in to its execution tool, then retry.": "身份验证失败。请检查 Agent 的 AI 连接或登录其执行工具，然后重试。",
    "The selected model is unavailable. Choose a model supported by the agent's AI connection in Configuration, then retry.": "所选模型不可用。请在配置中选择 Agent 的 AI 连接支持的模型，然后重试。",
    "This agent's environment requires a managed AI connection and an isolated Runner home. Check both in Configuration, then retry.": "此 Agent 的环境需要受管 AI 连接和隔离的 Runner 主目录。请在配置中检查两者，然后重试。",
    "The execution command was not found. Check the command and its installation in the agent's environment, then retry.": "未找到执行命令。请在 Agent 环境中检查该命令及其安装情况，然后重试。",
    "The working directory is unavailable. Check the working directory in Configuration, then retry.": "工作目录不可用。请在配置中检查工作目录，然后重试。",
    "The execution test did not pass. Open Configuration and run the agent test to inspect the failed checks.": "执行测试未通过。请打开配置并运行 Agent 测试以检查失败的检查项。",
    "The execution test timed out. Paperclip will retry automatically. If this continues, run the agent test in Configuration.": "执行测试超时。Paperclip 会自动重试。如果持续出现，请在配置中运行 Agent 测试。",
    "The execution test did not return the expected response. Run the agent test in Configuration to inspect the failed checks.": "执行测试未返回预期响应。请在配置中运行 Agent 测试以检查失败的检查项。",
    "The execution test keeps stopping before it finishes, so this agent cannot start yet. Your AI account was not checked. Paperclip will keep trying automatically. To try sooner, choose Retry now.": "执行测试在完成前反复中断，因此此 Agent 暂时无法启动。未检查你的 AI 账户。Paperclip 会继续自动重试。如需尽快重试，请选择“立即重试”。",
    "The remote Runner is being updated to match this Paperclip version. Paperclip will check again automatically.": "远程 Runner 正在更新以匹配此 Paperclip 版本。Paperclip 会自动再次检查。",
    "The test environment is unavailable. Check the agent's environment in Configuration. Paperclip will retry automatically.": "测试环境不可用。请在配置中检查 Agent 的环境。Paperclip 会自动重试。",
    "A required plugin is unavailable. Check the plugin's status in Settings. Paperclip will retry automatically.": "必需的插件不可用。请在设置中检查插件状态。Paperclip 会自动重试。",
    "A required plugin returned an invalid result. Check the plugin's status in Settings. Paperclip will retry automatically.": "必需插件返回了无效结果。请在设置中检查插件状态。Paperclip 会自动重试。",
    "Set the responsible user before selecting this agent's AI connection.": "在选择此 Agent 的 AI 连接之前，请先设置负责人。",
    "Connect an AI account and choose the responsible user's personal default for this provider.": "连接 AI 账户，并为该提供方选择负责人的个人默认连接。",
    "The selected AI connection is unavailable. Choose an available connection in Configuration.": "所选 AI 连接不可用。请在配置中选择一个可用的连接。",
    "Choose an AI connection compatible with this agent's harness and model in Configuration.": "请在配置中选择与此 Agent 的 Harness 和模型兼容的 AI 连接。",
    "Reconnect or validate the selected AI account in Configuration.": "请在配置中重新连接或验证所选的 AI 账户。",
    "The credential is not shared with the responsible user. Ask its owner for access or choose an authorized connection.": "该凭据未共享给负责人。请向其所有者申请访问权限，或选择已授权的连接。",
    "Paperclip could not complete this step. It will retry automatically. If this continues, contact your instance administrator.": "Paperclip 无法完成此步骤。它会自动重试。如果持续出现，请联系实例管理员。",
    "Automatic verification is paused. Update Configuration or choose Retry now.": "自动验证已暂停。请更新配置或选择“立即重试”。",
  };
  return map[reason] ?? reason;
}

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

function translateExportWarning(source: string): string {
  const count = /^(\d+) (approvals?|cost events?|activity log entr(?:y|ies)) (?:is|are) not included in the export bundle\.$/.exec(source);
  if (count) {
    const noun = count[2].startsWith("approval")
      ? "审批"
      : count[2].startsWith("cost")
        ? "费用事件"
        : "活动日志";
    return `导出包不包含 ${count[1]} 条${noun}。`;
  }
  const omitted = /^(Agent|Project) (.+?) (command \S+|PATH override|setupCommand|cleanupCommand|metadata|workspace .+?) was omitted from export because (it is system-dependent|it does not have a portable repoUrl)\.$/.exec(source);
  if (omitted) {
    const [, kind, subject, field, reason] = omitted;
    const subjectText = kind === "Agent" ? `Agent「${subject}」` : `项目「${subject}」`;
    const fieldText = field.startsWith("command ")
      ? `命令 ${field.slice("command ".length)}`
      : field === "PATH override"
        ? "PATH 覆盖"
        : field === "setupCommand"
          ? "安装命令"
          : field === "cleanupCommand"
            ? "清理命令"
            : field === "metadata"
              ? "元数据"
              : `工作区 ${field.replace(/^workspace /, "")}`;
    return `${subjectText}的${fieldText} 未包含在导出中，因为${reason === "it is system-dependent" ? "它依赖具体系统环境" : "它缺少可移植的 repoUrl"}。`;
  }
  return source;
}

function interpolate(source: string, values?: Record<string, unknown>): string {
  if (!values) return source;
  return source.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name: string) =>
    values[name] === undefined ? whole : String(values[name]));
}

/** Lookup for native `t()` calls. Callers opt in explicitly, so user-authored
 * task titles, descriptions, comments and Markdown never pass through here. */
export function translateInterface(source: string, values?: Record<string, unknown>): string {
  const template = catalog[source];
  if (template !== undefined) {
    return interpolate(template, values);
  }

  const text = interpolate(source, values);
  const exact = catalog[text];
  if (exact !== undefined) return exact;
  for (const [regex, replacement] of RULES) {
    if (!regex.test(text)) continue;
    const result = typeof replacement === "function"
      ? text.replace(regex, replacement as (...args: string[]) => string)
      : text.replace(regex, replacement);
    if (result !== text) return result;
  }
  return translateExportWarning(translateRecovery(translateStatus(text)));
}

export function hasInterfaceTranslation(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(catalog, text);
}
