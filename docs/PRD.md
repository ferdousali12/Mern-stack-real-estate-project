# Aashiana Product Requirements Document

- **Target release** — Aashiana v1
- **Scope** — Property marketplace, agency operations, property services, and tenancy.
- **Status** — Release scope confirmed. Open product decisions are listed below.

## Product goal

Aashiana helps people find properties for sale or rent, gives owners and agencies a way to publish and manage listings, and keeps service work and tenancy records accessible to the people involved. The complete v1 journey runs from property discovery through inquiries, listing moderation, service requests and quotes, and private tenancy management.

## People and permissions

| Person | Expected v1 access |
| --- | --- |
| Guest | Browse active properties and approved agency and provider profiles. Contact a poster or report a public listing. |
| Signed-in buyer or renter | Manage an account and favorites, reopen saved searches, submit and track service requests, and view tenancies in which they are the tenant. |
| Property owner | Publish rental listings subject to moderation, manage their own listings and inquiries, and manage tenancies they own. |
| Agent | Publish sale and rental listings subject to moderation, manage their own listings and inquiries, and view the shared agency inbox when a member. |
| Company owner | Set up the agency and manage its team. Submit and manage their own sale and rental listings, and access the agency workspace and inbox. |
| Agency manager | Manage agency membership and invitations and assign or reassign agency inquiries. Agency membership and the account role determine access to other actions. |
| Service provider | Maintain a provider profile, see eligible service requests, submit or withdraw quotes, and track assigned jobs. |
| Admin | Moderate accounts, listings, reports, company profiles, and provider profiles. Use protected tenancy access for authorized operational support. |

## Release requirements

| Area | v1 acceptance criteria |
| --- | --- |
| Discovery | Buyers can filter and sort properties, share a filtered URL, open a listing on mobile or desktop, and see accurate location and original price. Converted prices are identified as approximate where available. Only active properties appear in public results. |
| Accounts | Users can sign up, sign in, sign out, edit their profile, and request a one-time email link to reset their password. Resetting a password ends existing sessions. Favorites survive a new session. A user can save, reopen, and remove a saved search. |
| Listing workflow | Owners, agents, and company owners can open the listing form, upload photos, submit a valid listing, and see its current status. An admin can approve or reject a submission. Sellers can manage the lifecycle of their own listings. Company-owner create, edit, and inbox behavior matches the approved permissions. |
| Inquiries and agencies | A visitor can submit a property inquiry. The appropriate poster or agency sees it. Authorized agency managers can assign it and see reassignment history. Another agency has no access. Invited teammates can join, and approved agencies have public pages. |
| Moderation | Users can report a listing. Admins can review reports and moderate listings, accounts, agencies, and provider profiles. The report queue records actions taken. |
| Services and quotes | Providers can sign up and submit a business profile for review. Admins can approve a profile or reject it with feedback. Only approved profiles for active provider accounts appear publicly. Editing a profile sends it back through review. A customer can open and track a service request. Eligible providers can respond with quotes. The customer can accept an eligible quote, see the assigned provider, track completion, and review the completed service. Access checks cover the requester, provider, and unrelated accounts. |
| Tenancy | A landlord can create and manage a tenancy for an owned rental and a tenant with an account. The landlord can share and remove PDF, PNG, or JPG files up to 5 MB. Tenants can view their own active or ended tenancy and download shared documents. Unrelated accounts have no access to tenancy metadata or file contents. |
| Production readiness | Staging completes the [release checklist](release-checklist.md), including the supported browser flows, integrations, and backup and rollback checks. |

## What exists today

The property marketplace, agency workspace, shared inquiries, and listing moderation have working API coverage. Provider onboarding and public listings are implemented. Customers can submit work and accept one quote, and eligible providers can submit, edit, or withdraw pending quotes. The assigned provider can mark work complete, and the requester can leave one review afterward. Public profiles show the aggregate rating. Landlords and tenants have a tenancy workspace with private document downloads. Users can save applied property filters, reopen them with the original budget currency, and delete them from Saved searches. Self-service password reset is implemented and requires SMTP and the public app origin in each deployed environment.

## Product decisions to confirm during implementation

- **Assisted account recovery** — Confirm the real support address and how support should handle requests from users who can no longer access their email.
- **Service access** — Confirm which service categories launch and when a provider should receive a request or see customer contact details.
- **Tenancy documents** — Shared files remain attached to ended tenancies until the landlord removes them. Confirm whether production needs a scheduled retention policy.
- **Launch settings** — Confirm public contact details, launch regions, and who owns moderation and customer support.
- Payments, online lease signing, and automatic rent collection are outside the documented v1 baseline. Add any of them through an explicit product decision.

See the [technical plan](TPD.md) and [UI/UX design specification](ui-ux-design.md) for implementation details.
