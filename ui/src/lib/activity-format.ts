import { tr } from "@/i18n";
import { googleWorkspaceToolTitle, type Agent } from "@paperclipai/shared";
import type { CompanyUserProfile } from "./company-members";
import { formatReviewPolicyValue } from "./review-policy";

type ActivityDetails = Record<string, unknown> | null | undefined;

type ActivityParticipant = {
  type: "agent" | "user";
  agentId?: string | null;
  userId?: string | null;
};

type ActivityIssueReference = {
  id?: string | null;
  identifier?: string | null;
  title?: string | null;
};

interface ActivityFormatOptions {
  agentMap?: Map<string, Agent>;
  userProfileMap?: Map<string, CompanyUserProfile>;
  currentUserId?: string | null;
}

const ACTIVITY_ROW_VERBS: Record<string, string> = {
  "issue.created": "创建了",
  "issue.updated": "更新了",
  "issue.read_marked": "已将标记为已读",
  "issue.read_unmarked": "已将标记为未读",
  "issue.checked_out": "认领了",
  "issue.released": "释放了",
  "issue.comment_added": "评论了",
  "issue.comment_cancelled": "取消了一条待发送评论，对象为",
  "issue.queued_comment_edited": "编辑了一条待发送评论，对象为",
  "issue.queued_comments_reordered": "调整了待发送评论顺序，对象为",
  "issue.queued_comment_discarded": "丢弃了一条待发送评论，对象为",
  "issue.comment_deleted": "删除了一条评论，对象为",
  "issue.attachment_added": "添加了附件，对象为",
  "issue.attachment_removed": "移除了附件，对象为",
  "issue.document_created": "创建了文档，对象为",
  "issue.document_updated": "更新了文档，对象为",
  "issue.document_locked": "锁定了文档，对象为",
  "issue.document_unlocked": "解锁了文档，对象为",
  "issue.document_deleted": "删除了文档，对象为",
  "issue.monitor_scheduled": "安排了监控，对象为",
  "issue.monitor_triggered": "触发了监控，对象为",
  "issue.monitor_cleared": "清除了监控，对象为",
  "issue.monitor_skipped": "跳过了监控，对象为",
  "issue.monitor_exhausted": "用尽了监控次数，对象为",
  "issue.monitor_recovery_wake_queued": "安排了监控恢复唤醒，对象为",
  "issue.monitor_recovery_issue_created": "创建了监控恢复任务，对象为",
  "issue.monitor_escalated_to_board": "升级了监控，对象为",
  "issue.commented": "评论了",
  "issue.deleted": "删除了",
  "issue.successful_run_handoff_required": "标记了缺少下一步，对象为",
  "issue.successful_run_handoff_resolved": "记录了下一步选择，对象为",
  "issue.successful_run_handoff_escalated": "升级了缺少下一步的问题，对象为",
  "issue.accepted_plan_decomposition_updated": "更新了已接受计划的拆解，对象为",
  "issue.recovery_action_opened": "开启了一项恢复操作，对象为",
  "issue.workspace_recovered": "恢复了已保存的工作，对象为",
  "issue.retry_continued_from_saved_work": "从已保存工作继续，对象为",
  "issue.workspace_recovery_requested": "请求恢复工作区，对象为",
  "issue.previous_run_files_waiting": "正在保存上一次运行的文件，对象为",
  "issue.previous_run_files_lost": "从上次保存处继续，对象为",
  "issue.recovery_action_resolved": "解决了恢复操作，对象为",
  "issue.recovery_action_escalated": "升级了恢复操作，对象为",
  "agent.created": "创建了",
  "agent.updated": "更新了",
  "agent.paused": "暂停了",
  "agent.resumed": "恢复了",
  "agent.error_cleared": "清除了错误，对象为",
  "agent.terminated": "终止了",
  "agent.key_created": "创建了 API Key，对象为",
  "agent.budget_updated": "更新了预算，对象为",
  "agent.runtime_session_reset": "重置了会话，对象为",
  "heartbeat.invoked": "触发了心跳，对象为",
  "heartbeat.cancelled": "取消了心跳，对象为",
  "heartbeat.output_stale_source_resolved": "由系统折叠过期运行，对象为",
  "heartbeat.output_stale_recovery_recursion_refused": "拒绝了递归恢复，对象为",
  "approval.created": "请求审批",
  "approval.approved": "批准了",
  "approval.rejected": "拒绝了",
  "issue.thread_interaction_created": "请求决策，对象为",
  "issue.thread_interaction_accepted": "接受了请求，对象为",
  "issue.thread_interaction_rejected": "拒绝了请求，对象为",
  "issue.thread_interaction_answered": "回答了请求，对象为",
  "issue.thread_interaction_withdrawn": "撤回了请求，对象为",
  "issue.thread_interaction_cancelled": "取消了请求，对象为",
  "issue.thread_interaction_skipped": "跳过了请求，对象为",
  "issue.thread_interaction_dismissed": "暂缓了请求，对象为",
  "issue.thread_interaction_expired": "请求已过期，对象为",
  "issue.thread_interaction_item_verdicts_submitted": "提交了逐项裁定，对象为",
  "issue.thread_interaction_decision_submitted": "提交了决策，对象为",
  "issue.stalled_review_decided": "记录了评审结论，对象为",
  "project.created": "创建了",
  "project.updated": "更新了",
  "project.deleted": "删除了",
  "goal.created": "创建了",
  "goal.updated": "更新了",
  "goal.deleted": "删除了",
  "cost.reported": "上报了费用，对象为",
  "cost.recorded": "记录了费用，对象为",
  "company.created": "创建了组织",
  "company.updated": "更新了组织",
  "company.archived": "归档了",
  "company.reactivated": "重新激活了",
  "company.budget_updated": "更新了预算，对象为",
  "audit.exported": "导出了审计日志，对象为",
  "tool_app.connected": "连接了",
  "tool_app.oauth_connected": "连接了凭证，对象为",
  "tool_app.oauth_failed": "连接凭证失败，对象为",
  "tool_app.oauth_access_finalized": "完成了凭证授权，对象为",
  "tool_app.finished": "完成了设置，对象为",
  "tool_app.reconnected": "重新连接了",
  "tool_application.archived": "移除了",
  "tool_connection.created": "创建了",
  "tool_connection.updated": "更新了",
  "tool_connection.archived": "移除了",
  "tool_connection.sign_in_cancelled": "取消了登录，对象为",
  "tool_connection.catalog_refresh": "刷新了操作，对象为",
  "tool_connection.installs_synced": "更改了 Agent 安装，对象为",
  "tool_connection.install_access_extended": "扩展了 Agent 访问权限，对象为",
  "tool_connection.grant_audience_replaced": "更改了人工访问权限，对象为",
  "tool_connection.grant_added": "添加了凭证，对象为",
  "tool_connection.grant_revoked": "撤销了凭证，对象为",
  "tool_connection.google_access_ended": "确认 Google 访问已结束，对象为",
  "tool_connection.google_access_not_ended": "停止结束 Google 访问，对象为",
  "tool_connection.grant_delegated": "委派了凭证，对象为",
  "tool_connection.grant_delegation_revoked": "撤销了凭证委派，对象为",
  "tool_connection.content_deletion_requested": "请求删除已存内容，对象为",
  "tool_connection.content_deletion_started": "开始删除已存内容，对象为",
  "tool_connection.content_deleted": "删除了已存内容，对象为",
  "issue.connection_content_deleted": "删除了已连接应用内容，对象为",
  "issue.connection_content_deletion_incomplete": "部分删除了已连接应用内容，对象为",
  "instance.settings.general_updated": "更新了实例常规设置",
  "instance.settings.updated": "更新了实例设置",
  "company.feedback_data_sharing_updated": "更新了组织反馈数据共享设置",
  "issue.feedback_vote_saved": "保存了反馈投票，对象为",
  "issue.disposition_repair_scheduled": "已安排任务处置修复，对象为",
  "issue.disposition_repair_resolved": "已完成任务处置修复，对象为",
  "issue.disposition_repair_escalated": "已升级任务处置修复，对象为",
  "issue.disposition_repair_fingerprint_reset": "已重置任务处置修复指纹，对象为",
  "environment.lease_acquired": "获取了环境租约，对象为",
  "environment.lease_released": "释放了环境租约，对象为",
  "company.skill_test_run_completed": "已完成技能测试运行，对象为",
  "company.skill_test_run_created": "创建了技能测试运行，对象为",
  "company.skill_test_run_cancelled": "取消了技能测试运行，对象为",
  "company.skill_test_input_created": "创建了技能测试输入，对象为",
  "company.skill_test_input_updated": "更新了技能测试输入，对象为",
  "issue.continued_from_saved_work": "从已保存的工作继续，对象为",
  "issue.comment.created": "添加了评论，对象为",
  "issue.document.updated": "更新了文档，对象为",
  "issue.thread_interaction_resolved": "已处理会话交互，对象为",
  "issue.thread_interaction_updated": "更新了会话交互，对象为",
  "issue.workspace_recovery_required": "请求恢复任务工作区，对象为",
  "issue.workspace.selection_requested": "请求选择任务工作区，对象为",
  "issue.workspace_recovery_continued_from_last_saved": "从上次保存处继续恢复工作区，对象为",
  "issue.workspace_export_retry_requested": "已请求重试导出任务工作区，对象为",
  "issue.workspace_preflight_blocked": "任务工作区预检查未通过，对象为",
  "issue.workspace_reconstruction_authorized": "已授权重建任务工作区，对象为",
  "issue.workspace_owner_stop_confirmed": "任务工作区所有者停止已确认，对象为",
  "issue.workspace_owner_stop_verified": "任务工作区所有者停止已验证，对象为",
  "issue.saved_result_finalization_resumed": "已恢复保存结果的最终处理，对象为",
  "issue.native_workspace_source_retained": "已保留原生工作区来源，对象为",
  "issue.native_controller_stop_confirmed": "原生控制器停止已确认，对象为",
  "issue.observed_workspace_preservation_pinned": "已保存工作区保留状态，对象为",
  "issue.observed_workspace_stop_verified": "已观察工作区停止验证，对象为",
  "issue.recovery_generation_replaced": "已替换任务恢复代次，对象为",
  "issue.provider_limit_retry_settled": "服务商限额重试已处理，对象为",
  "issue.retry_inputs_restored": "已恢复任务重试输入，对象为",
  "issue.attribution_spoof_stripped": "已移除伪造的任务归属，对象为",
  "issue.connection_intent_connected": "已连接任务连接意图，对象为",
  "issue.connection_intent_declined": "已拒绝任务连接意图，对象为",
  "issue.break_glass_read": "紧急访问读取，对象为",
  "issue.low_trust_output_promoted": "已提升低信任输出，对象为",
  "issue.tree_hold_released": "已释放任务树挂起，对象为",
  "issue.tree_hold_run_interrupted": "任务树挂起运行已中断，对象为",
  "issue.tree_hold_run_interrupt_failed": "任务树挂起运行中断失败，对象为",
  "issue.tree_hold_wakeup_deferred": "任务树挂起唤醒已推迟，对象为",
  "issue.tree_hold_created": "已创建任务树挂起，对象为",
  "issue.tree_control_previewed": "已预览任务树控制，对象为",
  "issue.tree_restore_status_updated": "任务树恢复状态已更新，对象为",
  "issue.tree_restore_wakeup_requested": "已请求任务树恢复唤醒，对象为",
  "issue.tree_resume_wake_failed": "任务树恢复唤醒失败，对象为",
  "issue.tree_cancel_status_updated": "任务树取消状态已更新，对象为",
  "issue.tree_wakeup_deferred": "任务树唤醒已推迟，对象为",
  "issue.admin_force_release": "管理员强制释放任务，对象为",
  "issue.checkout_lock_adopted": "已接管任务认领锁，对象为",
  "issue.stale_lock_cleared": "已清除过期锁，对象为",
  "issue.legacy_workspace_rehomed": "旧工作区已迁移，对象为",
  "issue.scheduled_retry_retry_now": "已计划立即重试，对象为",
  "issue.run_stop_confirmed": "已确认停止运行，对象为",
  "issue.context_compaction_requested": "已请求压缩上下文，对象为",
  "issue.automation_conversation_started": "自动化对话已开始，对象为",
  "issue.conversation_session_started": "对话会话已开始，对象为",
  "issue.antigravity_swarm_started": "Antigravity 群组已启动，对象为",
  "issue.blocker_stalled_wake": "阻塞项停滞唤醒，对象为",
  "issue.blockers_resolved_wake_emitted": "已发出阻塞解除唤醒，对象为",
  "issue.queued_comments_interrupted": "排队评论已中断，对象为",
  "issue.queued_comment_steered": "已调整排队评论，对象为",
  "issue.retry_requested_by_agent": "Agent 请求重试，对象为",
  "issue.retry_requested": "已请求重试，对象为",
  "issue.monitor_deferred": "监控已推迟，对象为",
  "issue.monitor_dispatch_failed": "监控调度失败，对象为",
  "issue.continued_automatically": "已自动继续，对象为",
  "issue.child_created": "创建了子任务，对象为",
  "issue.child_deleted": "删除了子任务，对象为",
  "issue.inbox_touched": "更新了任务收件箱，对象为",
  "issue.inbox_archived": "已归档到收件箱，对象为",
  "issue.inbox_unarchived": "已从收件箱取消归档，对象为",
  "issue.execution_waiting": "等待执行，对象为",
  "issue.execution_recovery_settled": "任务执行恢复已处理，对象为",
  "issue.fresh_workspace_selected": "已选择新的工作区，对象为",
  "issue.retry_workspace_reused": "重试复用了工作区，对象为",
  "issue.assignment_wakeup_requested": "已请求分配唤醒，对象为",
  "issue.kv_labels_updated": "已更新 KV 标签，对象为",
  "issue.file_resource_list": "列出任务文件资源，对象为",
  "issue.file_resource_list_denied": "列出任务文件资源被拒绝，对象为",
  "issue.file_resource_resolve": "解析任务文件资源，对象为",
  "issue.file_resource_resolve_denied": "解析任务文件资源被拒绝，对象为",
  "issue.file_resource_download": "下载任务文件资源，对象为",
  "issue.file_resource_download_denied": "下载任务文件资源被拒绝，对象为",
  "issue.file_resource_content_read": "读取任务文件资源内容，对象为",
  "issue.attachment.read": "读取附件，对象为",
  "issue.interaction_cancelled": "会话交互已取消，对象为",
  "issue.interaction.withdrawn": "会话交互已撤回，对象为",
  "issue.cancelled": "任务已取消",
  "issue.completed": "任务已完成",
  "issue.reopened": "任务已重新打开",
  "issue.reassigned": "任务已重新分配",
  "issue.handed_off": "任务已移交",
  "issue.assigned": "任务已分配",
  "issue.assignment": "任务分配",
  "issue.claimed": "已认领任务",
  "issue.claim_released": "已释放任务认领",
  "issue.checkout": "认领任务",
  "issue.viewed": "查看了任务",
  "issue.relations.updated": "任务关系已更新",
  "issue.dependencies_changed": "任务依赖关系已变更",
  "issue.work_product_created": "创建了工作产物，对象为",
  "issue.work_product_updated": "更新了工作产物，对象为",
  "issue.work_product_deleted": "删除了工作产物，对象为",
  "issue.document_restored": "已恢复文档，对象为",
  "issue.document_upserted": "已写入文档，对象为",
  "issue.document_annotation_thread_created": "创建了文档批注线程，对象为",
  "issue.document_annotation_thread_resolved": "文档批注线程已解决，对象为",
  "issue.document_annotation_comment_added": "添加了文档批注评论，对象为",
  "issue.document_annotation_remapped": "文档批注已重新映射，对象为",
  "issue.document_annotation_comment_reaction_added": "添加了文档批注表情回应，对象为",
  "issue.document_annotation_comment_reaction_removed": "移除了文档批注表情回应，对象为",
  "issue.mcp_app_context_updated": "MCP 应用上下文已更新，对象为",
  "issue.mcp_app_message_sent": "已发送 MCP 应用消息，对象为",
  "issue.response_publication_failed": "回复发布失败，对象为",
  "issue.task_watchdog_fingerprint_reviewed": "任务看门狗指纹已审查，对象为",
  "issue.task_watchdog_triggered": "任务看门狗已触发，对象为",
  "issue.task_watchdog_followups_serialized": "任务看门狗后续处理已串行化，对象为",
  "issue.watchdog_created": "创建了看门狗，对象为",
  "issue.watchdog_removed": "移除了看门狗，对象为",
  "issue.ownership_owner_gone_confirmed": "已确认所有者离开，对象为",
  "issue.workspace_writer_released_continued": "工作区写锁已释放并继续，对象为",
  "issue.workspace_recovery_rearmed": "工作区恢复已重新准备，对象为",
  "issue.review_path_recovery_queued": "评审路径恢复已排队，对象为",
  "issue.review_path_recovery_exhausted": "评审路径恢复已耗尽，对象为",
  "issue.status_decision_recorded": "已记录状态决策，对象为",
  "agent.skills_synced": "同步了 Agent 技能，对象为",
  "issue.blockers_updated": "更新了阻塞项，对象为",
  "budget.policy_upserted": "保存了预算策略，对象为",
  "agent.identity.created": "创建了 Agent 身份，对象为",
  "recovery.invariant_violation": "检测到恢复不变量异常，对象为",
  "agent.lifecycle_retried": "重试了 Agent 生命周期操作，对象为",
  "issue.cross_issue_influence_observed": "记录了跨任务影响，对象为",
  "routine.revision_created": "创建了例行任务修订版本，对象为",
  "label.created": "创建了标签，对象为",
  "agent.hire_created": "创建了 Agent 招聘请求，对象为",
  "routine.created": "创建了例行任务，对象为",
  "routine.trigger_created": "创建了例行任务触发器，对象为",
  "plugin.managed_skill.reconciled": "已同步插件托管技能，对象为",
  "company.skill_created": "创建了组织技能，对象为",
  "board_api_key.revoked": "撤销了董事会 API Key，对象为",
  "ai_connection.local_login_started": "启动了 AI 连接本地登录，对象为",
  "issue.conversation_opened": "打开了任务对话，对象为",
  "instance.settings.experimental_updated": "更新了实例实验性设置",
  "primary_agent.initialized": "初始化了主 Agent，对象为",
  "budget.hard_threshold_crossed": "预算达到硬性阈值，对象为",
  "announcement.dismissed": "关闭了公告，对象为",
  "ai_connection.connected": "连接了 AI 账户，对象为",
  "plugin.local_folder.configured": "配置了插件本地目录，对象为",
  "plugin.installed": "安装了插件，对象为",
  "data.energy_backfill_approved": "批准了能源数据回填，对象为",
  "quality.rule_version_updated": "更新了质量规则版本，对象为",
  "project.stage_gate": "设置了项目阶段门禁，对象为",
  "integration.blocked": "集成被阻塞，对象为",
  "material.flow_gap_noted": "记录了物料流程缺口，对象为",
  "recent_tasks.recorded": "记录了近期任务，对象为",
  "training.plan_published_draft": "发布了培训计划草稿，对象为",
  "plugin.managed_agent.created": "创建了插件托管 Agent，对象为",
  "ops.backup_policy_reviewed": "审查了备份策略，对象为",
  "ai_connection.local_login_cancelled": "取消了 AI 连接本地登录，对象为",
  "approval.resource_request_rejected": "拒绝了资源申请审批，对象为",
  "data.mapping_updated": "更新了数据映射，对象为",
  "accounting.trace_snapshot_created": "创建了核算追踪快照，对象为",
  "approval.report_template_decided": "决定了审批报告模板，对象为",
  "audit.retention_policy_checked": "检查了审计保留策略，对象为",
  "qa.uat_blocked": "UAT 验收被阻塞，对象为",
  "permission.matrix_published_draft": "发布了权限矩阵草稿，对象为",
  "material.supplier_scope_registered": "登记了物料供应商范围，对象为",
  "agent.approved": "批准了 Agent，对象为",
  "standard.version_draft": "创建了标准版本草稿，对象为",
  "approval.revision_requested": "请求修订审批，对象为",
  "integration.retry_succeeded": "集成重试成功，对象为",
  "invite.created": "创建了邀请，对象为",
  "workspace_preferences.updated": "更新了工作区偏好设置，对象为",
  "project.workspace_updated": "更新了项目工作区，对象为",
  "system.model_policy_configured": "配置了系统模型策略，对象为",
  "energy.optimization_identified": "识别了能源优化机会，对象为",
  "qa.integration_failed_gate": "QA 集成失败门禁，对象为",
  "decision_queue.seeded": "初始化了决策队列，对象为",
  "data.warehouse_variance_flagged": "标记了数据仓库差异，对象为",
  "approval.resubmitted": "重新提交了审批，对象为",
  "acceptance.not_ready": "验收尚未就绪，对象为",
  "decision_queue_item.seeded": "初始化了决策队列项，对象为",
};

const ISSUE_ACTIVITY_LABELS: Record<string, string> = {
  "issue.created": "created the issue",
  "issue.updated": "updated the issue",
  "issue.checked_out": "checked out the issue",
  "issue.released": "released the issue",
  "issue.comment_added": "added a comment",
  "issue.comment_cancelled": "cancelled a queued comment",
  "issue.queued_comment_edited": "edited a queued comment",
  "issue.queued_comments_reordered": "reordered queued comments",
  "issue.queued_comment_discarded": "discarded a queued comment",
  "issue.comment_deleted": "deleted a comment",
  "issue.feedback_vote_saved": "saved feedback on an AI output",
  "issue.attachment_added": "added an attachment",
  "issue.attachment_removed": "removed an attachment",
  "issue.document_created": "created a document",
  "issue.document_updated": "updated a document",
  "issue.document_locked": "locked a document",
  "issue.document_unlocked": "unlocked a document",
  "issue.document_deleted": "deleted a document",
  "issue.monitor_scheduled": "scheduled a monitor",
  "issue.monitor_triggered": "triggered a monitor",
  "issue.monitor_cleared": "cleared a monitor",
  "issue.monitor_skipped": "skipped a monitor",
  "issue.monitor_exhausted": "exhausted a monitor",
  "issue.monitor_recovery_wake_queued": "queued a monitor recovery wake",
  "issue.monitor_recovery_issue_created": "created a monitor recovery issue",
  "issue.monitor_escalated_to_board": "requested user input on a monitor",
  "issue.deleted": "deleted the issue",
  "issue.successful_run_handoff_required": "Run finished without a clear next step",
  "issue.successful_run_handoff_resolved": "Next step chosen",
  "issue.successful_run_handoff_escalated": "Run finished without a next step - recovery escalated",
  "issue.cross_issue_influence_cap_rejected": "hit the per-run cross-task write cap",
  "issue.cross_issue_influence_observed": "made a cross-task write",
  "issue.attribution_spoof_rejected": "tried to choose its own responsible user",
  "issue.recovery_action_opened": "Opened a source-scoped recovery action",
  "issue.workspace_recovered": "Saved work recovered.",
  "issue.retry_continued_from_saved_work": "Retry continued from saved work.",
  "issue.workspace_recovery_requested": "Requested workspace recovery",
  "issue.previous_run_files_waiting": "Still working to save the previous run's unsaved files. New runs start once they are saved. Paperclip keeps trying on its own.",
  "issue.previous_run_files_lost": "Could not save the previous run's unsaved files because they were already gone. This task continues from its last save.",
  "issue.recovery_action_resolved": "Resolved the recovery action",
  "issue.recovery_action_escalated": "Escalated the recovery action",
  "issue.accepted_plan_decomposition_updated": "updated the accepted-plan decomposition",
  "agent.created": "created an agent",
  "agent.updated": "updated the agent",
  "agent.paused": "paused the agent",
  "agent.resumed": "resumed the agent",
  "agent.error_cleared": "cleared the agent error",
  "agent.terminated": "terminated the agent",
  "heartbeat.invoked": "invoked a heartbeat",
  "heartbeat.cancelled": "cancelled a heartbeat",
  "heartbeat.output_stale_source_resolved": "System folded a stale run",
  "heartbeat.output_stale_recovery_recursion_refused": "Refused recovery-on-recovery escalation",
  "approval.created": "requested approval",
  "approval.approved": "approved",
  "approval.rejected": "rejected",
  "issue.thread_interaction_created": "asked for a decision",
  "issue.thread_interaction_accepted": "accepted the request",
  "issue.thread_interaction_rejected": "rejected the request",
  "issue.thread_interaction_answered": "answered the request",
  "issue.thread_interaction_withdrawn": "withdrew the request",
  "issue.thread_interaction_cancelled": "cancelled the request",
  "issue.thread_interaction_skipped": "skipped the request",
  "issue.thread_interaction_dismissed": "deferred the request",
  "issue.thread_interaction_expired": "expired the request",
  "issue.thread_interaction_item_verdicts_submitted": "submitted verdicts on the request",
  "issue.thread_interaction_decision_submitted": "submitted a decision on the interactive review",
  "issue.stalled_review_decided": "recorded a review verdict",
  "issue.connection_content_deleted": "deleted connected app content",
  "issue.connection_content_deletion_incomplete": "partly deleted connected app content; some is still in use",
};

const ENTITY_LABELS: Record<string, string> = {
  company: "组织",
  agent: "Agent",
  goal: "目标",
  project: "项目",
  routine: "例行任务",
  heartbeat_run: "运行",
  approval: "审批",
  tool_connection: "连接",
  tool_application: "应用",
  company_skill: "组织技能",
  plugin: "插件",
  user: "用户",
  instance_settings: "实例设置",
  environment: "环境",
  environment_lease: "环境租约",
  issue: "任务",
};

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function googleProviderAccessResult(details: ActivityDetails): string | null {
  const access = asRecord(details?.providerAccess);
  return access?.provider === "google" ? readText(access.result) : null;
}

function formatToolLabel(details: ActivityDetails): string {
  const name = readText(details?.upstreamToolName)
    ?? readText(details?.tool)?.replace(/^(?:mcp|app)\.[^:]*:|^(?:mcp|app)\.[a-z0-9-]*-[0-9a-f]{8}\./, "").replace(/-[0-9a-f]{16}$/, "");
  const title = readText(details?.toolTitle);
  if (!name) return title ?? tr("一个应用操作");
  return googleWorkspaceToolTitle(name, title) ?? name.replace(/[._-]+/g, " ");
}

export function formatActivityEntityLabel(entityType: string, details?: Record<string, unknown> | null): string {
  const name = readText(details?.name);
  if (entityType === "tool_application" && name) return name;
  if (entityType === "tool_connection" && googleProviderAccessResult(details)) return tr("Google Workspace 连接");
  return tr(ENTITY_LABELS[entityType] ?? entityType.replace(/[._]+/g, " "));
}

export function formatActivityOutcome(action: string, details?: Record<string, unknown> | null): string | null {
  if (action === "tool_application.archived" && details?.reason === "last_connection_removed") {
    return tr("Its last connection was removed.");
  }
  return null;
}

/**
 * `issue.stalled_review_decided` carries the verb the actor chose, so the line
 * names the verdict ("approved the review") rather than the generic action.
 * Mirrors `StalledReviewDecisionAction` in shared.
 */
const STALLED_REVIEW_DECISION_LABELS: Record<string, string> = {
  approve: "批准了评审",
  request_changes: "要求修改评审内容",
  send_back: "将评审退回继续处理",
};

/**
 * `issue.thread_interaction_accepted` / `_rejected` fire for *every* interaction
 * kind, not only for a review. A task suggestion or a question is accepted, not
 * approved, so the kind on the event picks the verb. Kinds absent from a map
 * keep the neutral "accepted the request" wording from the tables above, which
 * is also the fallback for an event that carries no kind.
 */
const INTERACTION_ACCEPTED_LABELS: Record<string, string> = {
  request_confirmation: "批准了请求",
  request_checkbox_confirmation: "批准了请求",
  suggest_tasks: "接受了任务建议",
  ask_user_questions: "接受了回答",
};

const INTERACTION_REJECTED_LABELS: Record<string, string> = {
  request_confirmation: "拒绝了请求",
  request_checkbox_confirmation: "拒绝了请求",
  suggest_tasks: "拒绝了任务建议",
  ask_user_questions: "拒绝了问题",
};

/**
 * Kind-aware wording for an interaction outcome, or `null` when the tables
 * above already say it well enough.
 */
function formatInteractionOutcomeLabel(action: string, details: ActivityDetails): string | null {
  const table = action === "issue.thread_interaction_accepted"
    ? INTERACTION_ACCEPTED_LABELS
    : action === "issue.thread_interaction_rejected"
      ? INTERACTION_REJECTED_LABELS
      : null;
  if (!table) return null;
  const kind = typeof details?.interactionKind === "string" ? details.interactionKind : null;
  return kind ? table[kind] ?? null : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

const HUMANIZED_VALUE_LABELS: Record<string, string> = {
  backlog: "待规划",
  todo: "待办",
  in_progress: "进行中",
  in_review: "待审核",
  done: "已完成",
  cancelled: "已取消",
  blocked: "已阻塞",
  monitoring: "监控中",
  idle: "空闲",
  urgent: "紧急",
  critical: "紧急",
  high: "高",
  medium: "中",
  low: "低",
  none: "无",
};

function humanizeValue(value: unknown): string {
  if (typeof value !== "string") return String(value ?? "无");
  return HUMANIZED_VALUE_LABELS[value] ?? value.replace(/_/g, " ");
}

function isActivityParticipant(value: unknown): value is ActivityParticipant {
  const record = asRecord(value);
  if (!record) return false;
  return record.type === "agent" || record.type === "user";
}

function isActivityIssueReference(value: unknown): value is ActivityIssueReference {
  return asRecord(value) !== null;
}

function readParticipants(details: ActivityDetails, key: string): ActivityParticipant[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityParticipant);
}

function readIssueReferences(details: ActivityDetails, key: string): ActivityIssueReference[] {
  const value = details?.[key];
  if (!Array.isArray(value)) return [];
  return value.filter(isActivityIssueReference);
}

function formatUserLabel(userId: string | null | undefined, options: ActivityFormatOptions = {}): string {
  if (!userId) return tr("User");
  if (userId === "local-board") return options.userProfileMap?.get(userId)?.label ?? tr("Local user");
  if (options.currentUserId && userId === options.currentUserId) return tr("You");
  const profile = options.userProfileMap?.get(userId);
  if (profile) return profile.label;
  return tr("用户 {{id}}", { id: userId.slice(0, 5) });
}

function formatParticipantLabel(participant: ActivityParticipant, options: ActivityFormatOptions): string {
  if (participant.type === "agent") {
    const agentId = participant.agentId ?? "";
    return options.agentMap?.get(agentId)?.name ?? tr("Agent");
  }
  return formatUserLabel(participant.userId, options);
}

function formatIssueReferenceLabel(reference: ActivityIssueReference): string {
  if (reference.identifier) return reference.identifier;
  if (reference.title) return reference.title;
  if (reference.id) return reference.id.slice(0, 8);
  return tr("Task");
}

function formatChangedEntityLabel(
  singular: string,
  plural: string,
  labels: string[],
): string {
  if (labels.length <= 0) return plural;
  if (labels.length === 1) return `${singular} ${labels[0]}`;
  return `${labels.length} ${plural}`;
}

function readNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

function readStringArrayLength(value: unknown): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((entry) => typeof entry === "string" && entry.length > 0).length;
}

function formatAcceptedPlanDecompositionDetail(details: ActivityDetails): string | null {
  if (!details) return null;
  const status = typeof details.status === "string" ? details.status : null;
  const requested = readNumber(details.requestedChildCount);
  const totalChildren = readStringArrayLength(details.childIssueIds);
  const newlyCreated = readStringArrayLength(details.newlyCreatedChildIssueIds);
  const reused = Math.max(0, totalChildren - newlyCreated);
  const parts: string[] = [];
  if (newlyCreated > 0) parts.push(tr("新建 {{count}} 个", { count: newlyCreated }));
  if (reused > 0) parts.push(tr("复用 {{count}} 个", { count: reused }));
  if (parts.length === 0 && requested !== null) parts.push(tr("请求 {{count}} 个", { count: requested }));
  const summary = parts.length > 0 ? parts.join(tr("、")) : null;
  if (status === "completed" && summary) return tr("拆解已完成（{{summary}}）", { summary });
  if (status === "completed") return tr("拆解已完成");
  if (status === "in_flight" && summary) return tr("拆解进行中（{{summary}}）", { summary });
  return summary;
}

function formatIssueUpdatedVerb(details: ActivityDetails): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  if (details.status !== undefined) {
    const from = previous.status;
    const to = humanizeValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    return from
      ? tr(`状态由 ${humanizeValue(from)} 变更为 ${to}，对象为`)
      : tr(`状态变更为 ${to}，对象为`);
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    return from
      ? tr(`优先级由 ${humanizeValue(from)} 变更为 ${humanizeValue(details.priority)}，对象为`)
      : tr(`优先级变更为 ${humanizeValue(details.priority)}，对象为`);
  }
  return null;
}

function formatAssigneeName(details: ActivityDetails, options: ActivityFormatOptions): string | null {
  if (!details) return null;
  const agentId = details.assigneeAgentId;
  const userId = details.assigneeUserId;
  if (typeof agentId === "string" && agentId) {
    return options.agentMap?.get(agentId)?.name ?? tr("Agent");
  }
  if (typeof userId === "string" && userId) {
    return formatUserLabel(userId, options);
  }
  return null;
}

function formatIssueUpdatedAction(details: ActivityDetails, options: ActivityFormatOptions = {}): string | null {
  if (!details) return null;
  const previous = asRecord(details._previous) ?? {};
  const parts: string[] = [];

  if (details.status !== undefined) {
    const from = previous.status;
    const to = humanizeValue(details.status === "in_review" && details.externalConversationState === "waiting" ? "idle" : details.status);
    parts.push(
      from
        ? `changed the status from ${humanizeValue(from)} to ${to}`
        : `changed the status to ${to}`,
    );
  }
  if (details.priority !== undefined) {
    const from = previous.priority;
    parts.push(
      from
        ? `changed the priority from ${humanizeValue(from)} to ${humanizeValue(details.priority)}`
        : `changed the priority to ${humanizeValue(details.priority)}`,
    );
  }
  if (details.assigneeAgentId !== undefined || details.assigneeUserId !== undefined) {
    const assigneeName = formatAssigneeName(details, options);
    parts.push(assigneeName ? tr("指定 {{name}} 为任务负责人", { name: assigneeName }) : tr("清除了负责人"));
  }
  if (details.reviewPolicy !== undefined) {
    // `null` is the default ("anyone can approve"), so it must not read as
    // "changed the review policy to none" (PAP-16506).
    parts.push(tr("审批人策略变更为 {{policy}}", { policy: formatReviewPolicyValue(details.reviewPolicy) }));
  }
  if (details.title !== undefined) parts.push(tr("更新了标题"));
  if (details.description !== undefined) parts.push(tr("更新了描述"));

  return parts.length > 0 ? parts.join(tr("、")) : null;
}

function formatStructuredIssueChange(input: {
  action: string;
  details: ActivityDetails;
  options: ActivityFormatOptions;
  forIssueDetail: boolean;
}): string | null {
  const details = input.details;
  if (!details) return null;

  if (input.action === "issue.blockers_updated") {
    const added = readIssueReferences(details, "addedBlockedByIssues").map(formatIssueReferenceLabel);
    const removed = readIssueReferences(details, "removedBlockedByIssues").map(formatIssueReferenceLabel);
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel(tr("阻塞项"), tr("阻塞项"), added);
      return input.forIssueDetail ? tr("添加了 {{items}}", { items: changed }) : tr("添加了 {{items}}，对象为", { items: changed });
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel(tr("阻塞项"), tr("阻塞项"), removed);
      return input.forIssueDetail ? tr("移除了 {{items}}", { items: changed }) : tr("移除了 {{items}}，对象为", { items: changed });
    }
    return input.forIssueDetail ? tr("更新了阻塞项") : tr("更新了阻塞项，对象为");
  }

  if (input.action === "issue.reviewers_updated" || input.action === "issue.approvers_updated") {
    const added = readParticipants(details, "addedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const removed = readParticipants(details, "removedParticipants").map((participant) => formatParticipantLabel(participant, input.options));
    const singular = input.action === "issue.reviewers_updated" ? tr("评审人") : tr("审批人");
    const plural = input.action === "issue.reviewers_updated" ? tr("评审人") : tr("审批人");
    if (added.length > 0 && removed.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, added);
      return input.forIssueDetail ? tr("添加了 {{items}}", { items: changed }) : tr("添加了 {{items}}，对象为", { items: changed });
    }
    if (removed.length > 0 && added.length === 0) {
      const changed = formatChangedEntityLabel(singular, plural, removed);
      return input.forIssueDetail ? tr("移除了 {{items}}", { items: changed }) : tr("移除了 {{items}}，对象为", { items: changed });
    }
    return input.forIssueDetail ? tr("更新了 {{items}}", { items: plural }) : tr("更新了 {{items}}，对象为", { items: plural });
  }

  return null;
}

export function formatActivityVerb(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action.startsWith("tool_gateway.")) {
    const tool = formatToolLabel(details);
    const isTest = details?.source === "test";
    if (action === "tool_gateway.call_completed") return tr(isTest ? `测试了 ${tool}，对象为` : `使用了 ${tool}，对象为`);
    if (action === "tool_gateway.call_allowed") return tr(isTest ? `开始测试 ${tool}，对象为` : `被允许使用 ${tool}，对象为`);
    if (action === "tool_gateway.call_denied") return tr(`被阻止使用 ${tool}，对象为`);
    if (action === "tool_gateway.approval_requested") return tr(`请求使用 ${tool}，对象为`);
    if (action === "tool_gateway.call_failed") return tr(isTest ? `无法测试 ${tool}，对象为` : `无法使用 ${tool}，对象为`);
    if (action === "tool_gateway.call_deferred") return tr(isTest ? `未能完成测试 ${tool}，对象为` : `未能完成使用 ${tool}，对象为`);
    if (action === "tool_gateway.session_created") return tr("打开应用会话，对象为");
    if (action === "tool_gateway.session_rejected") return tr("被阻止打开应用会话，对象为");
    if (action === "tool_gateway.discovery") return tr("发现了应用操作，对象为");
  }

  if (action === "issue.updated") {
    const issueUpdatedVerb = formatIssueUpdatedVerb(details);
    if (issueUpdatedVerb) return issueUpdatedVerb;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return `${label}${tr("，对象为")}`;
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return tr(`{{action}}，对象为`, { action: outcomeLabel });

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: false,
  });
  if (structuredChange) return structuredChange;

  const knownVerb = ACTIVITY_ROW_VERBS[action];
  if (knownVerb) return knownVerb;
  return tr(action.replace(/[._]/g, " "));
}

export function formatIssueActivityAction(
  action: string,
  details?: Record<string, unknown> | null,
  options: ActivityFormatOptions = {},
): string {
  if (action === "issue.updated") {
    const issueUpdatedAction = formatIssueUpdatedAction(details, options);
    if (issueUpdatedAction) return issueUpdatedAction;
  }

  const structuredChange = formatStructuredIssueChange({
    action,
    details,
    options,
    forIssueDetail: true,
  });
  if (structuredChange) return structuredChange;

  if (action === "issue.accepted_plan_decomposition_updated") {
    const detail = formatAcceptedPlanDecompositionDetail(details);
    if (detail) return detail;
  }

  if (action === "issue.stalled_review_decided") {
    const decision = typeof details?.action === "string" ? details.action : null;
    const label = decision ? STALLED_REVIEW_DECISION_LABELS[decision] : null;
    if (label) return label;
  }

  const outcomeLabel = formatInteractionOutcomeLabel(action, details);
  if (outcomeLabel) return outcomeLabel;

  if (action.startsWith("issue.monitor_") && details) {
    const serviceName = typeof details.serviceName === "string" && details.serviceName.trim()
      ? details.serviceName.trim()
      : null;
    const base = ISSUE_ACTIVITY_LABELS[action] ? tr(ISSUE_ACTIVITY_LABELS[action]) : tr(action.replace(/[._]/g, " "));
    return serviceName ? tr("{{base}}，服务：{{service}}", { base, service: serviceName }) : base;
  }

  if (
    (
      action === "issue.document_created" ||
      action === "issue.document_updated" ||
      action === "issue.document_locked" ||
      action === "issue.document_unlocked" ||
      action === "issue.document_deleted"
    ) &&
    details
  ) {
    const key = typeof details.key === "string" ? details.key : "document";
    const title = typeof details.title === "string" && details.title ? ` (${details.title})` : "";
    return `${tr(ISSUE_ACTIVITY_LABELS[action] ?? action)} ${key}${title}`;
  }

  return tr(ISSUE_ACTIVITY_LABELS[action] ?? action.replace(/[._]/g, " "));
}
