import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const script = fileURLToPath(new URL('../../skills/to-tickets/scripts/validate-index.mjs', import.meta.url));
const prefix = fileURLToPath(new URL('./validate-', import.meta.url));
const spec = 'Spec: [spec.md](../../spec.md)';
const header = `# Tickets Index

${spec}

| id | path | depends_on |
|---|---|---|`;
const rows = [
  '| T-01 | [T-01-create-note.md](./T-01-create-note.md) | - |',
  '| T-02 | [T-02-edit-note.md](./T-02-edit-note.md) | T-01 |',
  '| T-03 | [T-03-export-note.md](./T-03-export-note.md) | T-01 |',
  '| T-04 | [T-04-export-edited-note.md](./T-04-export-edited-note.md) | T-02, T-03 |',
  '| T-05 | [T-05-read-note.md](./T-05-read-note.md) | - |',
];
const actions = ['新建笔记', '编辑已保存的笔记', '导出笔记', '导出编辑后的笔记', '重开笔记'];
const names = rows.map(row => row.match(/\[(.*?)\]/)[1]);
const index = [header, ...rows.slice(0, 4), ''].join('\n');

function snapshot(file) {
  const info = fs.lstatSync(file, { bigint: true });
  if (info.isDirectory()) return fs.readdirSync(file).sort().map(n => [n, snapshot(join(file, n))]);
  if (info.isSymbolicLink()) return { target: fs.readlinkSync(file) };
  return { bytes: fs.readFileSync(file), ino: info.ino, links: info.nlink };
}

function scenario(label, expected, change = () => {}) {
  test(label, t => {
    const root = fs.mkdtempSync(prefix);
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const dir = join(root, 'r-01', 'tickets');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(join(root, 'spec.md'), '# 笔记\n\n支持保存、重开、编辑与导出。');
    const file = n => join(dir, n ? names[n - 1] : 'INDEX.md');
    const write = (n, data) => fs.writeFileSync(file(n), data);
    function ticket(n) {
      const action = actions[n - 1];
      write(n, `---
id: T-0${n}
---

# T-0${n}: ${action}

## What to build

实现${action}。

## References

- [Spec](../../spec.md)

## Acceptance criteria

- [ ] ${action}后核对正文与输入一致。
`);
    }
    function edit(n, from, to) {
      const old = fs.readFileSync(file(n), 'utf8');
      const updated = old.replace(from, to);
      assert.notEqual(updated, old);
      write(n, updated);
    }
    write(0, index);
    for (let n = 1; n <= 4; n++) ticket(n);
    fs.writeFileSync(join(dir, 'notes.md'), Buffer.from([0, 255]));
    const args = [dir];
    try {
      change({ dir, file, edit, write, ticket, args });
    } catch (error) {
      if (['EPERM', 'ENOTSUP', 'ENOSYS'].includes(error.code) && ['link', 'symlink'].includes(error.syscall)) {
        return t.skip(error.message);
      }
      throw error;
    }
    const before = snapshot(root);
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    assert.deepEqual(snapshot(root), before);
    assert.ifError(result.error);
    assert.equal(result.status, expected ? 1 : 0, result.stderr);
    if (expected) assert.match(result.stderr, expected);
  });
}

scenario('分叉汇合');
scenario('无 Spec 与 References', null, ({ edit }) => {
  edit(0, spec, '');
  for (let n = 1; n <= 4; n++) edit(n, /## References[^]*?(?=## Acceptance)/, '');
});
scenario('逆编号', null, ({ write, ticket }) => {
  ticket(5);
  write(0, index.replace(' T-01 |\n| T-03', ' T-01, T-05 |\n| T-03') + rows[4]);
});
scenario('CRLF 与紧凑表格', null, ({ edit }) => {
  edit(0, / *\| */g, '|');
  for (let n = 0; n <= 4; n++) edit(n, /\n/g, '\r\n');
});
scenario('缺参数', /Invalid arguments/, ({ args }) => args.pop());
scenario('缺索引', /INDEX\.md.*File missing/, ({ file }) => fs.unlinkSync(file(0)));
scenario('漏行', /T-04.*Ticket is missing from INDEX\.md/, ({ edit }) => edit(0, rows[3], ''));
scenario('多行无票', /T-05.*File missing/, ({ write }) => write(0, index + rows[4]));
scenario('断开 Spec', /INDEX.md:3.*Referenced file does not exist/, ({ edit }) => edit(0, /spec.md/g, 'missing.md'));
scenario('断开资料', /T-01.*Referenced file does not exist/, ({ edit }) => edit(1, '/spec.md', '/missing.md'));
scenario('重复 ID', /Duplicate ID T-01/, ({ edit }) => edit(0, '| T-02 |', '| T-01 |'));
scenario('重复路径', /Duplicate path/, ({ edit }) => edit(0, /T-02-edit-note/g, 'T-01-create-note'));
scenario('子目录折返', /Expected Ticket path/, ({ dir, edit }) => {
  fs.mkdirSync(join(dir, 'sub'));
  edit(0, './T-01', './sub/../T-01');
});
for (const [method, error] of [['symlinkSync', /Symbolic links/], ['linkSync', /hard link/]]) {
  scenario(method, error, ({ file }) => {
    fs.unlinkSync(file(2));
    fs[method](file(1), file(2));
  });
}
for (const [label, replacement, error] of [
  ['slug', 'T-01-Bad.md', /slug/],
  ['文件名错号', 'T-06-create-note.md', /Filename.*does not match ID/],
]) {
  scenario(label, error, ({ dir, file, edit }) => {
    fs.renameSync(file(1), join(dir, replacement));
    edit(0, /T-01-create-note\.md/g, replacement);
  });
}
scenario('错表头', /Expected table header/, ({ edit }) => edit(0, 'depends_on', 'parents'));
scenario('行序', /out of ascending ID order/, ({ edit }) => edit(0, rows.slice(0, 2).join('\n'), [rows[1], rows[0]].join('\n')));
scenario('额外字段', /must contain only the id field/, ({ edit }) => edit(1, 'id:', 'title: extra\nid:'));
scenario('票头错号', /Expected Ticket frontmatter to read id: T-01/, ({ edit }) => edit(1, 'id: T-01', 'id: T-02'));
scenario('标题错号', /Expected # T-01: followed by a nonempty title/, ({ edit }) => edit(1, '# T-01', '# T-02'));
scenario('空标题', /Expected # T-01: followed by a nonempty title/, ({ edit }) => edit(1, actions[0], ' '));
scenario('无复选项', /checkbox/, ({ edit }) => edit(1, '[ ]', ''));
for (const [label, deps, error] of [
  ['重复前置', 'T-02, T-02', /Duplicate prerequisite T-02/],
  ['缺前置', 'T-02, T-99', /Missing prerequisite T-99/],
  ['自环', 'T-02, T-04', /T-04 depends on itself/],
]) scenario(label, error, ({ edit }) => edit(0, 'T-02, T-03', deps));
scenario('多票环', /T-01 -> T-04 -> T-02 -> T-01/, ({ edit }) => edit(0, '| - |', '| T-04 |'));
scenario('部分资料链接未闭合', /T-01.*Malformed link with no closing parenthesis/, ({ edit }) => {
  edit(1, '/spec.md)', '/spec.md)\n- [资料](../missing.md');
});

for (const [label, example] of [
  ['多行注释', '<!--\n- [ ] 示例\n-->'],
  ['行末注释', '- [ ] <!-- 示例 -->'],
  ['缩进代码', '    - [ ] 示例'],
  ['制表符代码', '\t- [ ] 示例'],
  ['围栏代码', '```md\n- [ ] 示例\n```'],
]) scenario(label + '不算验收项', /T-01.*checkbox/, ({ edit }) => {
  edit(1, /- \[ \] .+/, example);
});
scenario('行内代码标签与代码示例', null, ({ edit }) => {
  edit(1, '[Spec]', '[`spec.md`]');
  edit(1, '实现新建笔记。', '示例 `[资料](missing.md)` 和 `<!--`。');
});
scenario('代码标签仍检查目标', /T-01.*Referenced file does not exist/, ({ edit }) => {
  edit(1, '[Spec](../../spec.md)', '[`spec.md`](../../missing.md)');
});
scenario('跳过注释后继续核对链接', /T-01.*Referenced file does not exist/, ({ edit }) => {
  edit(1, '实现新建笔记。', '<!--\n```\n--> [资料](missing.md)');
});
scenario('正文含括号的断链', /T-01.*Referenced file does not exist.*doc\(v2\)/, ({ edit }) => {
  edit(1, '实现新建笔记。', '参见 [资料](./doc(v2).md)。');
});
scenario('嵌套括号及相邻链接', null, ({ dir, edit }) => {
  fs.writeFileSync(join(dir, 'doc(v(2)).md'), '资料');
  edit(1, '[Spec]', '[资料](./doc(v(2)).md) [Spec]');
});
scenario('正文链接括号不配对', /T-01.*Malformed link with no closing parenthesis/, ({ edit }) => {
  edit(1, '实现新建笔记。', '参见 [资料](./doc(v2).md');
});
scenario('索引与工单引用同一含括号的 Spec', null, ({ dir, edit }) => {
  fs.renameSync(join(dir, '../../spec.md'), join(dir, '../../spec(v2).md'));
  for (let n = 0; n <= 4; n++) edit(n, /spec\.md/g, 'spec(v2).md');
});
scenario('索引拒绝 Spec 链接后多余的括号', /INDEX.md:3.*Invalid Spec link format/, ({ edit }) => {
  edit(0, spec, spec + ')');
});
