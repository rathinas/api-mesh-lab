#!/usr/bin/env node
// Offline checks for this API Mesh repository. Needs no Adobe credentials.
//
//   node scripts/validate-mesh.mjs                 parse JSON, compile hooks/resolvers
//   node scripts/validate-mesh.mjs --secret-names  print context.secrets.* names used by the mesh
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const MESH_FILE = 'mesh.json';
const JS_FILE = /\.(c|m)?js$/;
const JS_REF = /^(?:\.\/)?([\w./-]+\.(?:c|m)?js)(?:#[\w$]+)?$/;
const HOOK_OR_RESOLVER = /(^|\/)(hooks?|resolvers?)([^/]*)\.(c|m)?js$/i;
const SECRET_REF = /context\.secrets\.([A-Za-z_][A-Za-z0-9_]*)/g;
// Editor and dev-container settings are JSON with comments, not mesh fixtures.
const JSONC_DIRS = ['.vscode/', '.devcontainer/'];
const TEST_DIRS = /^(test|tests|__tests__)\//;

function repoFiles() {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' });
  return out.split('\0').filter(Boolean);
}

function collectJsRefs(node, refs) {
  if (typeof node === 'string') {
    const m = node.match(JS_REF);
    if (m) refs.add(m[1]);
  } else if (Array.isArray(node)) {
    node.forEach((n) => collectJsRefs(n, refs));
  } else if (node && typeof node === 'object') {
    Object.values(node).forEach((n) => collectJsRefs(n, refs));
  }
  return refs;
}

function loadMesh() {
  return JSON.parse(readFileSync(MESH_FILE, 'utf8'));
}

function secretNames() {
  const mesh = loadMesh();
  const sources = [readFileSync(MESH_FILE, 'utf8')];
  for (const ref of collectJsRefs(mesh, new Set())) {
    if (existsSync(ref)) sources.push(readFileSync(ref, 'utf8'));
  }
  const names = new Set();
  for (const text of sources) for (const m of text.matchAll(SECRET_REF)) names.add(m[1]);
  return [...names].sort();
}

function validate() {
  const files = repoFiles();
  let failures = 0;
  const fail = (msg) => {
    console.error(`FAIL ${msg}`);
    failures += 1;
  };

  const jsonFiles = files.filter((f) => f.endsWith('.json') && !JSONC_DIRS.some((d) => f.startsWith(d)));
  let parsed = 0;
  for (const f of jsonFiles) {
    try {
      JSON.parse(readFileSync(f, 'utf8'));
      parsed += 1;
    } catch (e) {
      fail(`${f}: invalid JSON (${e.message})`);
    }
  }
  console.log(`ok   ${parsed}/${jsonFiles.length} JSON file(s) parse: ${jsonFiles.join(', ')}`);

  if (!existsSync(MESH_FILE)) {
    fail(`${MESH_FILE} not found`);
    return failures;
  }
  let mesh;
  try {
    mesh = loadMesh();
  } catch {
    return failures;
  }
  if (!mesh.meshConfig || !Array.isArray(mesh.meshConfig.sources) || mesh.meshConfig.sources.length === 0) {
    fail(`${MESH_FILE}: meshConfig.sources must be a non-empty array`);
  }

  const referenced = collectJsRefs(mesh, new Set());
  for (const ref of referenced) if (!existsSync(ref)) fail(`${MESH_FILE} references missing file ${ref}`);

  const toCheck = new Set([...referenced].filter((f) => existsSync(f)));
  files.filter((f) => JS_FILE.test(f) && HOOK_OR_RESOLVER.test(f) && !TEST_DIRS.test(f)).forEach((f) => toCheck.add(f));
  for (const f of toCheck) {
    try {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    } catch (e) {
      fail(`${f}: node --check failed\n${e.stderr}`);
    }
  }
  console.log(`ok   node --check on ${toCheck.size} hook/resolver file(s): ${[...toCheck].join(', ') || 'none'}`);

  const names = secretNames();
  console.log(`info mesh secrets referenced: ${names.join(', ') || 'none'}`);
  return failures;
}

if (process.argv.includes('--secret-names')) {
  console.log(secretNames().join(' '));
} else {
  const failures = validate();
  if (failures > 0) {
    console.error(`${failures} check(s) failed`);
    process.exit(1);
  }
  console.log('mesh validation passed');
}
