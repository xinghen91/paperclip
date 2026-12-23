// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Goal, Issue } from "@paperclipai/shared";
import { tr } from "@/i18n";
import { KanbanBoard } from "./KanbanBoard";

vi.mock("@/lib/router", () => ({
  Link: ({ children, to, disableIssueQuicklook: _q, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; disableIssueQuicklook?: boolean }) =>
    <a href={to} {...props}>{children}</a>,
}));

const issue = (projectId: string | null) => ({
  id: `issue-${projectId}`, identifier: "PAP-1", companyId: "company-1", projectId, parentId: null,
  title: "Issue 1", status: "todo", priority: "medium", labels: [], labelIds: [],
  createdAt: new Date("2026-05-05T00:00:00.000Z"), updatedAt: new Date("2026-05-05T00:00:00.000Z"),
}) as unknown as Issue;
const projectById = new Map([["project-1", { name: "Commerce platform", color: "royalblue" }]]);
const render = (props: Partial<React.ComponentProps<typeof KanbanBoard>>) =>
  renderToStaticMarkup(<KanbanBoard issues={[issue("project-1")]} projectById={projectById} onUpdateIssue={vi.fn()} {...props} />);

it("shows the project badge on a card only when Project visibility is on", () => {
  const shown = render({ showProjects: true });
  expect(shown).toContain('title="Commerce platform"');
  expect(shown).toContain("background-color:royalblue");
  expect(render({ showProjects: false })).not.toContain("Commerce platform");
  expect(render({})).not.toContain("Commerce platform");
});

it("omits the badge for unset or unknown projects", () => {
  expect(render({ showProjects: true, issues: [issue(null), issue("unknown")] })).not.toContain("h-1.5 w-1.5 shrink-0 rounded-full");
});

describe("business grouping", () => {
  const goals = [
    { id: "goal-energy", companyId: "company-1", title: "能源数据自动采集", description: null, level: "team", status: "active", parentId: null, ownerAgentId: null, createdAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-01T00:00:00Z") },
    { id: "goal-quality", companyId: "company-1", title: "质量与产量统计", description: null, level: "team", status: "active", parentId: null, ownerAgentId: null, createdAt: new Date("2026-01-02T00:00:00Z"), updatedAt: new Date("2026-01-02T00:00:00Z") },
  ] as Goal[];
  const withGoal = (id: string, identifier: string, goalId: string | null) =>
    ({ ...issue(null), id, identifier, goalId }) as unknown as Issue;

  it("partitions cards into one column per business goal and keeps empty goals visible", () => {
    const html = render({
      issues: [withGoal("i1", "SREN-108", "goal-energy"), withGoal("i2", "SREN-117", "goal-quality"), withGoal("i3", "SREN-999", null)],
      goals,
      groupBy: "business",
    });
    expect(html).toContain("能源数据自动采集");
    expect(html).toContain("质量与产量统计");
    expect(html).toContain("SREN-108");
    expect(html).toContain("SREN-117");
    // Unlinked work lands in an explicit catch-all column instead of vanishing.
    expect(html).toContain(tr("Unclassified"));
    expect(html).toContain("SREN-999");
    expect(html).not.toContain("Backlog");
  });

  it("does not show a catch-all column when every task has a business goal", () => {
    const html = render({
      issues: [withGoal("i1", "SREN-108", "goal-energy")],
      goals,
      groupBy: "business",
    });
    expect(html).not.toContain(tr("Unclassified"));
  });

  it("keeps the status board as the default", () => {
    const html = render({ issues: [withGoal("i1", "SREN-108", "goal-energy")], goals });
    expect(html).toContain("Backlog");
    expect(html).not.toContain("能源数据自动采集");
  });
});
