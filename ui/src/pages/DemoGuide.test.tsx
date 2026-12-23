// @vitest-environment jsdom

import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoGuide } from "./DemoGuide";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const companyState = vi.hoisted(() => ({
  prefix: "SREN",
}));

vi.mock("../context/CompanyContext", () => ({
  useCompany: () => ({
    selectedCompany: { issuePrefix: companyState.prefix },
  }),
}));

vi.mock("../context/BreadcrumbContext", () => ({
  useBreadcrumbs: () => ({ setBreadcrumbs: vi.fn() }),
}));

vi.mock("../hooks/usePageContentReady", () => ({
  usePageContentReady: vi.fn(),
}));

vi.mock("@/lib/router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

describe("DemoGuide", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    companyState.prefix = "SREN";
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (root) flushSync(() => root?.unmount());
    root = null;
    container.remove();
    document.body.innerHTML = "";
  });

  function render() {
    root = createRoot(container);
    flushSync(() => {
      root?.render(
        <MemoryRouter initialEntries={["/SREN/demo-guide"]}>
          <Routes>
            <Route path="/:companyPrefix/demo-guide" element={<DemoGuide />} />
          </Routes>
        </MemoryRouter>,
      );
    });
  }

  it("renders the SREN demo path with real internal links and statistics", () => {
    render();
    const text = container.textContent ?? "";
    expect(text).toContain("演示指引");
    expect(text).toContain("山东胜软科技股份有限公司");
    expect(text).toContain("东营港阿米巴核算统计报表研发项目");
    expect(text).toContain("42 已完成 · 1 阻塞 · 1 待审核");
    expect(text).toContain("9 个页面 · 默认空间");
    expect(container.querySelector('a[href="/SREN/issues/SREN-122"]')?.textContent).toContain("打开 SREN-122");
    expect(container.querySelector('a[href="/SREN/wiki/query"]')?.textContent).toContain("向 Wiki 提问");
    expect(container.querySelector('a[href="/CMP/demo-guide"]')?.textContent).toContain("东昌精细化工");
  });

  it("renders the CMP demo path with SOP, equipment, quality tasks and status boundaries", () => {
    companyState.prefix = "CMP";
    render();
    const text = container.textContent ?? "";
    expect(text).toContain("东昌精细化工");
    expect(text).toContain("东昌精细化工·固定业务流程");
    expect(text).toContain("48 已完成 · 24 阻塞");
    expect(text).toContain("6 空闲 · 17 异常");
    expect(text).toContain("未配置");
    expect(container.querySelector('a[href="/CMP/issues/CMP-26"]')?.textContent).toContain("打开 CMP-26");
    expect(container.querySelector('a[href="/CMP/issues/CMP-16"]')?.textContent).toContain("打开 CMP-16");
    expect(container.querySelector('a[href="/CMP/issues/CMP-3"]')?.textContent).toContain("打开 CMP-3");
    expect(container.querySelector('a[href="/CMP/wiki/settings"]')?.textContent).toContain("Wiki 设置");
  });
});
