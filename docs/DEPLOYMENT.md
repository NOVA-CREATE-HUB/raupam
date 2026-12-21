# Deployment guide

One Node server runs everything: the public site, the CMS and the API. Supabase holds the database, uploaded files and staff accounts. Resend sends email and Arkesel sends SMS. The site works without the last two, but messages are then only simulated.

The demonstration copy runs on Render, at https://raupam.onrender.com, with Supabase in Ireland and the server in Frankfurt. Email and SMS are not connected there yet, so they are simulated. Follow the checks in [step 11](#11-check-the-site) on any new host.

## 1. What you need

- A host that can run Node.js 22.12 or newer as a server that stays on.
- A Supabase project.
- A web address (domain) for the site.
- For email: a Resend account and a domain whose DNS settings you can change.
- For SMS: an Arkesel account.
- A copy of this repository on your computer, with `npm install` done.

## 2. Create the database

Use one of these two ways, not both.

**With the Supabase CLI.** It is installed with the project. Use this if you expect to change the database later.

```sh
npx supabase login
npx supabase link --project-ref <your project ref>
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

The third command only shows what would run. Keep `--remote`: with the CLI version in this project, `db push` works on a local database without it.

You can also set up sign-in (step 3) from the CLI, with `npx supabase config push`. It copies the settings in `supabase/config.jsonc` to the live project. That file turns public sign-ups off and asks for passwords of at least 10 characters, and its addresses are those of the demonstration copy: `site_url` is `https://raupam.onrender.com`. For any other site, change `site_url` to your address before you push, and `additional_redirect_urls` to your address followed by `/admin/reset`. Run `npx supabase config diff` first: it shows what would change and changes nothing. If you are not sure, skip the CLI and use the dashboard, as in step 3.

**With the SQL editor.** Open the SQL editor in the Supabase dashboard, paste all of `supabase/schema.sql`, and run it once on an empty project.

Both ways create the tables, the access rules and the public `media` bucket for uploads. For a project made with an older version of this site, see [step 13](#13-updates-and-backups).

## 3. Set up sign-in in Supabase

In the Supabase dashboard, under Authentication:

1. **Turn off public sign-ups.** Switch off "Allow new users to sign up". Staff accounts are created by the server with the secret key, so this should not affect them. An account made by a stranger would have no access to the CMS, but there is no reason to allow it.
2. **Ask for longer passwords.** Set the minimum password length to 10. The CMS asks for 10 to 72 characters, so this keeps the two the same.
3. **Set the site address.** Under URL Configuration, set Site URL to your address, for example `https://example.org`.
4. **Allow the password reset page.** Under Redirect URLs, add `https://example.org/admin/reset`. Without it, reset links lead to the Site URL instead of the page for a new password. Add `http://localhost:5173/admin/reset` too if you develop against this project.
5. **Set up email for password resets.** Supabase sends these emails, not this application. Its built-in mailer only delivers to members of your Supabase team, and only a few an hour. Add your own SMTP service under the email settings. Resend offers SMTP.

## 4. Choose a host

These notes come from each host's own documentation. Only Render has been tried with this site.

| Host | Suits this project | Watch out for |
| --- | --- | --- |
| Render | Runs a Node server. Adds HTTPS. Tested: build command `npm ci --include=dev && npm run build`, start command `npm start`, health check `/api/health`, `NODE_VERSION` 22 | Free web services stop after 15 minutes without visits and take about a minute to wake. Scheduled items wait until then. Choose a service that stays on |
| Railway | Runs a Node server. Adds HTTPS | Leave the setting that lets a service sleep turned off |
| Fly.io | Runs containers. Adds HTTPS | Needs a Dockerfile, which this project does not have. By default it stops idle machines, so keep at least one running |

Render or Railway need the least setup, because they need no Dockerfile. Hosts that only run short functions are not suitable, because the scheduler needs a server that stays on.

## 5. Set the environment values

Set these at the host. Do not put them in the repository.

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production`. The server then refuses to start if `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CLIENT_URL` or `TRUST_PROXY` is missing. Without it, the server would start on an empty local database instead |
| `PORT` | The port to listen on. Many hosts set this for you. The default is 4000 |
| `CLIENT_URL` | Required. The full address of the site, such as `https://example.org`. Separate several with commas. The first is used for links in emails, the sitemap and the canonical address of each page |
| `SUPABASE_URL` | Your project's address |
| `SUPABASE_SERVICE_ROLE_KEY` | The secret server key. It can read and change everything |
| `RESEND_API_KEY` | From Resend. Blank means email is simulated |
| `RESEND_FROM_EMAIL` | The sender, such as `RAU-PAM <hello@example.org>`. The domain must be verified in Resend |
| `ADMIN_NOTIFY_EMAIL` | Who is told about new messages until an administrator chooses addresses in Settings. Separate with commas |
| `ARKESEL_API_KEY` | From Arkesel. Blank means SMS is simulated |
| `ARKESEL_SENDER_ID` | The sender name, at most 11 characters. The default is `RAU-PAM` |
| `TRUST_PROXY` | Required. How many proxies stand in front of the server. Use `0` only when visitors reach the server directly. See step 7 |

These are read **while the site is built**. If you change one, build again.

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | The same project address |
| `VITE_SUPABASE_ANON_KEY` | The public key. It is safe in the browser |
| `VITE_API_URL` | Leave blank, because one server gives both the site and the API |

Never put the secret key in a name that starts with `VITE_`. Those values are sent to every visitor.

Supabase now offers publishable keys (`sb_publishable_...`) and secret keys (`sb_secret_...`) in place of the older `anon` and `service_role` keys. Use the publishable key as the public key and the secret key as the server key. We have not tested either kind against a live project.

Leave `RATE_LIMIT` unset. It is for tests, and the server refuses to turn limits off in production.

## 6. Build and start

| Setting | Value |
| --- | --- |
| Folder | The top of the repository |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/api/health` |

`--include=dev` matters. The build needs development packages, and npm leaves them out when `NODE_ENV` is `production`.

Use HTTPS. The three hosts above provide it.

### Test, then deploy

The repository has a GitHub workflow, `.github/workflows/deploy.yml`. It is set up to work like this:

1. On every push to `main`, and on every pull request, GitHub checks the types, runs the API tests, builds the site and runs the browser tests.
2. If all of them pass on `main`, it asks Render to deploy that commit. If one fails, nothing is deployed, and the report of the browser tests is kept for seven days.

Pushes are handled one at a time. If several are waiting, GitHub keeps only the newest. At the time of writing the workflow has not run yet, so watch the first run under **Actions** on GitHub, and check the site afterwards.

To set it up:

1. In Render, open the service's settings. Set its branch to `main` and turn its own automatic deploys off. If they stay on, Render also deploys commits that have not been tested.
2. Copy the service's deploy hook from the same settings. Anyone who has this address can start a deploy, so treat it like a password. Do not put it in a file, an issue or a message.
3. In GitHub, open the repository's settings, then the secrets for Actions. Add a secret named `RENDER_DEPLOY_HOOK` and paste the address as its value.

Without the secret, the workflow still tests, and warns that the commit was "tested but not deployed". To run it by hand, choose **Test and deploy** under **Actions** and start it on `main`.

The workflow does not change the database. If a version has new files in `supabase/migrations`, apply them **before** you push it to `main`. See [step 13](#13-updates-and-backups).

## 7. Set TRUST_PROXY

Hosts pass visits through one or more proxies. The server needs the number so that it can tell visitors apart. The hosts do not all publish it, so measure it. The server does not start in production until it is set.

- **Too low:** all visitors share one limit, so the join form soon refuses everyone.
- **Too high:** a visitor can pretend to be someone else and avoid the limits.

Start with `1`, then test it on the live site. On Render we measured `2`: with `1`, visitors who reach the site through the same Render edge server share one limit. Each answer from the API has a `RateLimit` header that says how many requests are left this minute, as `r=`.

1. Run these two commands, one after the other:

   ```sh
   curl -s -D - -o /dev/null -H "X-Forwarded-For: 1.2.3.4" https://example.org/api/cloth | grep -i ratelimit:
   curl -s -D - -o /dev/null -H "X-Forwarded-For: 5.6.7.8" https://example.org/api/cloth | grep -i ratelimit:
   ```

   The number should go down from the first to the second. If it stays the same, the value is too high.
2. Straight away, run one of them from a different network, such as a phone connection. The number should start again near 299. If it carries on from the first network's count, the value is too low.

The sitemap cannot tell you whether `TRUST_PROXY` is right, because it always uses `CLIENT_URL`. Open `/sitemap.xml` only to check that `CLIENT_URL` is your real address.

Repeat this if you change hosts, or put a service such as a CDN in front.

## 8. Create the first administrator

Run this on your own computer. Put the live `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` first.

```sh
npm run create-admin -w backend -- you@example.org "a password of 10 to 72 characters" "Your Name"
```

The password must have 10 to 72 characters. This makes a super administrator. Your terminal may keep the command in its history, so change the password after you sign in. Add everyone else from **Team** in the CMS.

To add the sample content:

```sh
npm run seed -w backend
```

It does nothing if the site already has content. It adds the pillars, engines, training modules, rituals, canon entries, the Constitution and privacy pages, and sample programmes and publications. The samples are marked "Sample". Replace or delete them before a real launch. Also check the notice about a demonstration site under **Settings**, **Sample notice**.

Afterwards, remove the live values from `backend/.env`, so that local work cannot change the live site.

## 9. Turn on email

1. In Resend, add your domain and create the DNS records it shows you.
2. Wait until Resend shows the domain as verified. You cannot send from your domain before that.
3. Create an API key. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`, then restart.
4. In the CMS, open **Settings**, **Notifications** and add the addresses that should be told about new messages. The wording of every automatic email is under **Settings**, **Automatic messages**.

Until the key is set, the server in production sends nothing and logs only that email is not set up. The delivery log shows these messages as "Simulated".

## 10. Turn on SMS

1. In Arkesel, register the sender ID you want to use, and wait until it is accepted.
2. Create an API key. Set `ARKESEL_API_KEY` and `ARKESEL_SENDER_ID`, then restart.

Automatic SMS goes only to Ghanaian (+233) numbers, and thank-you messages go only to people who agreed to them. As with email, without a key nothing is sent and the log only says so.

## 11. Check the site

- [ ] `/api/health` answers.
- [ ] The home page, About, Our work, a pillar, a programme, a publication, the Library and the join page open on a phone.
- [ ] An old address such as `/story` leads to the new page.
- [ ] An address that does not exist shows the "not found" page.
- [ ] You can sign in at `/admin`.
- [ ] "Forgot your password?" sends an email, and its link opens the page for a new password.
- [ ] A new picture uploads, and shows on a published page.
- [ ] An item scheduled a few minutes ahead is published on time.
- [ ] A message from the join form appears in the CMS, under its pathway. The thank-you email arrives.
- [ ] The chapter form with **I am under 18** ticked cannot be sent without a parent or guardian.
- [ ] If SMS is on, a test to your own number arrives.
- [ ] **Notifications**, **Delivery log** shows "Sent" for these, not "Simulated".
- [ ] A newsletter sign-up works, and so does the unsubscribe link in the email.
- [ ] An editor account cannot publish or open Settings.
- [ ] An administrator can change a colour under **Settings**, **Colours and fonts**, and a sentence under **Settings**, **Site wording**, and both show on the site after a reload.
- [ ] Public sign-ups are off in Supabase, and the minimum password length is 10.
- [ ] The checks in step 7 pass.
- [ ] Sample content is replaced, removed or clearly marked.

## 12. Change keys

Change keys on a schedule you choose, when someone who had them leaves, and at once if one may have leaked.

| Key | How |
| --- | --- |
| Supabase secret key | Create a second secret key under Settings, API Keys. Set it at the host and restart. Check the site. Delete the old one |
| Supabase public key | Create the new key. Change `VITE_SUPABASE_ANON_KEY` and build again. Then turn off the old one |
| Resend | Create a new key, change it at the host, restart, send a test, delete the old one |
| Arkesel | The same |
| Render deploy hook | Make a new one in Render's settings for the service. Replace the value of `RENDER_DEPLOY_HOOK` in GitHub |

If the secret key leaked, also check **Team** in the CMS and the user list in Supabase for accounts you do not know.

## 13. Updates and backups

- To update the site, push the new version to `main` if you use [the workflow](#test-then-deploy), or run the build and start commands again. If there are new files in `supabase/migrations`, apply them first, before the new version starts. With the CLI: `npx supabase db push --remote`.
- If you made the tables with the SQL editor, the CLI does not know that the first migration has run. Run only the new migration files in the SQL editor.
- **A database made before the table access change** needs `supabase/migrations/20261221161005_harden_table_access.sql`. If you used the SQL editor, run only that file, once. It takes away all writing with the public key and limits what it can read. The server uses the secret key, so the site works the same before and after.
- **A database made before the mandate content** needs the steps below, once.
- Deleted content cannot be restored from the CMS. Check which database backups your Supabase plan includes. Keep your own copies of important pictures too.

### Move an older site to the mandate content

Do this once for a site that was in use before the 12 pillars were added. Make a backup of the database first.

1. **Apply the migration** `supabase/migrations/20261221184111_mandate_content.sql`. With the CLI, run `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote`. If you used the SQL editor, run only that file, once. It only adds to the tables, so the version that is online keeps working.
2. **Deploy the new version** and wait until it is live. If it goes live before step 1, it cannot save content or messages correctly.
3. **See what the script would do.** Put the live `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`, then run:

   ```sh
   npm run mandate -w backend -- --dry-run
   ```

   Check the first line. It names the project that will change. Nothing is changed yet.
4. **Run it.**

   ```sh
   npm run mandate -w backend
   ```

   It archives the earlier samples, adds the new content and puts unedited settings on their new defaults. It deletes no content and does not write over an item whose address is already in use.
5. **Read the list of edited settings.** These were kept as they are, so they may still have old wording or old menu links. Change them in the CMS under **Settings**. Or run `npm run mandate -w backend -- --fields`, which resets only the fields that nobody changed. Try it with `--dry-run --fields` first.
6. **Remove the live values** from `backend/.env`, and go through [step 11](#11-check-the-site).

Between steps 2 and 4 the new pages are online but mostly empty, so run the script straight after the deploy. A new, empty database does not need it: `npm run seed -w backend` adds everything.
