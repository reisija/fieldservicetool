# tenant-api Specification

## Purpose
TBD - created by archiving change add-tenant-hierarchy. Update Purpose after archive.
## Requirements
### Requirement: Read scope flows down the hierarchy
GET /franchisors and GET /franchisees SHALL return 200 and an array of exactly the rows visible to the `x-tenant-id` caller: a portfolio sees its franchisors and franchisees, a franchisor sees itself and its franchisees, and a franchisee sees `[]` on /franchisors and only itself on /franchisees, with franchisor items carrying `id`, `name`, `portfolioId` and franchisee items carrying `id`, `name`, `franchisorId`, `portfolioId`.

#### Scenario: Each tier reads exactly its subtree
- **WHEN** P1, franchisor A and franchisee A1 each call GET /franchisors and GET /franchisees on the fixture P1{A,B}, P2{C,D} with 2 franchisees each
- **THEN** the id sets are P1: {A,B} and {A1,A2,B1,B2}; A: {A} and {A1,A2}; A1: {} and {A1}; and every item's `portfolioId`/`franchisorId` matches the fixture

#### Scenario: Unknown tenant is indistinguishable from an empty tenant
- **WHEN** a well-formed uuid matching no row calls GET /franchisees and GET /franchisors, and a real franchisor E with no franchisees calls GET /franchisees
- **THEN** all three responses are status 200 with the byte-identical body `[]`

#### Scenario: Uppercase tenant id behaves like lowercase
- **WHEN** franchisor A calls GET /franchisees with its id uppercased in `x-tenant-id`
- **THEN** the id set equals {A1,A2}, the same as with the lowercase id

#### Scenario: Spoofed role header is ignored
- **WHEN** A1 sends GET /franchisees and POST /franchisees {name:'x', franchisorId:A} with and without an extra header `x-role: portfolio`
- **THEN** GET returns [A1] both times, and POST returns 404 `{"error":"not_found"}` both times with a franchisees count delta of 0

### Requirement: Only the direct parent creates children
POST /franchisors SHALL return 201 only when body `portfolioId` equals the caller, and POST /franchisees SHALL return 201 only when body `franchisorId` equals the caller, with `portfolioId` derived from the parent row; every other well-formed request MUST return 404 with body exactly `{"error":"not_found"}` and write 0 rows.

#### Scenario: Direct parent creates a child
- **WHEN** P1 sends POST /franchisors {name:'New', portfolioId:P1}, and A sends POST /franchisees {name:'A3', franchisorId:A}
- **THEN** both return 201 with a uuid `id` and the sent `name`. The franchisor has `portfolioId = P1`. The franchisee has `franchisorId = A` and `portfolioId = P1`. Each count rises by 1. The new franchisor is listed for P1 and not for P2; the new franchisee is listed for A and P1 and not for B or P2

#### Scenario: Denied creates return 404 and write nothing
- **WHEN** these POSTs are sent (caller → parent): POST /franchisors P1→P2, A→P1, A1→P1, unknown→P1, P1→random; POST /franchisees A→B, A→C, A→random, P1→A, A1→A, unknown→A
- **THEN** every response is 404 with body exactly `{"error":"not_found"}`, and the superuser count of the target table is unchanged

#### Scenario: Policy denial and invisible parent give identical responses
- **WHEN** P1 sends POST /franchisees {name:'x', franchisorId:A}, which takes the WITH CHECK/42501 path, and A sends POST /franchisees {name:'x', franchisorId:<random uuid>}, which takes the 0-row path
- **THEN** both are 404 with byte-identical bodies `{"error":"not_found"}`, and the franchisees count is unchanged

### Requirement: Requests are validated before any database call
Tenancy handlers SHALL make no call on the `ctx.db` handle when `x-tenant-id` is missing or empty (400 `{"error":"tenant_required"}`), when it fails the anchored case-insensitive uuid regex, including a duplicated header (400 `{"error":"tenant_invalid"}`), or when the body is not exactly `{name: non-empty string, portfolioId|franchisorId: uuid}` (400 `{"error":"invalid_body"}`), and the key-whitelist check MUST run before any parent visibility check.

#### Scenario: Bad tenant header is rejected without touching the database
- **WHEN** GET /franchisees and GET /franchisors are sent with no header, an empty header, `abc`, a uuid with a 1-character prefix or suffix, or two `x-tenant-id` headers
- **THEN** missing and empty return 400 `{"error":"tenant_required"}`, the rest return 400 `{"error":"tenant_invalid"}`, and the db handle records 0 query, exec, transaction or sql calls

#### Scenario: Bad body is rejected without touching the database
- **WHEN** POST /franchisees is sent as A with each of these bodies: absent, `null`, `[]`, `"x"`, `{}`, `{name:5}`, `{name:''}`, `{name:'x'}`, `{name:'x',franchisorId:'abc'}`, or a valid body with an extra `portfolioId`, `id`, `role` or unknown key (including against the invisible parent C); and POST /franchisors is sent as P1 with `{name:'x'}`, `{name:'x',portfolioId:'abc'}` or `{name:'x',portfolioId:P1,franchisorId:A}`
- **THEN** every response is 400 with body exactly `{"error":"invalid_body"}`, and the db handle records 0 calls

