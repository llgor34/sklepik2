# Team tasks   (updated: TASK-011)

What is left to build, split into four groups: **one group per person**. Scope and rules are in the [spec](../BreakPoint-Proposal.md) (§03 rules, §05 patterns, §16 phases); this file only says who builds what and in which order. The main session ticks a line when its pull request is merged.

| Group | Contains | Person |
|---|---|---|
| 1 Catalog and stock | module A + `Money` and the shared list | – |
| 2 Sales and customers | module B + print base | – |
| 3 Analytics and administration | module C + staff accounts, deployment | – |
| 4 Orders and displays | module D + live updates, installable app | – |

The shared Foundation work is divided among the groups by who needs it first, so nobody has to build all of it.
Group 3 suits whoever built the login: it starts with staff accounts, and its own module needs sales data first.

## Before anyone starts: agree together
Selling, and everything after it, waits for these two. They change the spec, so the owner approves them. Write the result into `api-v1.md` and spec §06.

- [ ] **T1 Product and `SaleCompleted` shapes** (all four): fields of a product, and what a completed sale contains (lines with price, tax rate and cost snapshot, payment, time, seller).
- [ ] **T2 How a sale gets a product's price** (1 and 2): modules must not call each other, and the price must not come from the browser. Either Catalog publishes product changes and Sales keeps its own copy, or the spec allows one read-only interface.

## Group 1 · Catalog and stock
Patterns: Composite, Builder. UML: class diagram of articles, activity diagram of stock deduction.

First path
- [ ] 1.1 `Money` in grosze, backend and frontend (input and display). **Needed by everyone, so first.**
- [ ] 1.2 Products: list, add, edit in a dialog, with the first reusable list page. This is the example the others copy.
- [ ] 1.3 Stock goes down after `SaleCompleted` (needs 2.1)

MVP
- [ ] 1.4 Shared list: sorting, filters, pages of 20, cards on phones
- [ ] 1.5 Low-stock limit, one default and one per product; orange and red status
- [ ] 1.6 Articles built from product portions: own price, estimated cost, derived stock
- [ ] 1.7 Option groups ("Sauce: 0 to 2") and the component to customise an article on the sell screen

Later
- [ ] 1.8 Estimated days until out of stock

## Group 2 · Sales and customers
Patterns: Strategy, Command, Chain of Responsibility, State. UML: class diagram of payments, cart and discounts, sequence diagram of a checkout.

First path
- [ ] 2.1 Sale in the backend: lines with snapshots, total, cash and change, `SaleCompleted` event (needs T1, T2, 1.1)
- [ ] 2.2 Sell screen: code input on top, product rows, "Zapłać" with the payment dialog (needs 1.2)

MVP
- [ ] 2.3 BLIK and card as payment methods, undo in the cart, keyboard shortcuts
- [ ] 2.4 Articles with options in the cart (needs 1.7)
- [ ] 2.5 Customers with a barcode; scanning a card selects the customer
- [ ] 2.6 Services and subscriptions: quota per month, covered items cost 0 zł

Later
- [ ] 2.7 Discount codes
- [ ] 2.8 Print base and order-number printout; customer cards (PDF part from 3.6)

## Group 3 · Analytics and administration
Patterns: Template Method, Builder, Adapter, Strategy. UML: class diagram of reports, activity diagram of regenerating a report; for the Foundation, the module diagram and the login sequence.

First path
- [ ] 3.1 **Staff accounts (TASK-009):** list, add, edit, role, deactivate, set and change passwords; limit on trying many usernames from one address. Security review required. Can start now.
- [ ] 3.2 Today's revenue and number of sales on the start page (needs 2.1)

MVP
- [ ] 3.3 Docker for backend, frontend and nginx with HTTPS on the school network. **The login limit must see the real address, not nginx's** ([TASK-008](tasks/TASK-008.md) backlog).
- [ ] 3.4 Daily database backup, last 14 kept, restore tried once
- [ ] 3.5 Core statistics: revenue over time and per break, top products, payment methods
- [ ] 3.6 Shared PDF builder and the monthly tax report

Later
- [ ] 3.7 Report versions (v1 kept), entity reports
- [ ] 3.8 Full dashboard

## Group 4 · Orders and displays
Patterns: State, Mediator, Factory Method, Observer. UML: class and state diagrams of an order, sequence diagram of a live update.

First path
- [ ] 4.1 Live updates: WebSocket with the login checked on connect, one topic per screen, reconnect in the browser. Needs a security review. Can start now.
- [ ] 4.2 Order with a daily number for each sale, statuses New → In progress → Done (needs 2.1)
- [ ] 4.3 Orders board for tablet and phone, one tap per status, live (needs 4.1, 4.2)

MVP
- [ ] 4.4 Breaks: time slots, management page, orders for a chosen break or "now"
- [ ] 4.5 Board grouped by article and break; only articles create orders; two people changing one order
- [ ] 4.6 Installable app: full screen, screen stays on, message when a page cannot be loaded

Later
- [ ] 4.7 TV display with three columns
- [ ] 4.8 Live order panel and notifications on the sell screen

## Order
1. T1 and T2 together. Meanwhile 1.1, 3.1 and 4.1 start, as they depend on nobody.
2. 1.2 and 2.1, then 2.2.
3. 1.3, 3.2, 4.2, 4.3. **The first path works: log in → add a product → sell it → see it on the kitchen board.**
4. MVP parts in parallel, then "Later", then the common clean-up (spec §05 Unification) and the presentation.

## Rules in short
- One task = one branch `task/NNN-short-name` with the next free number; push it to claim the task (009 is reserved for 3.1). The four steps are in [AGENTS.md](../AGENTS.md).
- Tests and the changelog entry come with each task; the group's area doc and UML with the first task that needs them.
- `foundation`, `api-v1.md`, migrations and the menu are shared: say in your plan that you change them.
- With the fifth menu entry, whoever adds it also builds "Więcej" in the phone menu.
- Small leftovers from earlier tasks are in the backlogs of [TASK-005](tasks/TASK-005.md), [TASK-006](tasks/TASK-006.md) and [TASK-008](tasks/TASK-008.md); group 3 owns them.
