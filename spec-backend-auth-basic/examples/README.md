# Examples

Few-shots of the three situations the skill handles. Each file shows the request, what the preflight found, the resolved plan and the report. Names, package scopes, counts and file lists are illustrative: every real run takes them from the request and from the repository.

| File | Shows |
| --- | --- |
| `01-greenfield-email-password.md` | A repository with no `auth` module. Every step runs, the namespace is required, all defaults apply. |
| `02-partial-existing-module.md` | A module that already has the user entity, a registration use case and one endpoint. Steps are skipped or evolved, existing names win over the defaults. |
| `03-missing-skill.md` | A required skill is absent from the catalog. The run stops before any change. |
