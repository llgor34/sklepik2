# Team tasks   (updated: TASK-012)

What is left to build: a short **foundation stage**, then four groups, **one per person**, that do not wait for each other. Scope and rules are in the [spec](../BreakPoint-Proposal.md) (§03 rules, §05 patterns, §06 contracts); this file only says who builds what and in which order. The main session ticks a line when its pull request is merged.

| Group | Contains | Person |
|---|---|---|
| 0 Foundation | contracts, samples, shared screens, products as the example | Lead |
| 1 Catalog and stock (A) | articles, options, stock, discount codes | – |
| 2 Sales and customers (B) | whole sell screen, payments, customers, subscriptions, corrections | – |
| 3 Analytics and administration (C) | sales statistics, reports, staff accounts, deployment | – |
| 4 Orders and displays (D) | orders, breaks, boards, order printing, live updates, installable app | – |

## How the groups stay independent
- A module uses `foundation` only. It gets other modules' data through the contracts there, never from their code, tables or screens.
- Every contract has a stand-in until the real module is merged: sample data in dev and tests, "nothing there" in production. The real one replaces it without changes elsewhere.
- In dev, a "send a test sale" action publishes sales and corrections, so 1, 3 and 4 need no sell screen.
- A module's statistics about its own data are on its own pages.
- A contract change affects everyone: the owner approves it first.

## Group 0 · Foundation
- [ ] 0.1 **Contracts** ([TASK-012](tasks/TASK-012.md)): `Money`, quantities, lookups, sale events with storage, samples, settings, permissions, table diagram
- [ ] 0.2 **Products and shared screens** ([TASK-013](tasks/TASK-013.md)): list, form dialog, messages, one route and menu file per module; products from database to screen, the example everyone copies. Afterwards group 1 owns products.

Group 3 can start 3.1 now. Group 4 can start 4.1 after 0.1. Everyone else starts after 0.2; until then they write their area doc and plan.

## Group 1 · Catalog and stock
Patterns: Composite, Builder, Chain of Responsibility. UML: class diagram of articles, activity diagram of stock deduction.

MVP
- [ ] 1.3 Stock changes after a sale and after a correction, each counted exactly once
- [ ] 1.5 Low-stock limit, one default and one per product; orange and red status; stock page with its figures
- [ ] 1.6 Articles built from product portions: own price, estimated cost, derived stock
- [ ] 1.7 Option groups ("Sauce: 0 to 2") and their management; replaces the sample articles

Later
- [ ] 1.8 Estimated days until out of stock
- [ ] 1.9 Discount codes: management, validity rules, number of uses; replaces the sample codes

## Group 2 · Sales and customers
Patterns: Strategy, Command, State. UML: class diagram of payments and cart, sequence diagram of a checkout.

MVP
- [ ] 2.1 Sale in the backend: lines with snapshots, total, cash and change, `SaleCompleted`
- [ ] 2.2 Sell screen: code input on top, product rows, "Zapłać" with the payment dialog
- [ ] 2.3 BLIK and card as payment methods, undo in the cart, keyboard shortcuts
- [ ] 2.4 Articles in the cart with the dialog to choose options (sample articles until 1.7), and the pickup break (sample breaks until 4.4)
- [ ] 2.5 Customers with a barcode; scanning a card selects the customer
- [ ] 2.6 Services and subscriptions: quota per month, covered items cost 0 zł; page with their figures
- [ ] 2.9 Correcting a sale (manager), `SaleCorrected`; the original stays readable

Later
- [ ] 2.7 Using a discount code in the cart (sample codes until 1.9)
- [ ] 2.8 Customer cards, printed from the browser

## Group 3 · Analytics and administration
Patterns: Template Method, Builder, Adapter, Strategy. UML: class diagram of reports, activity diagram of regenerating a report; for the Foundation, the module diagram and the login sequence.

MVP
- [ ] 3.1 **Staff accounts (TASK-009):** list, add, edit, role, deactivate, set and change passwords; limit on trying many usernames from one address. Security review required. Can start now.
- [ ] 3.2 Own copy of sales from the events; today's revenue and number of sales on the start page
- [ ] 3.3 Docker for backend, frontend and nginx with HTTPS on the school network. **The login limit must see the real address, not nginx's** ([TASK-008](tasks/TASK-008.md) backlog).
- [ ] 3.4 Daily database backup, last 14 kept, restore tried once
- [ ] 3.5 Core statistics: revenue over time and per break, top products, payment methods
- [ ] 3.6 PDF builder and the monthly tax report

Later
- [ ] 3.7 Report versions (v1 kept); entity reports from the tables each module offers
- [ ] 3.8 Full sales dashboard

## Group 4 · Orders and displays
Patterns: State, Mediator, Factory Method, Observer. UML: class and state diagrams of an order, sequence diagram of a live update.

MVP
- [ ] 4.1 Live updates: WebSocket with the login checked on connect, one topic per screen, reconnect in the browser. Needs a security review.
- [ ] 4.2 Order with a daily number for each sale with articles, statuses New → In progress → Done
- [ ] 4.3 Orders board for tablet and phone, one tap per status, live
- [ ] 4.4 Breaks: time slots, management page, orders for a chosen break or "now"; replaces the sample breaks
- [ ] 4.5 Board grouped by article and break; two people changing one order; preparation time
- [ ] 4.6 Installable app: full screen, screen stays on, message when a page cannot be loaded
- [ ] 4.9 Order number shown and printed at the till after a sale, in the app frame

Later
- [ ] 4.7 TV display with three columns
- [ ] 4.8 Live order panel and notifications in the app frame

## Order
1. 0.1, then 0.2. Meanwhile 3.1; after 0.1 also 4.1.
2. MVP parts of all four groups in parallel, in the order of each list.
3. **Connect** (whole team, as soon as each MVP is merged): every stand-in switched off, the scenario in spec §04 played from start to end, without the parts still under "Later".
4. "Later", the common clean-up (spec §05 Unification) and the presentation.

## Rules in short
- One task = one branch `task/NNN-short-name` with the next free number; push it to claim the task (009 is reserved for 3.1). The four steps are in [AGENTS.md](../AGENTS.md).
- Tests and the changelog entry come with each task; the group's area doc and UML with the first task that needs them.
- Stay inside your own packages, tables (named after the module, such as `catalog_product`), routes and menu file. `foundation` and `api-v1.md` are shared: say in your plan that you change them.
- Small leftovers from earlier tasks are in the backlogs of [TASK-005](tasks/TASK-005.md), [TASK-006](tasks/TASK-006.md) and [TASK-008](tasks/TASK-008.md); group 3 owns them.
