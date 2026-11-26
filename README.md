# PITBULL e-commerce

## Local development

Install the root dependencies with `npm install`, then use `npm run install:all`
to install the client and server dependencies. Configure `server/.env` from
`server/.env.example` and set `VITE_BASE_URL=http://localhost:3001/api` in
`client/.env` when the API uses port 3001. Run `npm run dev` and open the URL
that Vite prints.

For a local admin design preview, set `VITE_DEMO_MODE=true` in the Vite
development environment and open `/admin`. Production builds always use
normal staff sign-in.

## Create the first administrator

Set `MONGO_URI` in `server/.env` to the intended store database. From the
repository root, run `npm run setup:admin --prefix server` in an interactive
terminal. Check the database name, type `CREATE`, and enter the administrator’s
name, dedicated email address and password. The password entry is hidden.
The command creates the first super administrator on an empty staff roster.
If a super administrator already exists, use their account or password reset.

Sign in through `/login`. Use **Staff accounts** in the admin sidebar to add
staff, change their assigned permissions or disable access. **Staff guide**
links staff to the catalog, order, reporting and campaign workflows available
to their account.

## Serving the production storefront

Run `npm run build --prefix client` with `VITE_BASE_URL=/api` in the build
environment. Keep the resulting `client/dist` directory and
`client/src/storefront-pages.json` alongside the `server` directory.
Configure `server/.env` with `NODE_ENV=production`, `SERVE_STOREFRONT=true`,
the public HTTPS storefront URL in `FRONTEND_URL` and `CLIENT_URL`, and the
production MongoDB replica set or Atlas connection. Start Express with
`npm start --prefix server`.

Generate a unique signing secret for each environment with
`node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`
and store it as `SECRET` in the host’s runtime configuration. Keep real
configuration in the host’s environment or the ignored `server/.env`.
If using local media uploads, mount persistent storage for
`server/public/products` and include it in backups.

With this configuration, Express serves the storefront, REST API, robots.txt,
sitemaps and product metadata on one origin. Published and out-of-stock product
URLs appear in the sitemap. Admin, account and preview pages are excluded from
the sitemap and served with a noindex header.

## Checkout and delivery markets

Set the Razorpay key ID, key secret and webhook secret in `server/.env`.
Configure captured payments and subscribe the Razorpay webhook to
`payment.captured` at `/api/public/webhook/razorpay`. Order finalization uses
MongoDB transactions, which require a replica set or Atlas.

Review the enabled countries under **Admin → Settings → Delivery markets**.
Each country uses the configured currency, exchange rate, shipping rule and
tax treatment. Enable only currencies supported by your Razorpay account.
Captured payments that need intervention appear under **Non-Completed**.
Confirm there to retry order creation after resolving the issue.

### Live shipping for India

Configure the Shiprocket API user, pickup PIN and default unit weight using
the variables in `server/.env.example`. Configure parcel dimensions if your
packing model uses one standard carton. Products can override the unit weight
in the catalog editor. Select **Shiprocket live rates** for India under
**Delivery markets**. Checkout checks courier service to the delivery PIN and
uses the lowest returned prepaid rate. Other markets use their configured rates.

Book the shipment in Shiprocket and link its AWB from the order details page.
PITBULL displays the current courier status on the customer's tracking page.

## Rewards

A super admin can configure and enable the program under
**Admin → Settings → Rewards and referrals**. The rewards job runs on the
Express server every five minutes. It settles paid and delivered orders placed
after initial activation once their seven-day return window has ended.
Customers manage points, private vouchers and referral links under
**Profile → Rewards**.

## Cart reminders

Configure SMTP and the public storefront URL, then set the delay under
**Admin → Settings → Cart recovery**. The Express worker runs every five
minutes. It sends one reminder when a customer opts in during checkout and
leaves the cart. Links work for 14 days after the last saved checkout activity.
The recovery page restores guest carts and opens a signed-in customer’s
unchanged account cart.

## Storefront analytics

Set `VITE_GA4_MEASUREMENT_ID` and `VITE_META_PIXEL_ID` to the store's public
measurement IDs before building the client. Leave either blank to disable
that integration. The site sends eligible storefront page views and shopping
events only after the visitor allows analytics. Purchases are recorded after
payment confirmation. The footer lets visitors change their choice.

In the GA4 web stream, turn off enhanced measurement for browser history page
views and site search. PITBULL sends its own page views and keeps customer
search text out of analytics.
Use GA4 DebugView or Realtime and Meta Events Manager Test Events to verify
events in the store's own accounts.

## Launch and staff handover

Deploy a reviewed Git revision from the GitHub repository to staging. Use
separate staging databases, credentials, payment keys, mailboxes and analytics
properties. Configure the storefront HTTPS URL, then record the revision and
the result of each acceptance check with the store owner.

| Area | Staging acceptance check |
| --- | --- |
| Runtime and SEO | Check HTTP 200 from `/api/health` with a connected database. Open shop and product deep links, check product metadata and review `/robots.txt` and `/sitemap.xml`. Confirm private pages return a noindex header. |
| Access | Sign in as super administrator and as a limited staff member. Verify the staff account can use its assigned actions and receives a denial for an unassigned action. Change the permissions and disable the account from Staff accounts. |
| Catalog | Import a small spreadsheet with variants, validate counts and stock, then find the imported products through search and filters. Publish a banner and place a scheduled flash sale. Check both on the storefront. |
| Checkout and payments | Complete a Razorpay test order using each enabled payment currency. Verify the quote, captured payment, order, invoice and stock movement. Confirm a duplicate webhook does not duplicate the order. Review the Non-Completed queue for exceptions. |
| Operations | Update shipment and delivery status. For India, check a live courier quote and link a test AWB where available. Verify guest tracking with the checkout email, account tracking and the admin return queue. |
| Product reviews | Submit and edit an account review, then remove it. Submit a guest review with its delivered order and checkout email. Confirm the verified badge, total, distribution and catalog rating filter reflect the saved reviews. |
| Email and marketing | Use a team-controlled mailbox for account email, order notifications and an opted-in cart recovery reminder. Verify analytics events in the store accounts and check that declining analytics prevents collection. |
| Admin reports | Reconcile sales, customer and inventory reports against the staging orders and catalog. Open the downloaded spreadsheets and check that the date filters produce the same totals. |

Walk staff through the **Staff guide** using individual staging accounts.
Practice a product import, order dispatch, return review, campaign and report
export. Record the production release date, support contact and escalation
owner at handover. Use that date to track the proposal’s 60-day support window.

Promote the verified revision once the owner signs off on the enabled
markets and integrations. Keep the previous release and a current database
backup available. If a release fails, roll back the app revision and
reconcile captured payments before deciding whether any data repair is needed.

#   p i t b u l l - w e b s i t e  
 #   p i t b u l l - w e b s i t e  
 #   p i t b u l l - w e b s i t e  
 