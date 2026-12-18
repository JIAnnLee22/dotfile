/**
 * 工具选择准则：Pi 1.9.1 在启用 bash 且未启用内置 grep/find/ls 时，会自动在
 * <rules> 顶部加入 "Use bash for file operations like ls, rg, find"。本环境有
 * read/ffgrep/fffind/subagent，这条规则会诱导模型用 bash cat/grep/find 串行处理
 * 一切（deepseek-flash-tx 实测 87% 工具调用是 bash、subagent 为 0）。
 *
 * 在 before_agent_start 重建 rules 段：保留所有工具的 promptGuidelines，但去掉
 * 那条 bash 文件操作规则，并把专用工具与 subagent 规则放到最前面。
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function toolGuidance(pi: ExtensionAPI) {
  pi.on("before_agent_start", (event) => {
    const options = event.systemPromptOptions;
    const hidden = new Set(options.hiddenTools ?? []);
    const declared = (options.selectedTools ?? []).filter((name) => !hidden.has(name));

    const rules: string[] = [];
    const seen = new Set<string>();
    const add = (rule: string) => {
      const text = rule.trim();
      if (!text || seen.has(text)) return;
      seen.add(text);
      rules.push(text);
    };

    if (declared.includes("read") || declared.includes("ffgrep") || declared.includes("fffind")) {
      add(
        "Use read for file contents, ffgrep for content search, and fffind for path search; never use bash cat/sed/head/tail/grep/rg/find/ls for file inspection.",
      );
      add("Use bash only for build, test, git, scripts, and system commands.");
    }
    if (declared.includes("subagent")) {
      add(
        "For tasks with 2+ independent directions, multi-file exploration, parallel review, or isolated edits, call your subagent tool first instead of inspecting files serially in the parent.",
      );
    }

    for (const name of declared) {
      for (const rule of options.toolGuidelines?.[name] ?? []) add(rule);
    }
    for (const rule of options.promptGuidelines ?? []) add(rule);
    add("Be concise in your responses");
    add("Show file paths clearly when working with files");

    options.sections.rules = rules.map((rule) => `- ${rule}`).join("\n");
  });
}
