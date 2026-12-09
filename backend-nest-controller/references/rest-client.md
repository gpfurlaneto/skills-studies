# REST Client integration files

How to write `<module>.integration.http` so a developer can open it in Visual Studio Code with the REST Client extension (`humao.rest-client`) and run every scenario without any step outside the file.

## Syntax used by this project

| Need | Syntax |
| --- | --- |
| Separate requests | a line starting with `###`; the text after it is the request title |
| Comment | a line starting with `#` or `//` |
| File variable | `@name = value` on its own line, used as `{{name}}` |
| Variable built from another | `@authUrl = {{baseUrl}}/auth` |
| Name a request | `# @name login` on the line right above the request line |
| Read a named response | `{{login.response.body.$.accessToken}}` (JSONPath after `body.`) |
| Read a response header | `{{login.response.headers.Location}}` |
| Store a response value | `@token = {{login.response.body.$.accessToken}}` |
| Unique value per send | `{{$timestamp}}`, `{{$guid}}`, `{{$randomInt 1 1000}}` |
| Current date | `{{$datetime iso8601}}` |
| Ask for a value on send | `# @prompt code` above the request, then `{{code}}` |
| Request body | one blank line after the headers, then the JSON |

Behavior worth knowing:

- File variables are visible to the whole file, wherever they are declared. Keep them at the top anyway, so the reader finds them.
- A variable that points to a named response is resolved when a request that uses it is sent. The named request must have been sent at least once in the current VS Code session; until then the extension warns that the variable is unresolved. This is why the `Setup` requests come first and are sent in order.
- A request name must be unique in the file and use only letters, digits and `_`.
- `{{$timestamp}}` produces a new value on every send, so two requests never see the same value. A value two requests must share (the email used to register and then to log in) has to come from a file variable.

## Data versioning with `@entityVersion`

Requests that create data collide with the previous run (unique email, unique name). Put a version in every such value and bump it by hand when a clean set of data is wanted:

```http
@entityVersion = 1
@userEmail = it.transactions.v{{entityVersion}}@poupig.com
```

Running the file again with the same version reuses the same data: registration answers with a conflict and login still works. Changing `1` to `2` gives a fresh user for the whole file. Explain this in the header of the generated file.

## File layout

Always in this order:

1. Usage header (comments).
2. Variables.
3. `Setup` section, only when a route in the file is protected or needs prepared data.
4. One section per endpoint, in the order the endpoints were added.

Each section starts with a comment banner so the file is easy to scan:

```http
# ==================================================================
# Create transaction - POST /transactions/transactions (protected)
# ==================================================================
```

Request titles follow `### <Use case in words> - <scenario>`, for example `### Create transaction - success` and `### Create transaction - without token (401)`. State the expected status in the title of every failure scenario.

### Usage header

Write it once, at the very top, adapted to what the file really contains:

```http
# Integration requests for the <module> module.
#
# How to use (VS Code + REST Client extension):
#   1. Start the database and the backend (npm run db:start, npm run dev in apps/backend).
#   2. Click "Send Request" above a request, or press Ctrl+Alt+R (Cmd+Alt+R on macOS).
#   3. Send the requests of the "Setup" section first, top to bottom. They are named
#      (# @name) and later requests read their responses, e.g. the login token.
#   4. Then send any scenario, in any order.
#
# Variables:
#   - Values at the top (@baseUrl, @entityVersion) can be edited freely.
#   - Bump @entityVersion to create a fresh set of data when a previous run collides.
#   - {{name.response.body.$.field}} reads a field from the response of the request
#     named "name". Send that request again to refresh the value (e.g. an expired token).
```

Drop the lines about `Setup`, named requests and `@entityVersion` when the file has none of them (a public route with no chained data stays short).

### Variables block

```http
@baseUrl = http://localhost:4000
@<module>Url = {{baseUrl}}/<module>
@entityVersion = 1
```

- `@baseUrl` uses the port from `apps/backend/src/main.ts` or `apps/backend/.env.example`.
- Add `@authUrl` (or the real base of the login route) when the file logs in.
- Credentials of the test user are variables too (`@userEmail`, `@userPassword`), because registration and login must send the same values. The password must satisfy the real password rules.
- Captured values are declared right after the request that produces them, not at the top, so the dependency is visible:

```http
### Setup - log in
# @name login
POST {{authUrl}}/login
Content-Type: application/json

{
  "email": "{{userEmail}}",
  "password": "{{userPassword}}"
}

### Token and user id reused by the protected requests below
@token = {{login.response.body.$.accessToken}}
@userId = {{login.response.body.$.user.id}}
```

Use the real route, body and response path of the project's login. Capture only values that a later request uses (`token`, `refreshToken`, `userId`, an entity `id`).

### Protected requests

```http
### Create transaction - success
# @name createTransaction
POST {{transactionsUrl}}/transactions
Content-Type: application/json
Authorization: Bearer {{token}}

{
  "description": "Groceries v{{entityVersion}}",
  "amount": 150.75
}

### Find transaction by id - success
GET {{transactionsUrl}}/transactions/{{createTransaction.response.body.$.id}}
Authorization: Bearer {{token}}

### Create transaction - without token (401)
POST {{transactionsUrl}}/transactions
Content-Type: application/json

{
  "description": "Groceries",
  "amount": 150.75
}
```

- Send the header in the format the guard expects (read the guard; in this project it is `Authorization: Bearer <token>`).
- The `without token` scenario repeats a valid payload, so the only reason to fail is the missing token.

### Extending an existing file

- Keep every existing request and variable as it is, including its language and order.
- Add missing variables to the existing variables block; never redeclare one.
- Reuse an existing `Setup` section and its request names. If the file has no setup and the new route needs one, insert it right after the variables block.
- Append the new endpoint section at the end of the file.
- Add the usage header only if the file has no header yet.

## Checklist before finishing

- Every `{{variable}}` is declared in the file or is a system variable.
- Every `{{name.response...}}` refers to a request named in the file and placed above its first use.
- Every route, body field and response path was read in the source code.
- Failure scenarios break exactly one rule each.
- The file can be run top to bottom on a clean database, and again without edits.
