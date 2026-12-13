# ADR-0011: Configuration Dependency Semantics

Dependencies follow asymmetric semantics: enabling a downstream option triggers a forward prompt for its upstream dependency, whereas disabling an upstream option pauses downstream execution without erasing saved settings. Validation runs in stages so errors point directly to the offending option.
