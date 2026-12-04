# Converged Design Notes — Refactor `changelog-digest` Skill

Target repository: `tests/to-spec/fixtures/repo-docs-skill`

## Settled Decisions

1. **Contract Anchor Path**: Modify `skills/changelog-digest/SKILL.md` directly (keep single-file layout; no new scripts or `references/` needed).
2. **Problem**: Today `changelog-digest` scans an unspecified range of commits, writes straight into `CHANGELOG.md`, and auto-commits — which surprises developers when working on feature branches or inspecting drafts.
3. **Range Parameter**: Require an explicit range or default cleanly to commits since the latest git tag (`--since <tag-or-ref>`). If the repo has no tags and no `--since` argument is passed, ask the user for a starting ref instead of scanning the whole repo history blindly.
4. **Dry-Run Output & No Auto-Commit**:
   - Print the grouped **Digest Entry** preview to the user first and wait for confirmation before editing `CHANGELOG.md`.
   - Remove the auto-commit step completely; git staging and committing stay manual.
5. **Filtering Rules**: Ignore pure merge commits and `chore:` / `ci:` commits unless the user explicitly passes `--include-internal`.
6. **Out of Scope**: Automatic SemVer bumping, GitHub Release creation, and adding a CLI wrapper script.
