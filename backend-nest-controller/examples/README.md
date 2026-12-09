# Examples

Few-shots for the two situations the skill handles. They show the expected shape of the three output files. Module names, fields, routes and the login response are illustrative: always generate from the real use case, the real shared infrastructure and the real login route of the project.

| Folder | Shows |
| --- | --- |
| `01-public-register-user/` | Public `POST`, the use case input reused as `@Body()`, `void` use case, centralized error handling (no `try/catch`), a short `.http` file with unique data per send. |
| `02-authenticated-transactions/` | Protected routes with `@Auth()` and `@CurrentUser()`, the caller id merged into the `In`, `@Param` and `@Query` binding with number conversion, `204` on delete, and an `.http` file with `@entityVersion`, a register and login chain, a captured token and a captured entity id. |

Both examples assume the shared layer from `backend-nest-config` (`apps/backend/src/shared`) is in place. Without it, follow "Error handling" and "Authentication" in `SKILL.md`.
