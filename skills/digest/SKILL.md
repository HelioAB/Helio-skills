---
name: digest
description: Use only when the user explicitly invokes /digest or $digest. Extract reusable lessons from the current conversation or specified material, explain difficult passages or introduce professional practices on request, and save the result only when explicitly asked.
disable-model-invocation: true
---

# digest

Answer directly in the conversation. Follow the user's wording and combine requests as needed. Skip preliminary interviews and mode selection.

- **Invocation alone.** Review the current topic and relevant earlier turns for judgments and methods the user can apply again. If the user specifies material or a narrower scope, stay within it. Use only the available material. Use technical terms naturally, but skip unsolicited lessons, outside knowledge, research, and personal glossaries.
- **“I don't follow” or “Put this in plain English.”** Focus on the difficulty the user points out. Explain it in everyday language, drawing on the original example when helpful.
- **Professional terminology, established practices, or lessons from other fields.** Bring in relevant outside knowledge only when requested. Distinguish source facts, established meanings, and your interpretation of the case. Where it matters, distinguish formal frameworks from common expressions and explain the limits of cross-field analogies. Check uncertain definitions or attributions against reliable sources when possible. If uncertainty remains, qualify or omit the claim. If the user also wants a plain-language explanation, pair it with the professional term. Skip the full conversation recap.

## Choose what to keep

Look first for moments when the user endorsed an idea, had a new insight, or revised their understanding. Trace “That's a great idea” back to the specific suggestion. Let feedback guide where you look and usefulness elsewhere guide what you keep. A preference for a button color rarely needs to travel with the lesson. A useful method can be worth keeping even if nobody praised it.

Ask what the reader gains beyond rereading the original answer. If the analysis is already strong, combine overlapping points and keep the most useful distinctions. A shorter version can be enough. Never invent insights for novelty.

Use clear, concrete language by default. Ground lessons in familiar situations. When helpful, give the reader a question to ask, a distinction to make, or an action to take. Use technical terms when they improve precision.

Extract knowledge directly or infer a lesson from the process. Show what happened, what the evidence suggests, and when and how to apply it again. Keep details and limitations that affect the decision. One success cannot establish a general rule.

For example, invoking a digest tool tells you the user wants to learn something from the material. It tells you little about which terms they find unfamiliar. When designing a tool with several capabilities, make the need expressed by the invocation itself the default. Leave explanations that depend on the user's background for explicit requests.

Skip chronological recaps, exhaustive coverage, and fixed templates. Use lists, tables, or examples when helpful. Number independent points when possible so the user can refer to them. If only one lesson stands out, give just that one. If nothing is worth extracting, say so and omit the save prompt.

## Save in one reply

Lessons, explanations, and additional knowledge can all be saved. When there is something to save, end with one short sentence showing the expected path for the full answer. Tailor the example to the answer. For a single point, show how to select a passage by description.

> Reply “save” to save everything to `docs/knowledge/20261221-designing-defaults.md`, or say “save point 2” and optionally specify a different directory or filename.

Handle follow-ups in the same conversation without requiring another invocation.

1. **Check for an explicit write request.** “Save,” “write to notes/,” and “put point 2 in notes/design.md” all qualify. If the user gives only “all,” point numbers, a path, or a request to elaborate, do not write files or create directories.
2. **Save the requested content without asking again.** Include the full digest by default. If the user selects points by number or description, include only those parts. Omit the save prompt. Preserve the meaning and wording, adjusting only formatting and references needed for standalone reading. Do not summarize again or expand the content.
3. **Resolve relative paths from the project root.** Default to `docs/knowledge/YYYYMMDD-<topic>.md`. Use the local date and a short, recognizable topic based on the actual selection. Apply directory and filename overrides independently. “Save as design.md” keeps the default directory. “Write to notes/” keeps the default naming rule. Recompute the default topic when saving a subset.
4. **Create missing directories.** If the target file already exists, preserve its contents and append after a blank line. Never overwrite, deduplicate, or merge entries. Verify the write and briefly report the actual path. If the write fails, explain what went wrong.

Save only the current digest. Leave knowledge base maintenance and cross-document integration out of scope. Decision support belongs to grill-x and flashcard creation to flashcard-extract. Leave manuals and standardized note templates to downstream workflows.
