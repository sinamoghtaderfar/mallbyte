# Designing around a shared order

## Product question

Mallbyte links a shopper, a seller and the teams responsible for fulfilment, finance, content and support. One transaction can produce several records. A successful checkout does not by itself establish payment, delivery or return eligibility. The central UX problem is helping each role answer **what happened, what can I do now, and who owns the next step?**

The archive uses an independent print marketplace as its sample catalog. The product supports a broader marketplace. The recommendations below come from interface inspection and workflow analysis. No interviews, behavioral analytics, survey results or usability outcomes were available.

## Product goals inferred from the implementation

- Make discovery useful before sign-in. Preserve search and sort context when changing language.
- Make the selected item, delivery destination, order and payment attempt distinguishable throughout a purchase.
- Let a customer apply to sell and understand what an approved store can manage.
- Keep operational decisions tied to the correct record, permission, date range and currency.
- Provide a consistent interaction vocabulary across scripts, themes and screen sizes.

## Assumption-based personas and jobs

These fictional profiles represent tasks to recruit for. They make no demographic or behavioral claims about Mallbyte customers.

| Hypothetical participant | Situation and job to be done | Need and user story |
|---|---|---|
| Mina · bilingual shopper | When comparing a gift on a phone, I want to switch language and keep the filtered selection. | As a buyer I want to see availability and the shipping total before deciding to pay. |
| Deniz · small studio seller | When I change a listing, I need to know whether the change is published and which orders are mine. | As a seller I want to see the approval state and reach the correct fulfilment details without leaving my workspace. |
| Leo · support specialist | When a customer reports a missing order, I need the correct ticket, shipment and owner. | As an agent I need to distinguish a customer reply from an internal note before sending. |
| Sara · warehouse coordinator | When stock moves, I need to distinguish a correction from a transfer between locations. | As an operator I want to verify SKU, location and quantity before an inventory change. |
| Alex · finance reviewer | When reconciling an exception, I need a specified period, currency and evidence of the event. | As a reviewer I want a trace from the summary to a scoped record without mixing currencies. |
| Kim · platform administrator | When reviewing a user or seller, I need to know the scope and effect of changes. | As an administrator I want protected account details and consequences visible before an irreversible action. |

## Journey map A · discovery to aftercare

Read each row as a stage. Friction and opportunities are hypotheses. Use [J01](../10_Prototypes/index.html#J01), [J03](../10_Prototypes/index.html#J03) and [J06](../10_Prototypes/index.html#J06) to inspect reference screens.

| Stage | Existing touchpoint | Question or possible friction | Proposed evaluation |
|---|---|---|---|
| Discover | MB01 → MB06, GET search | Did language switching clear the query? | Ask for a named print, switch to Persian and have the participant explain what stayed applied. |
| Compare | MB06 → MB07 → MB24 | Saving requires an identity. A sign-in detour may lose intent. | Observe whether the saved product can be found after completing the email step. |
| Commit | MB09 → MB10 | The saved address and current form can be confused. | Ask for a different delivery destination and inspect the summary before submission. |
| Pay | MB14 and attempt states | An order number could be mistaken for successful payment. | Ask what has been charged, then offer a pending state. Record unnecessary retries. |
| Resolve | MB12 → MB13 → MB15 or MB22 | A return and a delivery issue have different ownership. | Give a damaged item and a missing shipment as separate tasks. Record first destination and recovery. |

## Journey map B · studio lifecycle

| Stage | Existing touchpoint | Risk to validate | Proposed evaluation |
|---|---|---|---|
| Apply | MB16 → MB20 → MB21 | An application and an approved account grant different access. | Ask who can approve and which tasks can begin before approval. |
| Prepare | MB26 → MB37 → MB34 | Store identity and product content may be conflated. | Change a shop detail and then a product price. Observe the first action in each task. |
| Publish | MB31 → MB32 → MB33 | A saved edit, translation status and publication are distinct. | Ask which text is visible to a buyer in German and whether review is needed. |
| Fulfil | MB29 → MB30 → MB35 | The seller can see only their share of an order. | Identify the seller's item and distinguish delivery from return progress. |
| Reconcile | MB25 → MB27 → MB28 | Revenue and available balance can have different meanings. | Request a period-specific explanation and ask what remains unresolved before exit. |

## Journey map C · operations and oversight

| Stage | Existing touchpoint | Risk to validate | Proposed evaluation |
|---|---|---|---|
| Triage | MB38 → MB46 → MB47 | A reader may assume permission to perform an operation. | Ask which action is available and who needs to approve the next step. |
| Verify identity | MB57 → MB56 | Account, role and permission changes carry different risk. | Identify a protected account without attempting a change. |
| Move stock | MB44 → MB58 | Mobile overflow may hide the SKU or final column. | Compare transfer versus adjustment and count wrong-row selections. |
| Follow fulfilment | MB48 → MB54 → MB55 | Order and shipment identifiers can be confused. | Match a shipment to its order, then choose the right support destination. |
| Review | MB43 → MB39 → MB42 → MB45 | Different scopes or currencies make comparisons misleading. | Ask the reviewer to restate period and currency before interpreting a total. |

## Recommendations to test

| Priority | Evidence | Proposed change and testable hypothesis |
|---|---|---|
| First | Measured page overflow in inventory. | Bound the scroll region and keep the item identifier visible. Expect fewer wrong-row choices at 375 px without reducing task completion at 1024 px. |
| Next | Order and payment have separate states. User misunderstanding is unverified. | Test clearer next-action copy beside pending payment. Expect fewer attempts to pay twice without increasing exits. |
| Next | Preferences move into navigation below 640 px. Discoverability is unverified. | Compare the existing placement with a more explicit preference heading inside the menu. Expect better first-attempt discovery with no loss of cart access. |
| Later | Publication and translation are distinct controls. | Test a short combined status summary in the editor. Expect more correct answers to which locale is published. |

These are future experiments. No proposed UI was inserted into the route designs.

## Measurement plan

| Metric | Proposed calculation | Guardrail |
|---|---|---|
| Search usefulness | Search sessions with a subsequent detail view divided by sessions that searched | Also track zero-result recovery. Exclude bots and test accounts. |
| Purchase completion | Distinct paid orders linked to a checkout start divided by eligible checkout starts within a defined window | Deduplicate payment attempts. Segment by locale, device and stock availability. |
| Payment comprehension | Participants correctly identifying pending versus paid divided by participants shown that state | Count avoidable retry attempts separately. |
| Seller publishing | Median elapsed time between a valid first save and first approved publication | Separate moderation wait from active editing and include abandoned drafts in a separate rate. |
| Inventory accuracy | Correct SKU and location choices divided by comparable task attempts | Measure keyboard and touch completion and time to recover. Never perform research changes in production. |
| Support resolution | Resolved tickets without a reopen within an agreed window divided by resolved tickets | Check issue type, queue and reassignment. |
| Localization continuity | Successful scripted switches preserving path, query, hash and account/cart context divided by tested switches | Include mixed scripts, long strings and authenticated as well as guest states. |

Establish a baseline before setting targets. Recruit by task and language, include assistive technology users, use consented prototype sessions with synthetic accounts, counterbalance task order and collect completion, errors and confidence separately. Do not collect addresses, personal order contents or login codes in research notes.
