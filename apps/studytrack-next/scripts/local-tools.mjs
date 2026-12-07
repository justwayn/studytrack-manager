import { execFileSync } from "node:child_process";
import { accessSync, constants, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join, resolve, sep } from "node:path";

const home = homedir();
const installs = [
  join(home, "Library", "Application Support", "StudyTrackManager"),
  join(home, ".local", "share", "StudyTrackManager"),
];
const packagePrefixes = [...new Set([process.env.HOMEBREW_PREFIX, "/opt/homebrew", "/usr/local"].filter(Boolean))];
const tempRoots = [tmpdir(), "/tmp", "/var/tmp"].flatMap((dir) => {
  try { return [dir, realpathSync(dir)]; } catch { return [dir]; }
});
export const isTemporaryToolPath = (file) => tempRoots.some((dir) => file === dir || file.startsWith(dir + sep));
const searchPath = (name) => (process.env.PATH ?? "").split(delimiter).filter(Boolean)
  .map((dir) => ({ file: resolve(dir, name) }));

function probe(binary, args, env) {
  return execFileSync(binary, args, { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"], env });
}

function locate({ label, key, override, candidates, inspect, help }) {
  let preferred = override;
  if (preferred) {
    // A stale export can outlive the temporary directory, or point to it through a link.
    let actual = preferred.file;
    try { actual = realpathSync(actual); } catch { /* Also check the original path. */ }
    if (isTemporaryToolPath(preferred.file) || isTemporaryToolPath(actual)) {
      console.warn(`Ignoring ${key}: it points to a temporary installation. Using permanent tool discovery.`);
      preferred = undefined;
    }
  }
  const rejected = [];
  const visited = new Set();
  for (const candidate of preferred ? [preferred] : candidates) {
    const { file } = candidate;
    let binary;
    try {
      accessSync(file, constants.X_OK);
      binary = realpathSync(file);
    } catch {
      if (preferred) rejected.push(file + " (missing or not executable)");
      continue;
    }
    if (isTemporaryToolPath(file) || isTemporaryToolPath(binary) || visited.has(binary)) continue;
    visited.add(binary);
    try {
      const result = inspect(binary);
      if (result) return { ...candidate, binary, ...result };
      rejected.push(file + " (incompatible)");
    } catch {
      rejected.push(file + " (could not run; check architecture and dependencies)");
    }
  }
  throw new Error([label, preferred ? `Check ${key}.` : help, ...rejected].join(" "));
}

export function findMySQL(mode) {
  const key = `STUDYTRACK_${mode}_MYSQL_BASEDIR`;
  const value = process.env[key]?.trim();
  const mysqlBase = (base) => ({ base, file: join(base, "bin", "mysqld") });
  return locate({
    label: "No compatible MySQL 8.4 server found.", key,
    override: value ? mysqlBase(resolve(value)) : undefined,
    candidates: [
      ...installs.map((dir) => mysqlBase(join(dir, "mysql-8.4"))),
      ...packagePrefixes.map((dir) => mysqlBase(join(dir, "opt", "mysql@8.4"))),
      mysqlBase("/usr/local/mysql"), ...searchPath("mysqld"), { file: "/usr/sbin/mysqld" },
    ],
    inspect(binary) {
      const output = probe(binary, ["--no-defaults", "--version"]);
      const version = output.match(/\bVer (8\.4\.\d+)\b/)?.[1];
      if (version && /\b(?:MySQL|Homebrew)\b/i.test(output) && !/MariaDB/i.test(output)) return { version };
    },
    help: "Install MySQL 8.4 as described in docs/migration/LOCAL_DEVELOPMENT.md.",
  });
}

export function findPHP(mode) {
  const key = `STUDYTRACK_${mode}_PHP`;
  const value = process.env[key]?.trim();
  const phpBin = (base) => ({ file: join(base, "bin", "php") });
  if (value && !value.includes(sep)) {
    return locatePHP(key, searchPath(value));
  }
  return locatePHP(key, [], value ? { file: resolve(value) } : undefined);

  function locatePHP(overrideKey, extraCandidates, override) {
    return locate({
      label: "No compatible PHP CLI with PDO MySQL found.", key: overrideKey, override,
      candidates: [
        ...extraCandidates,
        ...installs.map((dir) => phpBin(join(dir, "php-8.4"))),
        ...packagePrefixes.map((dir) => phpBin(join(dir, "opt", "php@8.4"))),
        ...searchPath("php"),
      ],
      inspect(binary) {
        const safeFlags = ["-d", "auto_prepend_file=", "-d", "auto_append_file="];
        const check = "if (PHP_SAPI !== 'cli' || PHP_VERSION_ID < 80100 || !extension_loaded('pdo_mysql')) exit(1); echo PHP_VERSION;";
        for (const flags of [["-n", ...safeFlags], safeFlags]) {
          try {
            const version = probe(binary, [...flags, "-r", check], { PATH: process.env.PATH });
            if (/^\d+\.\d+\.\d+/.test(version)) return { flags, version };
          } catch { /* The system PHP configuration may load PDO MySQL as a shared extension. */ }
        }
      },
      help: "Install PHP 8.4 CLI with PDO MySQL as described in docs/migration/LOCAL_DEVELOPMENT.md.",
    });
  }
}

export function findOpenSSL() {
  return locate({
    label: "No compatible OpenSSL command found.",
    candidates: searchPath("openssl"),
    inspect(binary) {
      if (/OpenSSL|LibreSSL/.test(probe(binary, ["version"]))) return {};
    },
    help: "Install OpenSSL or LibreSSL and put its executable on PATH for the test SMTP certificate.",
  });
}
