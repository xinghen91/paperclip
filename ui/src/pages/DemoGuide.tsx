import { useEffect } from "react";
import { tr } from "@/i18n";
import { Link } from "@/lib/router";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { usePageContentReady } from "../hooks/usePageContentReady";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineBanner } from "@/components/InlineBanner";
import { MetricCard } from "@/components/MetricCard";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CircleDot,
  Clock,
  Database,
  FileText,
  Flag,
  FolderKanban,
  GraduationCap,
  ListChecks,
  Package,
  PlayCircle,
  Repeat,
  Route,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type DemoStep = {
  id: string;
  title: string;
  duration: string;
  objective: string;
  path: string;
  linkLabel: string;
  actions: readonly string[];
  expected: string;
  data: readonly string[];
  notes: string;
};

type DemoCompany = {
  name: string;
  shortName: string;
  prefix: string;
  projectName: string;
  projectId: string;
  summary: string;
  metrics: readonly {
    icon: LucideIcon;
    label: string;
    value: string;
    detail: string;
  }[];
  boundaries: readonly string[];
  beforeDemo: readonly string[];
  steps: readonly DemoStep[];
};

const COMPANIES: readonly DemoCompany[] = [
  {
    name: "山东胜软科技股份有限公司",
    shortName: "胜软科技",
    prefix: "SREN",
    projectName: "东营港阿米巴核算统计报表研发项目",
    projectId: "556ebaa5-9f1e-4a50-a914-42255948024a",
    summary: "围绕东营港阿米巴经营核算，从需求确认、能源与数据接入、核算与经营分析，到测试验收与上线门控的完整研发主线。",
    metrics: [
      { icon: ListChecks, label: "任务总数", value: "44", detail: "42 已完成 · 1 阻塞 · 1 待审核" },
      { icon: Target, label: "业务目标", value: "9", detail: "6 进行中 · 3 计划中" },
      { icon: Bot, label: "Agent", value: "10", detail: "全部空闲" },
      { icon: Repeat, label: "例行任务", value: "7", detail: "全部暂停，仅展示" },
      { icon: Package, label: "产物", value: "30", detail: "含门控报告、UAT 与测试证据" },
      { icon: Database, label: "LLM Wiki", value: "已配置", detail: "9 个页面 · 默认空间" },
    ],
    boundaries: [
      "SREN 的经营数字、单价、标准与排名均为演示或模拟数据。",
      "DCS、BIP、仓储、HR、OA 等外部系统使用模拟接口替代。",
      "UAT 为预演数据，不代表正式甲方签认结果。",
      "审批历史当前为 18 条，其中通过 17 条、驳回 1 条、待审批 0 条。",
    ],
    beforeDemo: [
      "确认当前组织为胜软科技、核心项目为东营港阿米巴核算统计报表研发项目。",
      "确认浏览器地址带有 SREN 前缀，演示页面均位于该组织工作区。",
      "只查看已生成的任务、产物与历史运行记录，不现场触发 Agent。",
      "7 个例行任务均为暂停状态，适合讲解结构，不要点击立即运行。",
    ],
    steps: [
      {
        id: "SREN-01",
        title: "公司总览与运行态势",
        duration: "2 分钟",
        objective: "让观众先看到公司全貌：多少人机协同角色、多少任务、当前阻塞点在哪里。",
        path: "/dashboard",
        linkLabel: "打开仪表盘",
        actions: ["打开公司仪表盘", "指出公司概览中的任务、Agent 与近期活动区域", "观察任务与运行状态的分布"],
        expected: "显示 44 个任务，其中 42 个已完成、1 个阻塞、1 个待审核；10 个 Agent 全部空闲。",
        data: ["公司：山东胜软科技股份有限公司", "核心项目：东营港阿米巴核算统计报表研发项目", "待审批：0 条"],
        notes: "先从经营结果讲起，再落到当前阻塞点，帮助观众建立项目正在推进的整体判断。",
      },
      {
        id: "SREN-02",
        title: "核心项目与业务目标",
        duration: "2 分钟",
        objective: "展示项目范围、目标分解与阶段推进情况。",
        path: "/projects/556ebaa5-9f1e-4a50-a914-42255948024a",
        linkLabel: "打开核心项目",
        actions: ["进入阿米巴核算统计报表研发项目", "查看项目概览与关联任务", "对照 9 个业务目标说明阶段划分"],
        expected: "项目下 43 条任务，覆盖从需求确认到测试验收、上线门控的完整阶段。",
        data: ["目标：9 个，6 进行中、3 计划中", "任务：43 条，41 已完成、1 阻塞、1 待审核"],
        notes: "项目是演示主线，后续所有页面都从该项目展开。",
      },
      {
        id: "SREN-03",
        title: "任务看板与业务域分组",
        duration: "3 分钟",
        objective: "展示平台如何用业务域而不是单纯的列来组织复杂项目任务。",
        path: "/issues",
        linkLabel: "打开任务列表",
        actions: ["进入任务列表", "切换为看板视图", "按业务域分组查看阶段一至阶段五任务"],
        expected: "任务按照阶段与业务域分组展示，已完成任务与阻塞任务清晰可辨。",
        data: ["阶段一：需求确认与方案设计", "阶段二：能源与数据接入", "阶段三：阿米巴核算与经营分析", "阶段四：测试验收、试运行与上线", "阶段五：实现、测试证据与运行手册"],
        notes: "强调任务不是孤立待办，而是挂在业务目标与项目之下。",
      },
      {
        id: "SREN-04",
        title: "需求确认与方案设计",
        duration: "2 分钟",
        objective: "以阶段一任务为例，说明任务如何沉淀讨论、子任务、活动与产物。",
        path: "/issues/SREN-101",
        linkLabel: "打开 SREN-101",
        actions: ["打开任务 SREN-101", "查看任务描述与阶段目标", "查看评论、子任务与活动记录"],
        expected: "任务 SREN-101 处于已完成状态，能看到阶段一的产出与关联活动。",
        data: ["任务：阶段一：需求确认与方案设计", "标识：SREN-101"],
        notes: "这是讲解单个任务页结构的最佳入口，后续可沿用同一套页面结构。",
      },
      {
        id: "SREN-05",
        title: "上线门控与阻塞点",
        duration: "2 分钟",
        objective: "展示系统如何保留未放行的门控，避免把风险包装成完成。",
        path: "/issues/SREN-122",
        linkLabel: "打开 SREN-122",
        actions: ["打开任务 SREN-122", "查看阻塞原因与门控要求", "对照阶段四门控报告理解 HOLD 状态"],
        expected: "任务 SREN-122 处于阻塞状态，明确说明上线门控尚未放行。",
        data: ["任务：阶段四：测试验收、试运行与上线", "关联产物：阶段四测试验收、试运行与上线门控报告（示例·HOLD）"],
        notes: "这是演示中体现真实推进逻辑的关键页，不要为了演示把阻塞状态改掉。",
      },
      {
        id: "SREN-06",
        title: "UAT 验收预演与待确认清单",
        duration: "2 分钟",
        objective: "说明验收阶段如何形成可追踪的测试与问题清单。",
        path: "/issues/SREN-125",
        linkLabel: "打开 SREN-125",
        actions: ["打开任务 SREN-125", "查看 UAT 预演执行摘要与问题清单", "查看验收用例与验收报告产物"],
        expected: "任务处于待审核状态，关联产物包含 UAT 预演执行摘要、问题与待确认清单、验收用例与验收报告。",
        data: ["任务：甲方 UAT 验收测试", "状态：待审核"],
        notes: "明确说明这是预演数据，不是正式甲方签认。",
      },
      {
        id: "SREN-07",
        title: "阿米巴核算与经营分析实现",
        duration: "2 分钟",
        objective: "展示核算法则、收益自动核算、排名规则与经营分析会报表的实现结果。",
        path: "/issues/SREN-140",
        linkLabel: "打开 SREN-140",
        actions: ["打开阶段五实现任务 SREN-140", "查看核算标准、收益、排名规则与经营分析会报表产物", "说明 R-01 至 R-15 报表体系"],
        expected: "能看到阶段五实现任务已完成，且有对应的核算标准与经营分析产物。",
        data: ["相关任务：SREN-119 核算标准管理、SREN-120 收益自动核算、SREN-121 排名规则与经营分析会报表"],
        notes: "这一段连接技术实现与经营结果，适合向业务听众讲解。",
      },
      {
        id: "SREN-08",
        title: "审批历史与决策留痕",
        duration: "1 分钟",
        objective: "说明平台如何保留关键决策记录。",
        path: "/approvals/all",
        linkLabel: "打开审批历史",
        actions: ["打开审批历史", "查看已通过、已驳回与待审批的统计", "说明当前无待审批项"],
        expected: "共 18 条审批，其中 17 条已通过、1 条已驳回、0 条待审批。",
        data: ["类型分布：hire_agent 10、request_board_approval 6、budget_override_required 2"],
        notes: "当前没有待审批项，讲解重点是历史留痕与治理机制。",
      },
      {
        id: "SREN-09",
        title: "产物与证据链",
        duration: "2 分钟",
        objective: "通过产物列表证明每个阶段都有可追溯交付物。",
        path: "/artifacts",
        linkLabel: "打开产物列表",
        actions: ["打开产物列表", "定位门控报告、UAT 文档、集成测试证据与运行手册", "说明产物与任务之间的关联关系"],
        expected: "公司级产物投影共 30 个，包含测试验收、UAT、集成测试与运行手册等。",
        data: ["阶段四测试验收、试运行与上线门控报告（示例·HOLD）", "SREN-125 UAT 预演执行摘要", "UAT 验收测试用例清单、UAT 验收报告", "集成测试报告与测试证据、运行手册"],
        notes: "产物是演示中可信度的来源，优先展示原始文档而不是口头结论。",
      },
      {
        id: "SREN-10",
        title: "例行任务与历史运行",
        duration: "2 分钟",
        objective: "解释例行任务如何承载周期性工作，以及运行记录如何回溯。",
        path: "/routines",
        linkLabel: "打开例行任务",
        actions: ["打开例行任务", "查看 7 条例行任务均为暂停状态", "进入运行记录查看历史执行"],
        expected: "7 条例行任务均归属核心项目，且全部为暂停状态；历史运行记录可查询。",
        data: ["例行任务：7 条，全部 paused", "运行记录入口：/activity/runs"],
        notes: "只展示状态与记录，不要在演示现场恢复或触发例行任务。",
      },
      {
        id: "SREN-11",
        title: "Agent 编队与职责分工",
        duration: "2 分钟",
        objective: "说明多 Agent 如何围绕项目分工协作。",
        path: "/agents/all",
        linkLabel: "打开 Agent 列表",
        actions: ["打开 Agent 列表", "说明项目经理、能源采集、质量产量、核算排名、系统集成、安全运维、测试验收等角色", "观察 10 个 Agent 均为空闲状态"],
        expected: "能看到 10 个职责不同的 Agent，用于承接不同阶段与领域的任务。",
        data: ["项目经理·总协调", "测试", "Wiki Maintainer"],
        notes: "讲解重点是职责边界与人机协同，不需要现场发起真实运行。",
      },
      {
        id: "SREN-12",
        title: "LLM Wiki 知识沉淀",
        duration: "3 分钟",
        objective: "展示项目知识如何被沉淀为可浏览、可提问、可追溯的 Wiki。",
        path: "/wiki",
        linkLabel: "打开 LLM Wiki",
        actions: ["打开 LLM Wiki 首页", "浏览阿米巴核算与 R-01 至 R-15 报表体系、数据质量与验收门控等页面", "点击 Ask 体验基于 Wiki 的提问"],
        expected: "Wiki 根目录已配置且健康，默认空间内有 9 个页面，覆盖项目、决策、历史与站会等内容。",
        data: ["空间：default", "页面：9 个", "知识入口：/wiki/query", "沉淀历史：/wiki/history"],
        notes: "Wiki 是持续沉淀的载体，讲解时说明它与任务、产物之间的互补关系。",
      },
    ],
  },
  {
    name: "东昌精细化工",
    shortName: "东昌精细化工",
    prefix: "CMP",
    projectName: "东昌精细化工·固定业务流程",
    projectId: "9a5b7047-a66a-4274-b985-0490eb0af3ae",
    summary: "围绕九个业务域的固定业务流程，展示从经营管理、生产运营、技术研发、质量检验到设备自动化的流程沉淀与 SOP 资产建设。",
    metrics: [
      { icon: ListChecks, label: "任务总数", value: "72", detail: "48 已完成 · 24 阻塞" },
      { icon: Target, label: "业务域", value: "9", detail: "全部处于活动状态" },
      { icon: Bot, label: "Agent", value: "23", detail: "6 空闲 · 17 异常" },
      { icon: Repeat, label: "例行任务", value: "32", detail: "31 活动 · 1 已归档" },
      { icon: Package, label: "产物", value: "4", detail: "全部为 SOP 文档" },
      { icon: Database, label: "LLM Wiki", value: "未配置", detail: "默认空间为空 · 待配置" },
    ],
    boundaries: [
      "东昌精细化工有 17 个 Agent 当前处于异常状态，演示时避免依赖这些 Agent 现场执行任务。",
      "演示优先使用已完成任务、SOP 文档与历史运行记录，不现场触发 active 状态的例行任务。",
      "东昌精细化工的 LLM Wiki 根目录尚未配置，页面只能展示未配置状态，不能作为已完成知识库演示。",
      "演示数据仅用于表达业务流程与系统能力，不替代企业正式制度文件。",
    ],
    beforeDemo: [
      "确认当前组织为东昌精细化工、核心项目为东昌精细化工·固定业务流程。",
      "确认浏览器地址带有 CMP 前缀。",
      "提前告知观众：23 个 Agent 中 6 个空闲、17 个异常，异常属于当前配置与上游账号限制。",
      "不要把未配置的 Wiki 页面说成完整知识库，可说明后续配置路径。",
    ],
    steps: [
      {
        id: "CMP-01",
        title: "公司总览与运行态势",
        duration: "2 分钟",
        objective: "让观众了解东昌精细化工的规模与当前状态。",
        path: "/dashboard",
        linkLabel: "打开仪表盘",
        actions: ["打开公司仪表盘", "查看任务、Agent 与近期活动", "说明当前阻塞与异常情况"],
        expected: "72 个任务中 48 个已完成、24 个阻塞；23 个 Agent 中 6 个空闲、17 个异常。",
        data: ["公司：东昌精细化工", "核心项目：东昌精细化工·固定业务流程"],
        notes: "如实说明异常状态，不回避问题，体现平台对真实运行状态的呈现。",
      },
      {
        id: "CMP-02",
        title: "固定业务流程与九个业务域",
        duration: "2 分钟",
        objective: "说明项目如何覆盖企业端到端的固定业务流程。",
        path: "/projects/9a5b7047-a66a-4274-b985-0490eb0af3ae",
        linkLabel: "打开核心项目",
        actions: ["进入东昌精细化工·固定业务流程项目", "查看项目概览与关联任务", "对照九个业务域说明流程覆盖范围"],
        expected: "项目内任务 49 条，其中 25 条已完成、24 条阻塞；同时关联 32 条例行任务。",
        data: ["01 经营管理与职能", "02 生产运营与装置工艺", "03 技术研发与配方", "04 质量与检验", "05 安全环保 HSE", "06 设备与自动化", "07 供应链与采购仓储", "08 营销与客户经营", "09 注册与合规"],
        notes: "九个业务域是东昌演示的主线结构，建议逐域点出名称。",
      },
      {
        id: "CMP-03",
        title: "任务看板与业务域分组",
        duration: "3 分钟",
        objective: "展示九个业务域如何在同一空间中组织任务。",
        path: "/issues",
        linkLabel: "打开任务列表",
        actions: ["进入任务列表", "切换看板视图", "按业务域分组查看 01 至 09 的任务分布"],
        expected: "任务按九个业务域分组展示，已完成与阻塞状态清晰可见。",
        data: ["任务总数：72", "核心项目内：49 条", "公司级未归属项目：23 条"],
        notes: "强调业务域视角，而不是只看单个任务的完成情况。",
      },
      {
        id: "CMP-04",
        title: "SOP 资产沉淀主流程",
        duration: "3 分钟",
        objective: "以 SOP 资产沉淀为例，展示从扫描、标准、台账到正文的完整链路。",
        path: "/issues/CMP-26",
        linkLabel: "打开 CMP-26",
        actions: ["打开任务 CMP-26", "查看任务描述与关联产物", "依次讲解扫描报告、编写标准、资产总台账与 SOP 正文"],
        expected: "任务 CMP-26 关联 4 份 SOP 文档，体现资产沉淀的完整过程。",
        data: ["《东昌精细化工 SOP 资产扫描报告（2026-W51）》", "《东昌精细化工 SOP 编写与沉淀标准》", "《东昌精细化工 SOP 资产总台账》", "《本期 SOP 正文（DC-SOP-ST-001、SC-001、QL-001、HS-001、EQ-001）V1.0》"],
        notes: "这是东昌演示最核心的业务主线，建议留足讲解时间。",
      },
      {
        id: "CMP-05",
        title: "设备台账与运行闭环",
        duration: "2 分钟",
        objective: "展示设备主数据如何支撑运行、检修、再运行的状态闭环。",
        path: "/issues/CMP-16",
        linkLabel: "打开 CMP-16",
        actions: ["打开任务 CMP-16", "说明 MNA 精馏塔 T-3201 的台账", "讲解运行、检修、再运行的状态流转"],
        expected: "任务覆盖 MNA 精馏塔 T-3201 的台账与运行、检修、运行状态闭环。",
        data: ["设备：MNA 精馏塔 T-3201", "状态闭环：运行 → 检修 → 运行"],
        notes: "设备与自动化是东昌项目重点业务域，可与 SOP 正文中的设备类文档相互呼应。",
      },
      {
        id: "CMP-06",
        title: "质量检验与批次放行",
        duration: "2 分钟",
        objective: "以成品出厂检验为例，展示批次质量数据的组织方式。",
        path: "/issues/CMP-3",
        linkLabel: "打开 CMP-3",
        actions: ["打开任务 CMP-3", "查看成品出厂检验内容", "说明批次与检验项目的关联"],
        expected: "任务描述电子级 MMT 批次 DC20261220-FG02 的成品出厂检验。",
        data: ["批次：DC20261220-FG02", "产品：电子级 MMT", "环节：成品出厂检验"],
        notes: "质量与检验是流程固定、数据结构清晰的典型场景，适合向业务听众讲解。",
      },
      {
        id: "CMP-07",
        title: "研发管线与阻塞示例",
        duration: "1 分钟",
        objective: "通过阻塞任务说明系统如何暴露流程卡点。",
        path: "/issues/CMP-72",
        linkLabel: "打开 CMP-72",
        actions: ["打开任务 CMP-72", "查看研发管线例会任务", "说明阻塞来自当前 Agent 配置或上游限制"],
        expected: "任务 CMP-72 当前为阻塞状态，属于研发管线例会相关事项。",
        data: ["任务：研发管线例会", "状态：阻塞"],
        notes: "用这个任务解释系统不会掩盖失败，而是把阻塞显性化。",
      },
      {
        id: "CMP-08",
        title: "SOP 产物与文档资产",
        duration: "2 分钟",
        objective: "展示 SOP 文档如何作为可复用资产沉淀在平台中。",
        path: "/artifacts",
        linkLabel: "打开产物列表",
        actions: ["打开产物列表", "定位 4 份 SOP 相关文档", "说明文档与任务之间的关联"],
        expected: "产物列表显示 4 份 SOP 文档，覆盖扫描报告、编写标准、资产总台账与 SOP 正文。",
        data: ["SOP 资产扫描报告", "SOP 编写与沉淀标准", "SOP 资产总台账", "本期 SOP 正文 V1.0"],
        notes: "文档资产是东昌流程沉淀的核心成果，讲解时可以打开正文查看结构。",
      },
      {
        id: "CMP-09",
        title: "例行任务与岗位日清流程",
        duration: "2 分钟",
        objective: "展示固定业务流程如何被编排为周期性工作。",
        path: "/routines",
        linkLabel: "打开例行任务",
        actions: ["打开例行任务", "查看 32 条流程任务", "说明 22 个岗位日清流程节点的作用"],
        expected: "32 条例行任务中 31 条处于活动状态、1 条已归档，均归属核心项目。",
        data: ["例行任务：32 条", "岗位日清节点：CMP-27 至 CMP-71 共 22 个"],
        notes: "只查看结构与历史记录，不在演示现场触发活动中的例行任务。",
      },
      {
        id: "CMP-10",
        title: "历史运行记录",
        duration: "2 分钟",
        objective: "说明平台如何保留每次运行的过程与结果。",
        path: "/activity/runs",
        linkLabel: "打开运行记录",
        actions: ["打开运行记录", "查看历史运行条目", "说明失败记录与异常 Agent 的对应关系"],
        expected: "可以看到历史运行记录，其中包含失败与异常信息，可用于定位问题。",
        data: ["运行记录入口：/activity/runs"],
        notes: "结合 17 个异常 Agent 讲解，说明当前系统处于真实运维状态。",
      },
      {
        id: "CMP-11",
        title: "Agent 分工与异常说明",
        duration: "2 分钟",
        objective: "如实展示 Agent 编队现状与需要处理的异常。",
        path: "/agents/all",
        linkLabel: "打开 Agent 列表",
        actions: ["打开 Agent 列表", "查看 23 个 Agent 的状态", "指出 6 个空闲、17 个异常"],
        expected: "Agent 列表中 6 个为空闲、17 个为异常状态。",
        data: ["Agent 总数：23", "空闲：6", "异常：17"],
        notes: "异常来自配置与上游账号问题，属于当前环境状态，演示时直接说明即可。",
      },
      {
        id: "CMP-12",
        title: "LLM Wiki 未配置状态说明",
        duration: "1 分钟",
        objective: "客观呈现知识库配置状态，并给出后续配置入口。",
        path: "/wiki",
        linkLabel: "打开 LLM Wiki",
        actions: ["打开 LLM Wiki", "查看当前空间为空的状态", "进入设置说明 Wiki 根目录配置入口"],
        expected: "东昌精细化工的 Wiki 尚未配置，默认空间存在但页面数与来源数均为 0。",
        data: ["Wiki 状态：未配置", "页面数：0", "来源数：0", "设置入口：/wiki/settings"],
        notes: "不要把这一步说成已完成的知识库演示，它展示的是后续可配置的方向。",
      },
    ],
  },
];

function findCompany(prefix: string | null | undefined): DemoCompany {
  const normalized = (prefix ?? "").toUpperCase();
  return COMPANIES.find((company) => company.prefix === normalized) ?? COMPANIES[0]!;
}

export function DemoGuide() {
  const { selectedCompany } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const company = findCompany(selectedCompany?.issuePrefix);
  usePageContentReady(true);

  const routeForCompany = (path: string) => `/${company.prefix}${path}`;

  useEffect(() => {
    setBreadcrumbs([{ label: "Demo guide" }]);
  }, [setBreadcrumbs]);

  const totalMinutes = company.steps.reduce((total, step) => total + Number.parseInt(step.duration, 10), 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <GraduationCap className="h-4 w-4" />
          <span>{tr("Demo scripts")}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-section font-semibold tracking-title">{tr("Demo guide")}</h1>
            <p className="max-w-3xl text-sm text-muted-foreground">
              {tr("{{company}} project demo script", { company: company.name })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {COMPANIES.map((item) => (
              <Button
                key={item.prefix}
                asChild
                variant={item.prefix === company.prefix ? "default" : "outline"}
                size="sm"
              >
                <Link to={`/${item.prefix}/demo-guide`}>{tr(item.shortName)}</Link>
              </Button>
            ))}
          </div>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{company.name}</CardTitle>
          <CardDescription>{company.summary}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="secondary">{company.prefix}</Badge>
            <span className="font-medium">{company.projectName}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {company.metrics.map((metric) => (
              <MetricCard
                key={metric.label}
                appearance="card"
                icon={metric.icon}
                label={tr(metric.label)}
                value={metric.value}
                description={tr(metric.detail)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {tr("{{count}} steps · about {{minutes}} minutes", { count: company.steps.length, minutes: totalMinutes })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PlayCircle className="h-3.5 w-3.5" />
              {tr("Read-only demo path")}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <InlineBanner tone="info" title={tr("Before the demo")}>
          <ul className="list-disc space-y-1 pl-4">
            {company.beforeDemo.map((item) => (
              <li key={item}>{tr(item)}</li>
            ))}
          </ul>
        </InlineBanner>
        <InlineBanner tone="warning" title={tr("Demo boundaries")}>
          <ul className="list-disc space-y-1 pl-4">
            {company.boundaries.map((item) => (
              <li key={item}>{tr(item)}</li>
            ))}
          </ul>
        </InlineBanner>
      </div>

      <section className="flex flex-col gap-4" aria-label={tr("Demo steps")}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">{tr("Demo steps")}</h2>
          <span className="text-xs text-muted-foreground">
            {tr("{{count}} steps in order", { count: company.steps.length })}
          </span>
        </div>
        <ol className="flex flex-col gap-4">
          {company.steps.map((step) => (
            <li key={step.id}>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-8 min-w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-muted px-2 text-xs font-semibold tabular-nums">
                        {step.id}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <CardTitle className="text-base">{tr(step.title)}</CardTitle>
                        <CardDescription>{tr(step.objective)}</CardDescription>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline">
                        <Clock className="size-3" />
                        {step.duration}
                      </Badge>
                      <Button asChild size="sm" variant="outline">
                        <Link to={routeForCompany(step.path)} disableIssueQuicklook>
                          {tr(step.linkLabel)}
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Route className="h-3.5 w-3.5" />
                      {tr("Walkthrough actions")}
                    </h3>
                    <ol className="list-decimal space-y-1 pl-4 text-sm">
                      {step.actions.map((action) => (
                        <li key={action}>{tr(action)}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {tr("Expected result")}
                    </h3>
                    <p className="text-sm">{tr(step.expected)}</p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Database className="h-3.5 w-3.5" />
                      {tr("Demo data")}
                    </h3>
                    <ul className="list-disc space-y-1 pl-4 text-sm">
                      {step.data.map((item) => (
                        <li key={item}>{tr(item)}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm md:col-span-3">
                    <Flag className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p>
                      <span className="mr-1.5 font-medium">{tr("Presentation notes")}</span>
                      {tr(step.notes)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <Card className="bg-muted/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FolderKanban className="h-4 w-4" />
            {tr("Related entry points")}
          </CardTitle>
          <CardDescription>{tr("These pages support the same demo path and can be opened when a question comes up.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={routeForCompany("/goals")}>
              <Target className="size-3.5" />
              {tr("Goals")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={routeForCompany("/artifacts")}>
              <Package className="size-3.5" />
              {tr("Artifacts")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={routeForCompany("/routines")}>
              <Repeat className="size-3.5" />
              {tr("Routines")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={routeForCompany("/activity/runs")}>
              <Activity className="size-3.5" />
              {tr("Runs")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={routeForCompany("/agents/all")}>
              <Bot className="size-3.5" />
              {tr("Agents")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/${company.prefix}/wiki`} disableIssueQuicklook>
              <FileText className="size-3.5" />
              {tr("LLM Wiki")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/${company.prefix}${company.prefix === "SREN" ? "/wiki/query" : "/wiki/settings"}`} disableIssueQuicklook>
              <CircleDot className="size-3.5" />
              {company.prefix === "SREN" ? tr("Ask the Wiki") : tr("Wiki settings")}
            </Link>
          </Button>
        </CardContent>
      </Card>

      {company.prefix === "SREN" ? (
        <InlineBanner tone="info" title={tr("Wiki status")}>
          {tr("LLM Wiki is configured and healthy for this organization. Use Ask to query the wiki and Settings to review the configured root.")}
        </InlineBanner>
      ) : (
        <InlineBanner tone="warning" title={tr("Wiki status")}>
          {tr("LLM Wiki is not configured for this organization yet. The default space is empty and no sources are indexed.")}
        </InlineBanner>
      )}

      {company.prefix === "CMP" ? (
        <InlineBanner tone="warning" title={tr("Agent attention")}>
          <span className="inline-flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{tr("17 of 23 agents are in error state. Avoid live execution during the demo and rely on completed tasks, SOP documents, and historical runs.")}</span>
          </span>
        </InlineBanner>
      ) : null}
    </div>
  );
}
