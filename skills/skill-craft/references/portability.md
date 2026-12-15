# Host extensions

Separate the user's invocation policy, host enforcement and what the model sees at discovery.

- A by-name condition in `description` relies on model adherence wherever visible.
- [Claude Code](https://code.claude.com/docs/en/skills#control-who-invokes-a-skill) with `disable-model-invocation: true` omits the description from normal discovery context and blocks automatic selection. Explicit slash invocation loads the skill. Menu visibility is a separate control.
- [Codex](https://learn.chatgpt.com/docs/build-skills) with `policy.allow_implicit_invocation: false` in `agents/openai.yaml` disables implicit invocation while retaining explicit `$skill-name` use. Check metadata visibility independently.

Verify the actual host, version and configuration before claiming context savings. Mark unknown loading behavior as unknown. A shorter description alone establishes no recurring token reduction.

Keep recognized extensions as Info and explain where they may be ignored or rejected. Retain unknown-key findings and investigate likely typos. Require host-specific evidence for extra naming or punctuation restrictions. Check whether interpolation such as `${CLAUDE_SKILL_DIR}` or dynamic shell injection needs a documented host or portable fallback.
