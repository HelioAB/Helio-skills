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
FINISH = [UP, ENTER]


def terminal(keys, code=0, cli_path=None, cwd=None, args=()):
    master, slave = pty.openpty()
    termios.tcsetwinsize(slave, (40, 145))
    original = termios.tcgetattr(slave)
    process = subprocess.Popen(['node', cli_path or cli, *args], cwd=cwd or project, env=env, stdin=slave, stdout=slave, stderr=slave)
    frames = []

    def receive(submitting=False):
        data = b''
        # Git checks between submission and the next prompt may outlast a redraw.
        while True:
            ready = '◆'.encode() in data or (data and not submitting)
            if not select.select([master], [], [], .08)[0]:
                if ready or process.poll() is not None:
                    break
                if not select.select([master], [], [], 2)[0]:
                    break
            data += os.read(master, 65536)
        frame = re.sub(r'\x1b\[[0-9;?]*[a-zA-Z]', '', data.decode()).replace('\r', '')
        frames.append(frame)
        return frame

    try:
        receive()
        for key in keys:
            assert process.poll() is None, frames[-2:]
            os.write(master, key.encode())
            receive(key in (ENTER, ESC, 'y'))
        assert process.wait(timeout=3) == code
        assert termios.tcgetattr(slave) == original
        return frames
    except Exception:
        print(''.join(frames)[-2400:])
        raise
    finally:
        if process.poll() is None:
            process.kill()
            process.wait()
        os.close(master)
        os.close(slave)


def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd or project, env=env, text=True)


def commit(target_repo, msg='fixture'):
    run('git', 'add', 'cli', 'catalog.json', 'skills', cwd=target_repo)
    run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.org',
        '-c', 'commit.gpgsign=false', 'commit', '-qm', msg, cwd=target_repo)
    return run('git', 'rev-parse', 'HEAD', cwd=target_repo).strip()


with tempfile.TemporaryDirectory() as sandbox:
    repo, dev, project, home = [
        Path(sandbox).resolve() / n for n in ('repo-main', 'repo-dev', 'long-project-' * 6, 'home')
    ]
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), TERM='xterm-256color',
               NO_COLOR='1', GIT_CONFIG_NOSYSTEM='1')
    for directory in (repo, project, home):
        directory.mkdir()
    for name in ('cli', 'node_modules'):
        shutil.copytree(ROOT / name, repo / name)
    shutil.copy(ROOT / 'catalog.json', repo)
    for name in json.loads((repo / 'catalog.json').read_text())['skills']:
        folder = repo / 'skills' / name
        folder.mkdir(parents=True)
        (folder / 'SKILL.md').write_text('main:' + name)
    run('git', 'init', '-q', '-b', 'main', cwd=repo)
    run('git', 'add', 'skills', cwd=repo)
    run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.org',
        'commit', '-qm', 'before catalog', cwd=repo)
    main_head = commit(repo, 'main init')

    # Create dev worktree with distinguishable X (grill-x), Y (research) and dev-only skill
    run('git', 'worktree', 'add', '-q', '-b', 'feat/dev', str(dev), 'main', cwd=repo)
    shutil.copytree(ROOT / 'node_modules', dev / 'node_modules')
    (dev / 'skills/grill-x/SKILL.md').write_text('dev:grill-x')
    (dev / 'skills/research/SKILL.md').write_text('dev:research')
    (dev / 'skills/dev-only').mkdir(parents=True)
    (dev / 'skills/dev-only/SKILL.md').write_text('dev:dev-only')
    dev_cat = json.loads((dev / 'catalog.json').read_text())
    dev_cat['categories'].append(dict(id='demo', label='实验分类', description='dev only'))
    dev_cat['skills']['dev-only'] = {'categories': ['demo']}
    (dev / 'catalog.json').write_text(json.dumps(dev_cat, indent=2) + '\n')
    dev_head = commit(dev, 'dev changes')

    # Launch CLI from dev worktree to prove main is never substituted by running tree
    cli = dev / 'cli/index.mjs'
    main_cli = repo / 'cli/index.mjs'

    run('git', 'init', '-q', cwd=project)
    a, b = [project / host / 'skills' for host in ('.agents', '.claude')]
    a.mkdir(parents=True)
    # A has main link X (grill-x) and an unrelated unmanaged item
    os.symlink(repo / 'skills/grill-x', a / 'grill-x')
    unmanaged = a / 'other-local'
    unmanaged.mkdir()
    (unmanaged / 'SKILL.md').write_text('keep-unrelated')
    unmanaged_ino = unmanaged.lstat().st_ino

    exclude = project / '.git/info/exclude'
    gitignore = project / '.gitignore'
    old_block = b'# >>> helio-skills >>>\n/.agents/skills/research\n# <<< helio-skills <<<\n'
    original_exclude = old_block + b'# local exclude\r\n*.tmp\r\n'
    original_gitignore = old_block + b'# shared ignore\r\n*.bak\r\nlast'
    exclude.write_bytes(original_exclude)
    gitignore.write_bytes(original_gitignore)

    # -------------------------------------------------------------------------
    # 1. Primary Manage path from dev CLI:
    #    - Verify menu order, default host (.agents only since .claude missing)
    #    - Verify initial state (grill-x link/main, dev-only hidden from main catalog)
    #    - Edit grill-x in Detail -> copy + feat/dev; Space-add research (main link)
    #    - Verify single preview (only X convert-switch + Y add main link, no mode/ignore steps)
    #    - Cancel (default No) -> zero writes
    #    - Repeat and confirm once -> verify filesystem, marker, symlink, unrelated item
    #    - Re-enter Manage -> verify displayed state of both items
    # -------------------------------------------------------------------------
    manage_edit_keys = [
        ENTER,        # Main menu: Manage: skill状态
        ENTER,        # Host step: confirm default (.agents/skills only)
        ENTER,        # Category list: enter 通用效率 (initial focus)
        DOWN,         # Row 1: grill-x
        ENTER,        # Open Detail for grill-x
        DOWN, SPACE,  # Mode -> 独立副本
        DOWN, DOWN, SPACE,  # Source -> main -> feat/dev
        's',          # Save Detail and return to 通用效率
        DOWN, DOWN,   # Move to research (row 3)
        SPACE,        # Add research as main link
        's',          # Save 通用效率 and return to category list
        UP, ENTER,    # Move to → 完成选择 and submit
    ]

    cancel_frames = terminal(manage_edit_keys + [ENTER, ESC])  # Default No -> exit
    cancel_text = ''.join(cancel_frames)
    assert cancel_frames[0].index('Manage: skill状态') < cancel_frames[0].index('Install: 来自worktree') < cancel_frames[0].index('Update: 副本skill') < cancel_frames[0].rindex('退出')
    assert sum('执行以上操作？' in frame for frame in cancel_frames[:-2]) == 1
    assert cancel_frames[-3].count('.agents/skills · ') == 2
    assert 'Install: 来自worktree' in cancel_frames[0]
    assert 'Update: 副本skill' in cancel_frames[0]
    assert '查看状态' not in cancel_frames[0]
    assert cancel_text.count(str(project)) == 1 and '│  目标项目 · ' + str(project) in cancel_text
    assert '❯ ◩ 1/3  通用效率' in cancel_frames[2]
    assert '◩ 1/7  全部 skill' in cancel_frames[2]  # main has 7 skills, dev-only hidden
    assert '◼ grill-x  链接 · main' in cancel_frames[3]
    assert '◻ research' in cancel_frames[3]
    assert '安装方式' in cancel_frames[5] and 'Skill 来源 worktree' in cancel_frames[5]
    assert '◼ grill-x  独立副本 · feat/dev' in cancel_frames[11]
    assert '◼ research  链接 · main' in cancel_frames[14]
    assert '转换并切换' in cancel_text and '链接 → 独立副本（main → feat/dev）  grill-x' in cancel_text
    assert '新增' in cancel_text and '链接（main）  research' in cancel_text
    assert '选择安装方式' not in cancel_text
    assert all(m not in cancel_text for m in ('Git 如何忽略安装路径', '同步 Git 忽略规则', '忽略文件'))
    assert '○ 是 / ● 否' in cancel_text and '已取消，未写入' in cancel_text

    # Cancel wrote nothing
    assert (a / 'grill-x').is_symlink() and (a / 'grill-x').resolve() == (repo / 'skills/grill-x').resolve()
    assert not (a / 'research').exists()
    assert not b.exists()
    assert unmanaged.lstat().st_ino == unmanaged_ino and (unmanaged / 'SKILL.md').read_text() == 'keep-unrelated'
    assert exclude.read_bytes() == original_exclude and gitignore.read_bytes() == original_gitignore

    # Re-do and confirm once
    confirm_frames = terminal(manage_edit_keys + ['y', ESC])
    confirm_text = ''.join(confirm_frames)
    assert '已处理 2 个安装项' in confirm_text
    assert not (a / 'grill-x').is_symlink() and (a / 'grill-x').is_dir()
    assert (a / 'grill-x/SKILL.md').read_text() == 'dev:grill-x'
    marker = json.loads((a / 'grill-x/.helio-origin.json').read_text())
    assert Path(marker['sourceRepo']).resolve() == dev.resolve()
    assert marker['sourceCommit'] == dev_head
    assert (a / 'research').is_symlink() and (a / 'research').resolve() == (repo / 'skills/research').resolve()
    assert not b.exists()
    assert unmanaged.lstat().st_ino == unmanaged_ino and (unmanaged / 'SKILL.md').read_text() == 'keep-unrelated'
    assert exclude.read_bytes() == original_exclude and gitignore.read_bytes() == original_gitignore

    # Re-enter Manage and verify displayed state
    reenter_frames = terminal([ENTER, ENTER, ENTER, ESC, ESC, ESC, ESC])
    assert '◼ grill-x  独立副本 · feat/dev' in reenter_frames[3]
    assert '◼ research  链接 · main' in reenter_frames[3]
    print('PASS primary Manage path from dev CLI (cancel -> confirm -> re-enter)')

    # -------------------------------------------------------------------------
    # 2. Category Esc rollback, Esc back to host selection, Ctrl+C terminal restore
    # -------------------------------------------------------------------------
    rollback_frames = terminal([
        ENTER, ENTER,       # Manage -> host -> category list
        ENTER,              # Enter 通用效率 (2/3 selected)
        DOWN, DOWN, SPACE,  # Toggle session-log -> 3/3
        ESC,                # Esc inside category rolls back!
        ESC,                # Esc in category list returns to host selection!
        '\x03'              # Ctrl+C exits 130 and restores terminal
    ], 130)
    assert '❯ ◩ 2/3  通用效率' in rollback_frames[7]
    assert '选择存放 skill 的目录' in rollback_frames[8]
    print('PASS category Esc rollback, back to host step, Ctrl+C terminal restore')

    # -------------------------------------------------------------------------
    # 3. Empty .claude/skills triggers dual-host default, partial install preserved
    #    when adding another skill, and copy uninstall warns & removes copy
    # -------------------------------------------------------------------------
    b.mkdir(parents=True)  # empty .claude/skills now exists!
    partial_frames = terminal([
        ENTER, ENTER,                   # Manage -> both .agents and .claude default checked
        ENTER,                          # Enter 通用效率
        ESC,                            # Back to category list
        DOWN, DOWN, DOWN, SPACE,        # Space on 元技能 (index 3 -> skill-craft)
        DOWN, DOWN, ENTER,              # Index 4 (all) -> Index 5 (完成选择) -> submit
        'y', ESC                        # Confirm once and exit
    ])
    partial_text = ''.join(partial_frames)
    assert '◼ grill-x  独立副本 · feat/dev · 仅 .agents' in partial_frames[3]
    assert '◼ research  链接 · main · 仅 .agents' in partial_frames[3]
    assert '已处理 2 个安装项' in partial_text
    # Partial items were NOT auto-filled into .claude/skills!
    assert not (b / 'grill-x').exists() and not (b / 'research').exists()
    assert (a / 'skill-craft').is_symlink() and (b / 'skill-craft').is_symlink()
    print('PASS empty .claude default checked, partial items not auto-filled')

    # -------------------------------------------------------------------------
    # 4. Custom host, Update entrypoint, outside-project rejection, Install entrypoint
    # -------------------------------------------------------------------------
    # Add custom host with copy of skill-craft via CLI, commit update in main, then run Update menu
    run('node', main_cli, '--host', 'custom', '--category', 'meta-skill', '--mode', 'copy', '--yes')
    custom_file = project / 'custom/skill-craft/SKILL.md'
    assert custom_file.read_text() == 'main:skill-craft'
    (repo / 'skills/skill-craft/SKILL.md').write_text('main:skill-craft:v2')
    commit(repo, 'update skill-craft')
    assert 'outdated' in run('node', main_cli, 'status', '--host', 'custom')

    # Update menu (index 2): uncheck .agents & .claude, check custom, enter 'custom', confirm 'y'
    custom_select = [SPACE, DOWN, SPACE, DOWN, SPACE, ENTER, 'custom', ENTER]
    upd_frames = terminal([DOWN, DOWN, ENTER] + custom_select + ['y', ESC], cli_path=main_cli)
    upd_text = ''.join(upd_frames)
    assert 'custom · 更新副本' in upd_text and '1 个独立副本，本地修改会丢失' in upd_text
    assert custom_file.read_text() == 'main:skill-craft:v2'

    # Outside project rejected
    out_frames = terminal([ENTER, SPACE, DOWN, SPACE, DOWN, SPACE, ENTER, '../home', ENTER, ESC])
    assert '越出目标项目' in ''.join(out_frames)

    # Launch inside an installed parent, then in a separate project worktree.
    child = project / 'nested'
    child.mkdir()
    peer = project.parent / 'peer'
    run('git', '-c', 'user.name=Test', '-c', 'user.email=test@example.org',
        'commit', '--allow-empty', '-qm', 'project')
    run('git', 'worktree', 'add', '-q', '-b', 'peer', peer)
    for root in (child, peer):
        for index in range(3):
            frames = terminal([DOWN] * index + [ENTER, ESC, ESC], cwd=root)
            host_page = frames[index + 1]
            assert '◼ .agents/skills' in host_page, host_page
            assert ('◼ .claude/skills' if root == peer else '◻ .claude/skills') in host_page, host_page
        if root == child:
            empty = terminal([ENTER, ENTER, ESC, ESC, ESC], cwd=root)
            assert '◻ 0/7  全部 skill' in empty[2]
            assert not list(child.iterdir())
            (peer / '.claude/skills').mkdir(parents=True)

    choose = [ENTER, SPACE, DOWN, SPACE, DOWN, SPACE, ENTER, 'local/tools', ENTER,
              DOWN, DOWN, DOWN, SPACE, DOWN, DOWN, ENTER]
    terminal(choose + [ENTER, ESC], cwd=child)
    assert not list(child.iterdir())
    terminal(choose + ['y', ESC], cwd=child)
    for host in ('.claude/skills', 'local/tools'):
        assert (child / host / 'skill-craft').resolve() == repo / 'skills/skill-craft'
    assert not (child / '.agents').exists() and not list((peer / '.claude/skills').iterdir())
    assert not (peer / '.agents').exists() and not (project / 'local').exists()
    (child / 'escape').symlink_to(home)
    for outside in (str(home), '../outside', 'escape/tools'):
        result = terminal([ENTER] + custom_select[:-2] + [outside, ENTER, ESC], cwd=child)
        assert '越出目标项目' in ''.join(result)
    print('PASS nested project, sibling worktree, three host defaults and confinement')

    # Reset each scenario from a locally edited dev copy and two main links.
    left, right = [child / h / 'skills' for h in ('.agents', '.claude')]
    x, y, z = 'grill-x', 'research', 'session-log'
    def reset_general():
        for host in (left, right):
            host.mkdir(parents=True, exist_ok=True)
            for name in (x, y, z):
                path = host / name
                if path.is_symlink():
                    path.unlink()
                elif path.exists():
                    shutil.rmtree(path)
            (host / y).symlink_to(repo / 'skills' / y)
        shutil.copytree(a / x, left / x)
        (left / x / 'SKILL.md').write_text('local edit')

    def general(keys, answer='y'):
        frames = terminal([ENTER, ENTER, ENTER] + keys + ['s'] + FINISH +
                          ([answer] if answer else []) + [ESC], cwd=child)
        return ''.join(frames)

    for keys in ([SPACE], [DOWN, SPACE], [DOWN, SPACE, SPACE], [SPACE, SPACE]):
        reset_general()
        out = general(keys)
        assert '◩ 2/3  通用效率' in out and '◼ grill-x  独立副本 · feat/dev · 仅 .agents' in out
        if len(keys) == 1:
            assert out.count('新增 · 链接（main）  session-log') == 2
            assert all((h / z).resolve() == repo / 'skills' / z for h in (left, right))
        if keys == [DOWN, SPACE]:
            assert '.claude/skills · 新增 · 链接（main）  grill-x' in out
            assert (right / x).resolve() == repo / 'skills' / x
        else:
            assert not (right / x).exists()
        if keys.count(SPACE) == 2:
            assert '卸载' in out and not (left / x).exists()
        else:
            assert (left / x / 'SKILL.md').read_text() == 'local edit'
        assert all((h / y).is_symlink() == (keys != [SPACE, SPACE]) for h in (left, right))

    reset_general()
    # Save an edit in General, then discard a conflicting edit in Learning.
    rollback = terminal([ENTER, ENTER, ENTER, DOWN, SPACE, 's', DOWN, ENTER,
                         DOWN, SPACE, ESC, UP, UP, ENTER, ENTER, ESC], cwd=child)
    assert '.claude/skills · 新增 · 链接（main）  grill-x' in ''.join(rollback)
    assert '已取消，未写入' in ''.join(rollback) and not (right / x).exists()
    detail = [DOWN, DOWN, ENTER]
    for edit in (['s'], [DOWN, SPACE, UP, SPACE, 's'], [DOWN, SPACE, ESC]):
        assert '没有变更' in general(detail + edit, None)
    assert '新增 · 独立副本（main）  session-log' in general(detail + [DOWN, SPACE, 's'])
    assert all((h / z / '.helio-origin.json').exists() for h in (left, right))
    reset_general()
    assert '已处理 1 个安装项' in general([DOWN, ENTER, SPACE, 's'])
    assert (left / x).resolve() == dev / 'skills' / x and not (right / x).exists()

    for edit in ([DOWN, SPACE], [DOWN, DOWN, DOWN, SPACE]):
        reset_general()
        (right / x).symlink_to(repo / 'skills' / x)
        (left / y).unlink()
        (left / y).symlink_to(dev / 'skills' / y)
        shutil.copytree(a / x, left / z)
        (left / z / '.helio-origin.json').write_text(json.dumps(dict(marker, skill=z)))
        (right / z).symlink_to(dev / 'skills' / z)
        out = general([DOWN, ENTER] + edit + ['s'])
        for row in ('grill-x  混合 · 混合', 'research  链接 · 混合', 'session-log  混合 · feat/dev'):
            assert row in out, row
        assert '已处理 1 个安装项' in out and (left / x / 'SKILL.md').read_text() == 'local edit'
        if len(edit) == 2:
            assert json.loads((right / x / '.helio-origin.json').read_text())['sourceRepo'] == str(repo)
        else:
            assert (right / x).resolve() == dev / 'skills' / x
    print('PASS partial toggles, detail saves and independent mixed attributes')

    # Explicit CLI target from a different cwd, with a dev-only item outside the category.
    check = peer / '.agents/skills'
    check.mkdir(parents=True)
    extra = check / 'dev-only'
    extra.symlink_to(dev / 'skills/dev-only')
    scope = ['--target', peer, '--host', '.agents/skills']
    flags = scope + ['--category', 'general', '--yes']
    run('node', main_cli, *flags)
    run('node', main_cli, 'uninstall', *flags)
    assert extra.resolve() == dev / 'skills/dev-only' and list(check.iterdir()) == [extra]
    assert (repo / 'skills' / x / 'SKILL.md').read_text() == 'main:' + x
    run('node', main_cli, *flags, '--mode', 'copy')
    for args in (flags, ['uninstall'] + flags):
        refusal = terminal([ENTER], cli_path=main_cli, args=args)
        assert '执行以上操作？' in ''.join(refusal)
        assert all((check / n / '.helio-origin.json').is_file() for n in (x, y, z))

    def rescan():
        status = run('node', main_cli, 'status', *scope)
        page = terminal([ENTER, ENTER, ENTER, ESC, ESC, ESC, ESC], cwd=peer)[3]
        return status, page

    extra.unlink()
    shutil.rmtree(check / x)
    (check / y / '.helio-origin.json').unlink()
    status, page = rescan()
    assert extra.name not in status and x not in status and 'research unmanaged' in status
    assert '◻ grill-x' in page and '◻ research' in page and '◼ session-log' in page
    gone = peer / 'gone'
    gone.mkdir()
    (check / x).symlink_to(gone)
    gone.rmdir()
    (check / z / '.helio-origin.json').write_text(json.dumps(dict(marker, sourceRepo=str(peer), skill=z)))
    (check / 'skill-craft').write_text('keep')
    (check / 'to-spec').symlink_to(home)
    status, page = rescan()
    assert 'grill-x broken-link' in status and 'session-log unmanaged' in status
    assert all('◻ ' + n in page for n in (x, y, z))
    conflicts = ''.join(terminal([ENTER, DOWN, SPACE, ENTER, UP, UP, SPACE, DOWN, ENTER, ENTER, ESC], cwd=peer))
    for kind in ('断链', '非托管目录', '外部链接', '同名普通文件'):
        assert kind in conflicts, conflicts
    assert run('node', main_cli, 'status', *scope) == status
    assert (check / 'skill-craft').read_text() == 'keep' and (check / 'to-spec').resolve() == home
    assert (check / x).is_symlink() and not (check / y / '.helio-origin.json').exists()
    print('PASS scoped shortcuts, copy confirmation, manual removal and conflicts')

    # Switch a main link and copy together, adding a dev-only skill on both hosts.
    craft = 'skill-craft'
    run('node', main_cli, '--host', '.claude/skills', '--category', 'meta-skill', '--mode', 'copy', '--yes')
    local = b / craft / 'SKILL.md'
    local.write_text('local')
    (dev / 'skills' / craft / 'SKILL.md').write_text('uncommitted')
    draft = dev / 'drafts/draft-only'
    draft.mkdir(parents=True)
    (draft / 'SKILL.md').write_text('draft')
    install = [DOWN, ENTER, ENTER, DOWN, ENTER]
    batch = install + [DOWN] * 3 + [SPACE, DOWN, SPACE, DOWN, DOWN, ENTER]
    frames = terminal(batch + [ENTER, ESC])
    assert '选择来源 worktree' in frames[3] and 'feat/dev' in frames[3]
    assert str(repo) not in frames[3] and str(dev) not in frames[3]
    cancel = ''.join(frames)
    assert '实验分类' in cancel and '◻ 0/8  全部 skill' in cancel
    assert cancel.count('◆  执行以上操作？') == 1 and '1 个独立副本，本地修改会丢失' in cancel
    assert cancel.count('main → feat/dev') == 2 and '已取消，未写入' in cancel
    assert local.read_text() == 'local' and (a / craft).resolve() == repo / 'skills' / craft
    assert all(not (h / 'dev-only').exists() for h in (a, b))
    assert '已处理 4 个安装项' in ''.join(terminal(batch + ['y', ESC]))
    for host in (a, b):
        assert (host / 'dev-only').resolve() == dev / 'skills/dev-only'
        assert not (host / 'draft-only').exists()
    assert (a / craft).resolve() == dev / 'skills' / craft
    assert local.read_text() == 'uncommitted' and not local.parent.is_symlink()
    origin = json.loads((local.parent / '.helio-origin.json').read_text())
    assert origin['sourceRepo'] == str(dev) and origin['sourceCommit'] == dev_head
    assert custom_file.read_text() == 'main:skill-craft:v2'
    local.write_text('second local edit')
    commit(dev, 'advance dev')
    assert 'outdated' in run('node', main_cli, 'status', '--host', '.claude/skills')
    assert '没有变更' in ''.join(terminal(batch + [ESC]))
    assert local.read_text() == 'second local edit'
    assert '未选择任何操作' in ''.join(terminal(install + [SPACE, ESC, ENTER] + FINISH + [ESC]))
    # Earlier items untouched
    assert (a / 'grill-x/SKILL.md').read_text() == 'dev:grill-x'
    assert not (b / 'grill-x').exists()

    # Installed dev-only appears in Manage's 全部 skill and can be edited/uninstalled
    dev_only_frames = terminal([
        ENTER, ENTER,                   # Manage -> .agents + .claude
        DOWN, DOWN, DOWN, DOWN, ENTER,  # Enter 全部 skill
        ESC, ESC, ESC, ESC
    ])
    assert '◼ dev-only  链接 · feat/dev' in dev_only_frames[7]
    # A partial dev-only item can be edited, filled explicitly or removed directly.
    (b / 'dev-only').unlink()
    open_extra = [ENTER, ENTER, DOWN, DOWN, DOWN, DOWN, ENTER, UP, UP]
    finish_extra = ['s', DOWN, ENTER]
    discard = terminal(open_extra + [ENTER, DOWN, SPACE, ESC] + finish_extra + [ESC])
    assert '× main（缺少该 skill）' in ''.join(discard)
    assert '没有变更' in ''.join(discard)
    fill = terminal(open_extra + [SPACE, ENTER] + finish_extra + [ENTER, ESC])
    assert 'main 缺少 dev-only' in ''.join(fill)
    assert '.claude/skills · 新增 · 链接（feat/dev）  dev-only' in ''.join(fill)
    assert not (b / 'dev-only').is_symlink()
    remove = terminal(open_extra + ['d'] + finish_extra + ['y', ESC])
    assert '卸载链接只删除入口' in ''.join(remove)
    assert not (a / 'dev-only').is_symlink()
    assert (dev / 'skills/dev-only/SKILL.md').read_text() == 'dev:dev-only'
    assert not any(home.iterdir())
    print('PASS custom host, Update, outside project, Install worktree, installed dev-only in Manage')

    refresh = project.parent / 'refresh'
    refresh.mkdir()
    src, dst = [refresh / h / 'skills' for h in ('.agents', '.claude')]
    run('node', cli, '--host', '.agents/skills', '--category', 'demo,general', '--mode', 'copy', '--yes', cwd=refresh)
    dst.mkdir(parents=True)
    os.symlink(dev / 'skills/dev-only', dst / 'dev-only')
    for name in ('dev-only', 'research'):
        (dev / 'skills' / name / 'SKILL.md').write_text('committed')
    new_head = commit(dev, 'two updates')
    for name in ('dev-only', 'research'):
        (dev / 'skills' / name / 'SKILL.md').write_text('working')
    original = refresh / 'backup'
    shutil.copytree(src, original)

    def interact(keys):
        return ''.join(terminal(keys, cwd=refresh, cli_path=main_cli))

    detail = open_extra + [ENTER, UP, UP, SPACE]
    assert '没有变更' in interact(detail + [ESC] + finish_extra + [ESC])
    single = detail + ['s'] + finish_extra
    assert '已取消' in interact(single + [ENTER, ESC])
    assert (src / 'dev-only/SKILL.md').read_text() == 'dev:dev-only'
    assert '已处理 1 个安装项' in interact(single + ['y', ESC])
    assert (src / 'research/SKILL.md').read_text() == 'dev:research'
    assert (src / 'dev-only/SKILL.md').read_text() == 'working'
    assert dst.joinpath('dev-only').is_symlink()
    shutil.rmtree(src)
    shutil.copytree(original, src)
    assert '已处理 2 个安装项' in interact([DOWN, DOWN, ENTER, ENTER, 'y', ESC])
    for name in ('dev-only', 'research'):
        assert (src / name / 'SKILL.md').read_text() == 'working'
        meta = json.loads((src / name / '.helio-origin.json').read_text())
        assert meta['sourceCommit'] == new_head and meta['sourceRepo'] == str(dev)
    print('PASS single and batch refresh from main CLI')

    shutil.rmtree(src)
    shutil.copytree(original, src)
    shutil.copytree(src / 'grill-x', dst / 'grill-x')
    (src / 'grill-x/SKILL.md').write_text('left')
    (dst / 'grill-x/SKILL.md').write_text('diff')
    (src / 'dev-only/SKILL.md').write_text('local stale')
    os.symlink(repo / 'skills/skill-craft', src / 'skill-craft')
    os.symlink(repo / 'skills/to-spec', dst / 'to-spec')
    mirror = [ENTER, UP, SPACE, ENTER]
    preview = interact(mirror + [ENTER, ESC])
    assert '覆盖' in preview and '卸载' in preview and '本地修改会丢失' in preview, preview
    assert (dst / 'grill-x/SKILL.md').read_text() == 'diff' and (dst / 'to-spec').is_symlink()
    interact(mirror + ['y', ESC])
    assert not (dst / 'to-spec').exists()
    assert os.readlink(dst / 'skill-craft') == str(repo / 'skills/skill-craft')
    assert (dst / 'grill-x/SKILL.md').read_text() == 'left'
    assert (dst / 'dev-only/SKILL.md').read_text() == 'local stale'
    assert (dst / 'dev-only/.helio-origin.json').read_bytes() == (src / 'dev-only/.helio-origin.json').read_bytes()
    assert 'dev-only copy outdated' in run('node', main_cli, 'status', '--host', '.claude/skills', cwd=refresh)
    inode = (dst / 'grill-x').stat().st_ino
    assert '无需同步' in interact(mirror + [ESC])
    assert (dst / 'grill-x').stat().st_ino == inode
    (dst / 'grill-x/SKILL.md').write_text('mine')
    assert (src / 'grill-x/SKILL.md').read_text() == 'left'
    shutil.rmtree(src / 'grill-x')
    assert (dst / 'grill-x').exists()
    interact(mirror + ['y', ESC])
    assert not (dst / 'grill-x').exists()
    shutil.rmtree(src)
    for path in dst.iterdir():
        if path.name not in ('dev-only', 'skill-craft'):
            shutil.rmtree(path)
    (dst / 'keep').write_text('keep')
    assert '全部卸载' not in interact(mirror + [ESC])
    src.mkdir()
    assert '将全部卸载 .claude/skills 中的 2 个托管项' in interact(mirror + [ENTER, ESC])
    assert len(list(dst.iterdir())) == 3
    interact(mirror + ['y', ESC])
    assert list(dst.iterdir()) == [dst / 'keep']
    print('PASS one-way mirror, cancellation, independence and empty source')

    # Only a verified pre-catalog revision has a flat picker.
    legacy = project.parent / 'zz-legacy'
    run('git', 'worktree', 'add', '-q', '-b', 'old', legacy, main_head + '^', cwd=repo)
    old = terminal([DOWN, ENTER, ENTER, DOWN, DOWN, ENTER, ENTER, DOWN, DOWN, SPACE, ENTER,
                    DOWN, ENTER, 'y', ESC], cwd=child)
    assert '0/7  全部 skill' in old[6] and '通用效率' not in old[6]
    assert '已处理 2 个安装项' in ''.join(old), ''.join(old)[-1200:]
    assert (right / x).resolve() == legacy / 'skills' / x
    assert json.loads((left / x / '.helio-origin.json').read_text())['sourceRepo'] == str(legacy)
    assert (left / x / 'SKILL.md').read_text() == 'main:' + x
    manifest = dev / 'catalog.json'
    manifest.write_text('{}')
    assert '无效的 catalog.json' in ''.join(terminal(install + [ESC]))
    manifest.unlink()
    assert '无法证实' in ''.join(terminal(install + [ESC]))
    print('PASS historical flat picker and invalid modern catalogs')
