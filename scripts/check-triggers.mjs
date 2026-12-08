#!/usr/bin/env node
// check-triggers.mjs — repo-local check for multi-host explicit invocation conventions
// (see docs/adr/0002-multi-host-explicit-invocation-policy.md).
// Zero dependencies, Node >= 18.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_ROOTS = ['skills', 'drafts'];

function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) return null;

  const lines = match[1].split('\n');
  const data = {};
  let currentKey = null;
  let blockLines = null;

  const flushBlock = () => {
    if (currentKey !== null && blockLines !== null) {
      data[currentKey] = blockLines.join(' ').trim();
      currentKey = null;
      blockLines = null;
    }
  };

  for (const line of lines) {
    if (blockLines !== null) {
      if (/^[ \t]+/.test(line) || line.trim() === '') {
        blockLines.push(line.trim());
        continue;
      }
      flushBlock();
    }

    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, rawVal] = kv;
    if (/^[>|][+-]?$/.test(rawVal)) {
      currentKey = key;
      blockLines = [];
    } else {
      data[key] = rawVal.replace(/^["']|["']$/g, '').trim();
    }
  }
  flushBlock();
  return data;
}

function hasCodexExplicitPolicy(openaiYamlPath) {
  if (!fs.existsSync(openaiYamlPath)) return false;
  const text = fs.readFileSync(openaiYamlPath, 'utf8').replace(/\r\n/g, '\n');
  const uncommented = text
    .split('\n')
    .map((line) => line.replace(/#.*$/, ''))
    .join('\n');
  return /\ballow_implicit_invocation:\s*false\b/.test(uncommented);
}

const errors = [];
let checked = 0;

for (const rootRel of SKILL_ROOTS) {
  const rootDir = path.join(ROOT, rootRel);
  if (!fs.existsSync(rootDir)) continue;

  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillDir = path.join(rootDir, entry.name);
    const skillMdPath = path.join(skillDir, 'SKILL.md');
    if (!fs.existsSync(skillMdPath)) continue;

    checked += 1;
    const relSkill = `${rootRel}/${entry.name}`;
    const content = fs.readFileSync(skillMdPath, 'utf8');
    const fm = parseFrontmatter(content);

    if (!fm) {
      errors.push(`${relSkill}: missing YAML frontmatter in SKILL.md`);
      continue;
    }

    const skillName = fm.name || entry.name;
    const desc = fm.description || '';
    const hasSlash = desc.includes(`/${skillName}`);
    const hasDollar = desc.includes(`$${skillName}`);

    if (!hasSlash || !hasDollar) {
      errors.push(
        `${relSkill}: description must include both /${skillName} and $${skillName} explicit invocation examples`
      );
    }

    const hasClaudeGuard = fm['disable-model-invocation'] === 'true';
    const openaiYamlPath = path.join(skillDir, 'agents', 'openai.yaml');
    const hasCodexFile = fs.existsSync(openaiYamlPath);
    const hasCodexGuard = hasCodexExplicitPolicy(openaiYamlPath);

    if (hasClaudeGuard && !hasCodexGuard) {
      errors.push(
        `${relSkill}: has disable-model-invocation: true but lacks agents/openai.yaml with allow_implicit_invocation: false`
      );
    } else if (!hasClaudeGuard && hasCodexGuard) {
      errors.push(
        `${relSkill}: has agents/openai.yaml (allow_implicit_invocation: false) but lacks disable-model-invocation: true in SKILL.md`
      );
    } else if (hasCodexFile && !hasCodexGuard) {
      errors.push(
        `${relSkill}: agents/openai.yaml exists but does not set allow_implicit_invocation: false`
      );
    }
  }
}

if (errors.length > 0) {
  console.error(`check-triggers: FAILED (${errors.length} issue(s) across ${checked} skill(s)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`check-triggers: PASS (${checked} skill(s) checked)`);
