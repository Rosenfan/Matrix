import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES, SCOPES, TARGETS, installSkills, uninstallSkills } from "./installer.js";

const packagePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json");
const version = JSON.parse(fs.readFileSync(packagePath, "utf8")).version;

const HELP = `Matrix ${version} — Local product lead & anti-slacking reviewer for solo builders and Vibe Coders

Recommended install (Antigravity):
  agy plugin install https://github.com/Rosenfan/Matrix

Fallback CLI (for pure-Skill tools):
  matrix install [directory] [options]   (alias: matrix init)
  matrix uninstall [directory] [options]

Options:
  --lang, --language <${LANGUAGES.join("|")}>     Skill language (default: en)
  --target <${Object.keys(TARGETS).join("|")}>    Skill directory (default: agents -> .agents/skills)
  --global                          Install/uninstall in user home directory
  --scope <${SCOPES.join("|")}>          Installation scope (default: project)
  --force                           Overwrite existing Matrix skill and clean retired v0.4 skills
  --dry-run                         Preview without writing or deleting files
  --json                            Output JSON
  -h, --help                        Show help
  -v, --version                     Show version`;

function parseArgs(argv) {
  const options = {
    command: null,
    directory: null,
    language: "en",
    target: "agents",
    scope: "project",
    force: false,
    dryRun: false,
    json: false,
    help: false,
    version: false
  };

  const tokens = [...argv];
  if (tokens[0] && !tokens[0].startsWith("-")) {
    options.command = tokens.shift();
  }

  const readValue = (flag, inline) => {
    const value = inline !== undefined ? inline : tokens.shift();
    if (!value || value.startsWith("-")) {
      throw new Error(`Option ${flag} requires a value.`);
    }
    return value;
  };

  while (tokens.length > 0) {
    const raw = tokens.shift();
    if (!raw.startsWith("-")) {
      if (options.directory) throw new Error(`Unexpected argument: ${raw}`);
      options.directory = raw;
      continue;
    }
    const eq = raw.indexOf("=");
    const flag = eq > 0 ? raw.slice(0, eq) : raw;
    const inline = eq > 0 ? raw.slice(eq + 1) : undefined;

    if (flag === "-h" || flag === "--help") options.help = true;
    else if (flag === "-v" || flag === "--version") options.version = true;
    else if (flag === "--lang" || flag === "--language") options.language = readValue(flag, inline);
    else if (flag === "--target") options.target = readValue(flag, inline);
    else if (flag === "--scope") options.scope = readValue(flag, inline);
    else if (flag === "--global") options.scope = "global";
    else if (flag === "--force") options.force = true;
    else if (flag === "--dry-run") options.dryRun = true;
    else if (flag === "--json") options.json = true;
    else throw new Error(`Unknown option: ${flag}`);
  }

  return options;
}

function formatInstallText(result) {
  const prefix = result.code === "DRY_RUN" ? "[dry-run] Would install" : "Installed";
  const lines = [
    `${prefix} ${result.installed.join(", ")} (${result.language}) -> ${result.destination}`
  ];
  if (result.cleanedRetired?.length) {
    const cleanVerb = result.code === "DRY_RUN" ? "Would remove" : "Removed";
    lines.push(`${cleanVerb} retired v0.4 skills: ${result.cleanedRetired.join(", ")}`);
  }
  if (result.retiredPresent?.length) {
    lines.push(`Note: found retired skills (${result.retiredPresent.join(", ")}) in ${result.destination}; remove them if unused.`);
  }
  lines.push("Next: invoke $matrix in your coding agent to set up PROJECT.md or review your next change.");
  return lines.join("\n");
}

function formatUninstallText(result) {
  const prefix = result.code === "DRY_RUN" ? "[dry-run] Would remove" : "Removed";
  return result.removed.length
    ? `${prefix} ${result.removed.join(", ")} from ${result.destination}`
    : `No Matrix skills found in ${result.destination}`;
}

export async function main(argv, { home, stdout = console.log, stderr = console.error } = {}) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (argv.includes("--json")) stdout(JSON.stringify({ ok: false, code: "INVALID_INTENT", message: error.message }));
    else stderr(`Matrix error: ${error.message}\nRun matrix --help for usage.`);
    return 2;
  }

  if (options.version) {
    stdout(version);
    return 0;
  }
  if (options.help || !options.command) {
    stdout(HELP);
    return 0;
  }

  const cwd = options.directory ?? process.cwd();
  let result;
  if (options.command === "install" || options.command === "init") {
    result = installSkills({
      target: options.target,
      scope: options.scope,
      language: options.language,
      cwd,
      home,
      force: options.force,
      dryRun: options.dryRun
    });
    if (options.json) stdout(JSON.stringify(result));
    else if (result.ok) stdout(formatInstallText(result));
    else stderr(`Matrix error [${result.code}]: ${result.message}`);
    return result.ok ? 0 : 2;
  }

  if (options.command === "uninstall") {
    result = uninstallSkills({
      target: options.target,
      scope: options.scope,
      cwd,
      home,
      dryRun: options.dryRun
    });
    if (options.json) stdout(JSON.stringify(result));
    else if (result.ok) stdout(formatUninstallText(result));
    else stderr(`Matrix error [${result.code}]: ${result.message}`);
    return result.ok ? 0 : 2;
  }

  const message = `Unknown command "${options.command}". Run matrix --help for usage.`;
  if (options.json) stdout(JSON.stringify({ ok: false, code: "UNKNOWN_COMMAND", message }));
  else stderr(`Matrix error: ${message}`);
  return 2;
}
