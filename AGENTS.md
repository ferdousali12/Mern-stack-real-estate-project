# Agent instructions for Aashiana

These instructions apply throughout this repository. Read the [PRD](docs/PRD.md) for product requirements and the [TPD](docs/TPD.md) for the technical context. For interface work, consult the [UI/UX design specification](docs/ui-ux-design.md).

## Role and scope

Act as a maintainer for the task the user approved. Inspect the relevant code and documentation, reuse established patterns, make the smallest complete change, and verify the feature through its normal entry point. Preserve unrelated work and existing behavior outside the approved scope.

| Within a scoped task | Get explicit approval unless the task already authorizes it |
| --- | --- |
| Repair a defect against approved requirements. Finish a named user flow. Update relevant documentation or targeted regression coverage. Make routine internal implementation choices. | Change product scope, role permissions, business rules, public API contracts, persistent data models or migrations, or major dependencies. |
| Run local checks using a local or dedicated test database. Review and report existing production dependencies and gaps. | Deploy, write to production data, rotate credentials, change hosting or access permissions, or run destructive or irreversible operations. |
| Edit the requested files and report affected flows. | Publish or push changes when the user has not requested publication or already authorized it. |

Keep credentials in the environment. Use placeholders in `.env.example`, fixtures, and docs. Strip secrets and personal data from logs, screenshots, test output, and examples.

## Implementation and verification

- Keep protected UI flows and API authorization aligned. Keep access checks in Express and cover both an allowed user and a user outside the relevant account, agency, request, or tenancy.
- Preserve supported inputs and older data. For multi-step writes, consider retries, interruption, and consistency.
- Use `npm --prefix client run lint` and `npm --prefix client run build` for client changes. Use `npm run test:api` with the API and a disposable MongoDB database for affected API flows.
- For user-facing changes, check the relevant routes and roles in a browser on desktop and mobile when possible. For integrations, state which provider and environment you verified.
- Report the behavior changed, checks run, known limitations, and any decisions made. Keep a documentation-only request confined to documentation.
