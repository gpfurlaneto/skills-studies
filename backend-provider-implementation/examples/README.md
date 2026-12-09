# Examples

Few-shots for the three situations the skill handles. Each folder holds the domain contract (read-only input), the concrete class, its spec and the Nest module after registration. Interfaces, names and libraries are illustrative: always generate from the real interface and the real project.

| Folder | Shows |
| --- | --- |
| `01-crypto-bcrypt/` | The real provider of this project. A library that is already installed (`bcrypt`), a module-level constant for tuning, no constructor, tests that run the real library. |
| `02-token-jwt/` | A new dependency (`jsonwebtoken` plus `@types/jsonwebtoken`), a secret read through `ConfigService` in the constructor, a failure mapped to `null` because the contract says so, fake timers for expiration. |
| `03-id-uuid/` | No dependency at all: the Node.js standard library is enough. The smallest valid delivery. |

In each folder:

| File | Destination in the project |
| --- | --- |
| `<contract>.provider.ts` | `modules/<module>/src/<aggregate>/provider/` (already exists, never edited) |
| `<contract>.<technology>.ts` | `apps/backend/src/modules/<module>/` |
| `<contract>.<technology>.spec.ts` | `apps/backend/src/modules/<module>/` |
| `<module>.module.ts` | `apps/backend/src/modules/<module>/` (updated) |

Commands and environment for example 02:

```sh
npm install jsonwebtoken -w @poupig/backend
npm install -D @types/jsonwebtoken -w @poupig/backend
```

```dotenv
# apps/backend/.env.example
JWT_SECRET=change-me
```
