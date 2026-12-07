# locations-view-rules Specification

## Purpose
TBD - created by archiving change add-locations-page. Update Purpose after archive.
## Requirements
### Requirement: View rules for franchisee and unsupported tenants
The page SHALL treat a list of exactly one row whose `id` equals the acting id as the franchisee view (Add location hidden), and SHALL treat a list containing a row whose `franchisorId` differs from the acting id as unsupported, except for the franchisee self-row.

#### Scenario: Franchisee self view
- **WHEN** `isSelfFranchisee` is called with one row equal to the acting id, one row with a different id, two rows, and `[]`
- **THEN** it returns true only for the first case

#### Scenario: Portfolio-wide list is unsupported
- **WHEN** `isUnsupportedList` is called with rows from two franchisors as a portfolio id, rows of F1 as F1, the self-row as itself, and `[]`
- **THEN** it returns true only for the portfolio case

### Requirement: A9 field errors map to inputs
The contact form inputs MUST be named exactly with the A9 error `field` values, every A9 error code MUST map to a sentence, and errors whose field has no input SHALL go to the form-level status region.

#### Scenario: Field errors are placed next to matching inputs
- **WHEN** the contact form template is parsed and `splitFieldErrors` gets `[{field:'phone',code:'e164'},{field:'address.country',code:'iso_alpha2'},{field:'contact',code:'required'}]`
- **THEN** the template input names equal `CONTACT_FIELDS` (`phone`, `address.line1`, `address.line2`, `address.city`, `address.region`, `address.postalCode`, `address.country`), `phone` and `address.country` are by field, `contact` is form-level, and `fieldErrorMessage` returns a sentence different from the code for `required`, `e164`, `required_with_address`, `too_long`, `iso_alpha2`

