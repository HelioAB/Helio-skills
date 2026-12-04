#!/usr/bin/env node
// 夹具脚本：被 SKILL.md 以反斜杠路径提及（触发 windows-backslash-path，Major）。
console.log(process.argv.slice(2).join(" "));
