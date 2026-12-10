# Design

## Source of truth

Active, 10 December 2026. Scope covers the Summation staff operations overview, Bookings view and booking details. The existing dashboard shell, booking and journey actions, licence assessment and application stylesheet define the integration points. Relevant source: `staff/overview.js`, `staff/booking-register.js`, `staff/booking-details.js`, `staff/dashboard.js`, `staff/licence-ui.js`, `staff/workspace.css`, `modules.php` and `licence-verification.php`.

## Brand

Roda's warm paper and amber accents carry into the bookings workspace. Use dark ink, quiet rules and compact surfaces for long shifts. Reserve semantic color for work states, with readable text beside it.

## Product goals

Help staff find the right booking, distinguish where it is from what needs attention, and carry out the next permitted action. Keep booking decisions, verified money, and physical journey progress legible throughout the workflow. Acceptance is visible in the list and detail view at desktop and mobile widths and in both interface languages.

## Personas and jobs

Owners and staff review customer requests, verify driver licences and payments, schedule pickups and deliveries, and manage returns. Staff may reopen the same booking across shifts. The reference, handover mode, schedule, decision gates and event history support that handoff.

## Information architecture

Overview starts with Needs action. Overdue handovers appear above reviews, payments and rental operations. Rental operations cover vehicle preparation, scheduled handovers, active rentals and inspections. Each queue heading links to the filtered register and shows the full item count. Use plain headings, divided rows and priority text beside the relevant time or reference. Lay out queues side by side within each section on wide screens and stack them in reading order on narrow screens. Keep priority definitions and totals in the expandable guide.

The staff register defaults to grouping by rental phase. An entry belongs to exactly one phase: request review, handover, on rent, return and inspection, history, expired requests, or other records. History contains completed, rejected and cancelled bookings. Returned cars awaiting inspection stay visible in the work queue. A legacy or unexpected record stays searchable. Each entry retains its recorded booking status and next action.

The booking register opens in Detailed view on first use. Easy view shows a compact row with vehicle, booking status, pickup or delivery, return, rental total, verified payment, balance, and next action. Staff can open any booking from either view. The switch keeps the same search, filters, order and expanded groups. Easy places the grouping control inside More filters. Remember the selected view on the device and let an explicit link choose either view.

Use fast views for all bookings, requests, today's pickups and returns, and overdue appointments. Date-driven work sorts by its operational deadline. Staff can also group by recorded status, licence assessment, payment state or handover method. Connect the scheduled pickup or delivery and return with a short timeline. Show weekdays, clock times, rental days and Malaysia time. Place urgency beside the affected appointment. Keep the filters independent so staff can combine phase, exact status, licence, payment, handover method, schedule, appointment date and vehicle. The date facet matches a scheduled pickup or return, including historical records. Today's and upcoming schedules count outstanding appointments in Malaysia time. Keep these views shareable through the existing `#bookings` link and support older status links.

Bookings is a single navigation destination with a booking register and a payment review tab. Each payment keeps its own reference, amount, method, receipt and outcome. The payment tab lets staff search all payments and separate bank or QR receipts from cash to collect at handover. The overview links to those queues directly. Booking details show the verified balance and link the payment decision to the rental. Old transaction links open the equivalent payment view.

Booking Details opens a staff workspace with five tabs: Overview, Drivers, Payments, Journey and History. Overview leads with the next action, then shows the vehicle, itinerary, contact and handover checklist. The booking decision is available on Overview. Direct actions open their relevant tabs, including individual payment records entered from Payment review. Journey contains the identity-check record and rental progress. History groups real events by date and filters by event type. [Carbon tabs](https://www.carbondesignsystem.com/building-blocks/core/components/tabs/guidelines) · [Booqable order workflow](https://help.booqable.com/en/articles/3845244-the-booqable-order-workflow)

Journey leads with the recorded stage and the next permitted action. Show the original pickup or delivery and return schedule beside the action, and use recorded events for milestone times. At handover, expose driver eligibility and verified balance as actionable checks before identity verification. Show the saved identity check and customer instructions when present. Stack the action, itinerary, and progress on narrow screens.

### Rental payment

Show the method and exact amount first, followed by transfer instructions and receipt submission. For DuitNow, keep the QR readable on a white background and offer the same image as a download for apps that can scan from a gallery. Ask renters to check the recipient and amount in their banking app. Cash becomes collectable at handover when the vehicle and driver licences are ready. Show submitted transfers as under review. Staff review the receipt and confirm the incoming amount and reference before approving a transfer. An approved booking with eligible drivers confirms when staff verify the full amount. A deposit leaves the balance due. [PayNet DuitNow QR guide](https://paynet.my/personal-solutions/duitnow-qr.html)

### Driving licence review

Review a specific licence revision from the customer queue or a booking’s Drivers tab. Give the driver, submitted licence details, rental eligibility, evidence, and decision or outcome their own labeled sections. Show the record and evidence beside the decision on wide screens. The document number starts masked and can be revealed for comparison. Booking entry points keep the actual driver role, vehicle, transmission and return date in view. The rental’s eligibility is a separate assessment from the decision on the document.

Use a single set of explicit outcomes for approval, correction and rejection. Show the server’s approval blocker and keep the correction and rejection paths reachable. Mark reasons that the customer can read. Evidence uses the existing owner policy and on-demand photo preview, with request status and expiry when available. Keep the reviewed outcome visible after saving. If a read fails after a write, offer to retry the read. [GOV.UK summary list](https://design-system.service.gov.uk/components/summary-list/) · [GOV.UK radio decisions](https://design-system.service.gov.uk/components/radios/) · [NIST evidence and privacy guidance](https://pages.nist.gov/800-63-4/sp800-63a.html)

## Design principles

Use a consistent row rhythm and an explicit details action. Show booking, licence and payment in the same three labeled rows for each record. Reserve the action highlight for the step staff need to take. Explain when payment opens after approval. Open the next applicable section after a booking action is saved. After a standalone review, show a link back to the booking that names the next action. Show rental total, verified paid amount and remaining balance in the same compact payment summary on each record and in its details. The payment bar uses verified money only. Use the trip timeline for actual journey stages and give booking decisions and payment verification their own labels.

## Visual language

Use the existing DM Sans and Manrope stack, warm surfaces and semantic success, pending, danger and active tokens. Use tabular numerals for counts and amounts, indented timeline events for history and restrained borders to align records. Show a small fleet photo beside the vehicle name and reference, and a larger photo in booking details. Prefer the vehicle’s own photo, then its model reference, and use the vehicle placeholder when neither is available. Use compact type hierarchy and spacing to make lists easy to scan.

## Components

Use the same outline shapes in signed-in customer views. Place icons at booking groups, trip and payment headings, licence records, account security and booking alerts. Keep the existing label, focus target and disclosure indicator. Use the key for pickup, the truck for delivery and the return arrow for drop-off.

Use a shared set of outline icons for staff destinations, section headings, workspace tabs and operational queues. Pair a glyph with its visible label and hide the glyph from assistive technology. Match the symbol to the task, such as a key for pickup, a receipt for payment proof and a shield for eligibility or identity checks. Keep Needs action’s main heading plain and use unboxed icons inside its queue labels.

Queue shortcuts show counts within the current search and detailed filters, and indicate the selected preset. Show the matching total, group counts and removable applied filters. Give each group its own collapsible panel. Keep collapse choices while staff switch views, and open matching groups when staff enter a new search. Keep search, rental phase and grouping visible. The detailed controls can collapse while their selected values stay visible. Each record uses four visible headings for the vehicle and booking, rental schedule, status and next action, and payment breakdown. Details use the native staff dialog, with tabs, a persistent booking reference and an independently scrolling content area. The handover checklist summarizes licence eligibility, verified balance and the identity check. Booking styles live in `staff/workspace.css`.

## Accessibility

Use semantic headings, native controls, descriptive button names, an announced result count, visible focus and text alongside color. Place initial dialog focus on the heading unless staff open a specific section or payment. Return focus to the originating record or a logical fallback. Arrow keys and Home and End change tabs. [W3C tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) Use WCAG 2.2 AA as the design target and check reflow at 320 CSS pixels. [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow) · [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

## Responsive behavior

Use aligned record columns where space supports them and stack the records on narrow screens. Preserve dates, status and actions at mobile widths. Let the detail panel use the available width and reflow into one column. Keep the booking reference, close button and tabs visible while the body scrolls.

## Interaction states

Show an empty queue message or no-results recovery according to the current filter. Explain outstanding needs beside disabled decisions. Keep save feedback inside the open details, refresh from the server after writes, and make a failed refresh recoverable. Keep the selected tab, activity filter and journey-note draft when the same journey step is still open. [Carbon filtering controls](https://www.carbondesignsystem.com/building-blocks/core/components/tag/guidelines) · [Atlassian queue triage](https://support.atlassian.com/jira-service-management-cloud/docs/triage-customer-requests-for-your-agents-with-queues/) · [Booqable order filters](https://help.booqable.com/en/articles/5324077-how-to-manage-orders-on-the-booqable-mobile-point-of-sale-pos)

## Content voice

Use short, direct English and Malay labels. Use “Approve booking,” “Confirm booking,” and “Approve payment” consistently. Phrase intake as awaiting booking approval and distinguish it from a pending licence review. Explain what staff can do next and use Malaysia time for rental dates and times.

## Implementation constraints

Keep the current PHP and vanilla JavaScript entry points, existing authentication, API and status rules. Treat the server as authoritative. Verify keyboard behavior, filter links, the two language and theme modes, failure recovery, and representative booking transitions with isolated data.

## Open questions

- [ ] Staff can validate queue names and which shortcuts they use most during a shift. This could change ordering after operational feedback.
