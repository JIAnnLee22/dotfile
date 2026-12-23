/**
 * tool-guard: 在模型试图用 bash 替代专用文件工具时拦截调用。
 *
 * 只拦截可以明确判定的读取/搜索/写文件模式，保留 git、构建、测试、
 * 外部脚本和系统命令；拦截结果会作为工具错误返回给模型，促使其改用
 * read / ffgrep / fffind / edit / write 等专用工具。
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const READ_COMMANDS = new Set([
  "cat",
  "tac",
  "nl",
  "head",
  "tail",
  "less",
  "more",
  "sed",
  "awk",
  "grep",
  "egrep",
  "fgrep",
  "rg",
  "ag",
  "ack",
  "find",
  "fd",
  "ls",
  "ll",
  "dir",
  "tree",
  "wc",
]);

type Heredoc = { delim: string; stripTabs: boolean };

function stripQuoted(text: string): string {
  return text.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, "''");
}

function stripHeredocBodies(command: string): string {
  const lines = command.split("\n");
  const output: string[] = [];
  const queue: Heredoc[] = [];
  let active: Heredoc | null = null;

  for (const line of lines) {
    if (active) {
      const candidate = active.stripTabs ? line.replace(/^\t+/, "") : line;
      if (candidate.trimEnd() === active.delim) {
        active = queue.shift() ?? null;
      }
      continue;
    }

    output.push(line);
    const matches = line.matchAll(/<<(-?)\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/g);
    for (const match of matches) {
      queue.push({ delim: match[3], stripTabs: match[1] === "-" });
    }
    if (queue.length > 0) active = queue.shift() ?? null;
  }

  return output.join("\n");
}

function splitTokens(text: string): string[] {
  return [...text.matchAll(/"(?:\\.|[^"\\])*"|'[^']*'|[^\s]+/g)].map((match) => match[0]);
}

function firstCommand(stage: string): { name: string; tokens: string[] } | null {
  const cleaned = stage.trim().replace(/^[({!]+\s*/, "");
  if (!cleaned) return null;

  const tokens = splitTokens(cleaned);
  const keywords = new Set(["if", "then", "else", "elif", "do", "while", "until", "for", "time", "!"]);
  const wrappers = new Set(["sudo", "command", "env", "nice", "nohup", "timeout"]);

  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (keywords.has(token) || wrappers.has(token)) {
      index++;
      continue;
    }
    if (/^[({!]+$/.test(token) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
      index++;
      continue;
    }
    break;
  }

  if (index >= tokens.length) return null;
  const raw = tokens[index].replace(/[)}]+$/, "");
  const name = raw.includes("/") ? raw.slice(raw.lastIndexOf("/") + 1) : raw;
  return { name, tokens: tokens.slice(index) };
}

function hasOutputRedirect(text: string): boolean {
  const masked = stripQuoted(text);
  return /(?:^|[\s)])(?<![0-9])>>?(?![&=])\s*\S/.test(masked);
}

function detectInlineWrite(command: string): string | null {
  if (/\bsed\b[^\n;|&]*\s(?:-[A-Za-z]*i\S*|--in-place\S*)/.test(command)) {
    return "sed -i modifies files in place";
  }
  if (/\bperl\b[^\n;|&]*\s-[A-Za-z]*i\b/.test(command)) {
    return "perl -i modifies files in place";
  }
  if (/\b(?:python3?|node|bun)\b[^;\n]*(?:<<|(?:^|\s)-[ce]\s)/.test(command)) {
    const writesFile =
      /\b(?:write_text|write_bytes|writeFileSync|writeFile|appendFileSync|appendFile|createWriteStream)\s*\(|\bopen\s*\([^)\n]*['"](?:w|a|x)b?['"]|\.write(?:ln)?\s*\(|\b(?:json|yaml|toml)\.dump\s*\(|\bshutil\.(?:copy|move|copytree|rmtree)\s*\(|\bos\.(?:remove|unlink|rename|replace)\s*\(/;
    if (writesFile.test(command)) return "inline script writes files";
  }
  return null;
}

function hintForCommand(name: string): string {
  switch (name) {
    case "grep":
    case "egrep":
    case "fgrep":
    case "rg":
    case "ag":
    case "ack":
      return `Use ffgrep or grep instead of bash ${name}.`;
    case "find":
    case "fd":
      return `Use fffind or find instead of bash ${name}.`;
    case "ls":
    case "ll":
    case "dir":
    case "tree":
      return `Use the ls tool instead of bash ${name}.`;
    case "sed":
      return "Use read for inspection or edit for changes instead of bash sed.";
    default:
      return `Use read for file contents instead of bash ${name}.`;
  }
}

export function inspectBashCommand(command: string): string | null {
  const inlineWrite = detectInlineWrite(command);
  if (inlineWrite) {
    return `${inlineWrite}. Use the write/edit tools instead of bash for file changes.`;
  }

  const shellPart = stripHeredocBodies(command);

  if (/\$\([^)]*\b(?:cat|head|tail|grep|egrep|fgrep|rg|find|ls|sed|wc)\b/.test(shellPart)) {
    return "Bash command substitution is reading files. Use read, ffgrep/grep, or fffind/find instead.";
  }

  const segments = shellPart.split(/&&|\|\||[;\n]/);
  for (const segment of segments) {
    const pipelines = segment
      .split("|")
      .map((part) => part.trim())
      .filter(Boolean);
    if (pipelines.length === 0) continue;

    const first = firstCommand(pipelines[0]);
    if (!first) continue;
    const name = first.name;

    if (name === "echo" || name === "printf" || name === "cat") {
      if (hasOutputRedirect(segment)) {
        return `Bash ${name} redirection writes files. Use the write/edit tools instead.`;
      }
    }

    if (name === "tee") {
      return "Use the write/edit tools instead of bash tee for file changes.";
    }

    if ((name === "echo" || name === "printf" || name === "cat") &&
        pipelines.slice(1).some((pipeline) => firstCommand(pipeline)?.name === "tee")) {
      return `Piping ${name} into tee writes files. Use the write/edit tools instead.`;
    }

    if (READ_COMMANDS.has(name)) {
      if (name === "tail" && first.tokens.some((token) => /^-[fF]$|^--follow/.test(token))) {
        continue;
      }
      return `${hintForCommand(name)} Bash is only for build, test, git, scripts, and system commands.`;
    }
  }

  return null;
}

export default function toolGuard(pi: ExtensionAPI) {
  let enabled = true;

  pi.on("tool_call", (event) => {
    if (!enabled || event.toolName !== "bash") return;

    const input = event.input as { command?: unknown };
    if (typeof input?.command !== "string") return;

    const reason = inspectBashCommand(input.command);
    if (reason) return { block: true, reason };
  });

  pi.registerCommand("tool-guard", {
    description: "tool-guard 状态或开关：/tool-guard [on|off|status]",
    handler: async (args, ctx) => {
      const action = args.trim().toLowerCase();
      if (action === "on") enabled = true;
      else if (action === "off") enabled = false;
      else if (action !== "" && action !== "status") {
        ctx.ui.notify("用法：/tool-guard [on|off|status]", "warning");
        return;
      }
      ctx.ui.notify(`tool-guard ${enabled ? "已开启" : "已关闭"}。`, "info");
    },
  });
}
