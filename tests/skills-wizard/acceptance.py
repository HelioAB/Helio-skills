"""Run with python3 on POSIX after npm install. All writes stay in a temporary sandbox."""
import json
import os
from pathlib import Path
import pty
import re
import select
import shutil
import subprocess
import tempfile
import termios

ROOT = Path(__file__).resolve().parents[2]
DOWN, UP, ENTER, ESC, SPACE = '\033[B', '\033[A', '\r', '\033', ' '
INSTALL = [DOWN, ENTER, ENTER]
FINISH = [UP, ENTER]
CUSTOM = [SPACE, DOWN, SPACE, DOWN, SPACE, ENTER]


def terminal(keys, code=0):
    master, slave = pty.openpty()
    termios.tcsetwinsize(slave, (40, 145))
    original = termios.tcgetattr(slave)
    process = subprocess.Popen(['node', cli], cwd=project, env=env, stdin=slave, stdout=slave, stderr=slave)
    frames = []

    def receive():
        data = b''
        while select.select([master], [], [], .08 if data else 2)[0]:
            data += os.read(master, 65536)
        frame = re.sub(r'\x1b\[[0-9;?]*[a-zA-Z]', '', data.decode()).replace('\r', '')
        frames.append(frame)
        return frame

    try:
        receive()
        for key in keys:
            assert process.poll() is None, frames[-2:]
            os.write(master, key.encode())
            receive()
        assert process.wait(timeout=3) == code
        assert termios.tcgetattr(slave) == original
        return frames
    except Exception:
        print(''.join(frames)[-1800:])
        raise
    finally:
        if process.poll() is None:
            process.kill()
            process.wait()
        os.close(master)
        os.close(slave)


def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd or project, env=env, text=True)


def commit():
    run('git', 'add', 'skills', cwd=repo)
    run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.org',
        'commit', '-qm', 'fixture', cwd=repo)


with tempfile.TemporaryDirectory() as sandbox:
    repo, project, home = [Path(sandbox).resolve() / n for n in ('repo', 'long-project-' * 6, 'home')]
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), TERM='xterm-256color',
               NO_COLOR='1', GIT_CONFIG_NOSYSTEM='1')
    for directory in (repo, project, home):
        directory.mkdir()
    for name in ('cli', 'node_modules'):
        shutil.copytree(ROOT / name, repo / name)
    shutil.copy(ROOT / 'catalog.json', repo)
    cli = repo / 'cli/index.mjs'
    for name in json.loads((repo / 'catalog.json').read_text())['skills']:
        folder = repo / 'skills' / name
        folder.mkdir(parents=True)
        (folder / 'SKILL.md').write_text(name)
    for directory in (repo, project):
        run('git', 'init', '-q', cwd=directory)
    commit()
    a, b = [project / host / 'skills' for host in ('.agents', '.claude')]
    exclude = project / '.git/info/exclude'
    original = exclude.read_bytes()
    session = ''.join(terminal([ENTER, ENTER] * 2 + INSTALL + [ESC, ENTER, ESC, ESC, ESC]))
    assert session.count(str(project)) == 1 and '│  目标项目 · ' + str(project) in session
    assert '◇  选择 skill' not in session and '已返回' not in session
    visits = [ENTER, SPACE, ENTER, ENTER, SPACE, ESC, DOWN, ENTER, SPACE, ESC, UP]
    history = terminal(INSTALL + visits + [ESC, ENTER] + FINISH + ['\x03'], 130)
    assert ''.join(history).count('◇  选择 skill') == 1
    assert '◇  选择 skill\n│  已选 3 项\n│\n◆  选择安装方式' in history[-2]
    assert not re.search(r'^(已返回|通用效率|学习沉淀)$', ''.join(history), re.M)
    frames = terminal(INSTALL + [ENTER, SPACE, ESC, ENTER, SPACE, ENTER, DOWN, DOWN, SPACE,
                                 DOWN, DOWN, DOWN, ENTER, ESC, ENTER, ENTER, ENTER, 'y', ESC])
    assert ''.join(frames).count(str(project)) == 1
    assert all(host + ' · 链接' in ''.join(frames) for host in ('.agents/skills', '.claude/skills'))
    assert run('node', cli, 'status').count(' link') == 10
    assert '❯ ◻ 0/3  通用效率' in frames[6]
    assert '│    ◩ 2/3  学习沉淀' in frames[9]
    assert '❯ ◼ 5/5  工程开发' in frames[12] and '◩ 5/7' in frames[12]
    assert '│  ❯ → 完成选择（已选 5 项）' in frames[17]
    assert all((h / 'research').is_symlink() for h in (a, b))
    run('git', 'check-ignore', '-q', '.agents/skills/research')
    assert 'research' in ''.join(terminal([ENTER, ENTER, ESC]))
    print('PASS category navigation, undo, back, dual hosts, Git')
    run('node', cli, 'uninstall', '--category', 'engineering', '--yes')
    assert exclude.read_bytes() == original
    run('node', cli, '--host', a, '--ignore', 'skip', '--category', 'general', '--yes')
    run('node', cli, '--host', b, '--ignore', 'skip', '--category', 'general', '--mode', 'copy', '--yes')
    (a / 'session-log').unlink()
    for name in ('session-log', 'research'):
        shutil.rmtree(b / name)
    local = b / 'grill-x/SKILL.md'
    local.write_text('local')
    copy = INSTALL + FINISH + [DOWN, ENTER]
    text = ''.join(terminal(copy + [ENTER, ENTER, 'y', ESC]))
    assert '转换 2 项' in text and '仅新增项' in text
    assert local.read_text() == 'local' and (a / 'research').is_symlink()
    assert not (b / 'research').is_symlink() and (b / 'research/SKILL.md').read_text() == 'research'
    text = ''.join(terminal(copy + [DOWN, ENTER, ENTER, 'y', ESC]))
    assert run('node', cli, 'status').count('copy up-to-date') == 4
    assert '转换 2 项' in text and local.read_text() == 'local'
    assert '没有变更' in ''.join(terminal(copy + [ENTER, ESC]))
    print('PASS additions only, conversion, no-op')
    remove = INSTALL + [UP, UP, SPACE, SPACE, DOWN, ENTER, ENTER]
    before = exclude.read_bytes()
    for decision in [ESC, ENTER, 'y']:
        keys = [ESC] * 5 if decision == ESC else [decision, ESC]
        text = ''.join(terminal(remove + keys))
        assert '◇  选择 skill\n│  已选 0 项' in text
        assert text.count('◆  执行以上操作？') == 1 and '○ 是 / ● 否' in text
        assert '4 个独立副本，本地修改会丢失' in text and '选择安装方式' not in text
        assert text.count(str(project)) == 1 and '.agents/skills · 独立副本 · 最新 → 卸载' in text
        if decision != 'y':
            assert local.read_text() == 'local' and exclude.read_bytes() == before
            assert run('node', cli, 'status').count('copy up-to-date') == 4
    assert not any(a.iterdir()) and not any(b.iterdir())
    assert (repo / 'skills/grill-x/SKILL.md').read_text() == 'grill-x'
    assert exclude.read_bytes() == original
    print('PASS four copies, back, decline, accept once')
    custom = [DOWN, ENTER] + CUSTOM + ['custom', ENTER]
    text = ''.join(terminal(custom + [UP, UP, UP, SPACE, DOWN, DOWN, ENTER, DOWN, ENTER,
                                       DOWN, ENTER, 'y', ESC]))
    file = project / 'custom/skill-craft/SKILL.md'
    assert file.read_text() == 'skill-craft'
    assert '/custom/skill-craft' in (project / '.gitignore').read_text()
    (repo / 'skills/skill-craft/SKILL.md').write_text('v2')
    commit()
    assert 'outdated' in run('node', cli, 'status', '--host', 'custom')
    text = ''.join(terminal([DOWN, DOWN, ENTER] + CUSTOM + ['custom', ENTER, 'y', ESC]))
    assert 'custom · 独立副本 · 可更新 → 更新副本' in text and text.count(str(project)) == 1
    assert '1 个独立副本' in text and file.read_text() == 'v2'
    assert '越出目标项目' in ''.join(terminal([ENTER] + CUSTOM + ['../home', ENTER, ESC]))
    (a / 'research').mkdir()
    text = ''.join(terminal(INSTALL + [SPACE, UP, ENTER, ENTER, ENTER, ENTER, ESC]))
    assert '保留非托管目录' in text and '.agents/skills/research' in text and text.count(str(project)) == 1
    assert not any((a / 'research').iterdir()) and not any(b.iterdir())
    assert file.read_text() == 'v2'
    terminal(INSTALL + [ENTER, '\x03'], 130)
    assert not any(home.iterdir())
    print('PASS custom host, update, outside project, conflict, Ctrl+C, terminal restored')
