# Keep to-tickets pure-local and decoupled from trackers and control flows

`/to-tickets` accepts only local inputs (current conversation context and local files) and writes only local Markdown ticket files, deliberately omitting external issue-tracker publishing, remote URL fetching, and setup-skill dependencies from the reference implementation. External sources can be composed upstream by downloading or exporting them to a local file before invoking `/to-tickets`, keeping the skill self-contained and portable across any downstream execution workflow.
