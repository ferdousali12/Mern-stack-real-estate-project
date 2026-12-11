# Aashiana UI/UX Design Specification

Use this specification with the [PRD](PRD.md). Marketplace patterns below reflect the current design. The account recovery, saved-search, services, and tenancy screens describe the v1 design direction.

## Visual foundations

- Use **Inter** for body text and controls and **Plus Jakarta Sans** for headings. The typography and brand palette live in `client/src/index.css`.
- Use the established slate background, white card surfaces, emerald accents, and neutral outlines. Keep status text legible in every state and confirm contrast for new color pairings.
- Reuse the shared `.field`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.card`, and `.chip` styles. Reuse the listing card, contact card, navigation, error boundary, and map components where they fit.
- Use labels and descriptions for fields, accessible names for icon buttons, visible keyboard focus, and text alongside color-coded statuses. Move focus into dialogs and return it to the trigger when they close.

## Page layouts

| Surface | Content and primary action |
| --- | --- |
| Home and search | Lead with property search. Display selected filters, sorting, and the result list. Each card communicates image, location, price, key facts, and save action. Preserve filters in the URL. |
| Listing details | Show photos, original price, property facts, location, and contact options. Keep inquiry and phone actions visible on small screens. Place the reporting action near secondary listing actions and show the outcome after submission. |
| Auth and recovery | Reuse the account form shell and field validation. Sign-in should return users to the protected action they started. The approved reset flow should give a clear next step and an expired-link recovery path. |
| Dashboard, profile, and saved | Group work by account role. Show listing and inquiry status where relevant. Distinguish saved properties from saved searches. A saved search should reopen the same filters. |
| Listing form | Group property details, pricing, location, and photos. Preserve input after validation errors or upload failures. Show whether the submitted listing is pending or published. |
| Agency and inbox | Separate agency profile, team and invitations, listing overview, and shared inquiries. Display which leads are assigned to whom. Expose assignment controls only for eligible roles. |
| Admin | Use searchable queues for listings, users, reports, companies, and providers. Keep the subject and required decision visible. Confirm destructive or account-impacting actions and show the recorded outcome. |
| Providers and requests | Separate the customer's request list from the provider's jobs, quotes, and assignments. Show request status, price and currency, and who is responsible for the next action. Keep the agreed quote visible after acceptance. |
| Tenancies | Separate owned and rented properties when both are available. In a tenancy detail view, show the rental property, relevant dates, rent schedule, status, and documents with actions appropriate to the participant. |

## Responsive and interaction behavior

- Use a single content column on narrow screens. Keep primary actions reachable without covering form controls or the final page content. Move secondary panels below the primary content or into a labeled drawer.
- On desktop, place search filters and listing contact details alongside the main content where room permits. For inbox and admin screens, preserve readable rows and access to actions at narrow widths.
- Give each asynchronous screen a loading, empty, error, and success state. Distinguish zero search results from an unavailable API. Keep the previous input and filters when an action can be retried.
- Show a pending state on submissions and avoid repeat clicks while processing. For multi-step tasks, preserve context and show the result at the end.
- Check the full flow with a keyboard and on a narrow viewport, including overlay focus, map alternatives, text legibility, and screen-reader names for save, close, and image controls.
