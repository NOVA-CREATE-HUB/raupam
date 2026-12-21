# RAU-PAM website and CMS

This is the website of the Real African Union – The Pan-African Mandate (RAU-PAM), with a content management system (CMS) for the people who run it. Visitors can read about the mandate and its 12 pillars, browse programmes, publications and the Library, apply through one of four join pathways, and sign up for news by email.

Staff run the site from the CMS at `/admin`, without touching code. Administrators can change the content, the wording of every page, the colours and fonts, the pictures, the menus, the order of the home page sections, and which effects and features are switched on. The [CMS guide](docs/CMS-GUIDE.md#changing-anything-on-the-site) lists where each of these is changed, and the few things that cannot be.

The programmes and publications supplied with the project are samples. They are marked "Sample" on the site and make no claims about RAU-PAM's real work. The pillars, engines, training modules and rituals follow the mandate document supplied by the owner. The leaders' names show "To be confirmed" until they are supplied.

The lettering in the supplied mural reads "African Union", the name of another organisation. It is awaiting the owner's decision: see [assets](docs/ASSETS.md#artwork).

## Quick start

You need Node.js 22.12 or newer. You do not need any accounts or keys.

```sh
npm install
npm run dev
```

| Address | What it is |
| --- | --- |
| http://localhost:5173 | The public site |
| http://localhost:5173/admin | The CMS |
| http://localhost:4000/api/health | The API |

The first start creates a local database with sample content. It also prints the CMS sign-in in the terminal:

```
Local CMS login: admin@raupam.local / <random password>
```

The password is printed once, so copy it. To choose your own, copy `backend/.env.example` to `backend/.env` and set `LOCAL_ADMIN_PASSWORD` before the first start. This first account is a super administrator.

The database and uploads are kept in `backend/.data`. To start again from the beginning, stop the server and delete that folder. A folder made by an older version is brought up to date by itself when the server starts.

Without email and SMS keys, messages are written to the terminal and recorded as "Simulated". Nobody receives them.

### Run the finished build

```sh
npm run build
npm start
```

One server then gives you the site, the CMS and the API at http://localhost:4000. It keeps using the local database until you connect Supabase. The local database is for development only: in production the server will not start without Supabase.

## Connect Supabase

You need a Supabase project.

1. Create the tables. Paste [supabase/schema.sql](supabase/schema.sql) into the SQL editor of an empty project and run it once. You can use the Supabase CLI instead: see [the deployment guide](docs/DEPLOYMENT.md#2-create-the-database). A project made with an older version needs only the migrations added since: see [updating](docs/DEPLOYMENT.md#13-updates-and-backups).
2. Copy `backend/.env.example` to `backend/.env`. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Copy `frontend/.env.example` to `frontend/.env`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Create the first super administrator, then add the sample content if you want it:

   ```sh
   npm run create-admin -w backend -- you@example.org "a password of 10 to 72 characters" "Your Name"
   npm run seed -w backend
   ```

   The seed adds nothing if the database already has content.

5. Restart `npm run dev`.

The service role key can read and change everything. Keep it in `backend/.env` only. Git ignores `.env` files.

Before you put the site online, follow the whole [deployment guide](docs/DEPLOYMENT.md). It also covers sign-up settings, password length, password resets, email and SMS.

A project that was online before the mandate content was added also needs a script, once. See [updating](docs/DEPLOYMENT.md#13-updates-and-backups).

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | The API, publishing rules, roles, settings, messaging, announcements, database access rules and page details, on a temporary local database |
| `npm run typecheck` | TypeScript in both workspaces |
| `npm run test:e2e` | The site and the CMS in a real browser, in four parts: `layout`, `site`, `a11y` (accessibility) and `cms`. Needs Google Chrome |

To run one part: `npm run test:e2e -- --project=cms`.

The browser tests build the site, then start their own servers on ports 4130 and 5230 with a temporary database. To finish sooner, run two halves side by side: `npm run test:e2e -- --project=layout` in one terminal, and `E2E_RUN=1 npm run test:e2e -- --project=site --project=a11y --project=cms` in another. They do not read `backend/.env`. None of the tests use a Supabase project or send real email or SMS.

The GitHub workflow in `.github/workflows/deploy.yml` is set up to run all of these on every push to `main` and to ask Render to deploy only when they pass. See [the deployment guide](docs/DEPLOYMENT.md#test-then-deploy).

## Pictures

The smaller versions of the supplied artwork, and the covers of the sample items, are made by a script. They are already in the repository. Run it again only after changing a picture in `frontend/public/images`:

```sh
npm run images -w frontend
```

## Folders

```
backend/
  src/routes        API addresses, and which role each one needs
  src/controllers   Reads each request and sends each answer
  src/services      Publishing rules, email, SMS, uploads, sign-in, scheduler
  src/store         One data interface with two versions: local database and Supabase
  src/shared        The kinds of content, original wording and colour checks, used by the site and the server
  src/site.ts       Serves the built site with titles and share details for each page
  scripts           create-admin, seed and mandate (updates an older database)
  test              API tests
frontend/
  src/site          Public pages
  src/admin         The CMS
  src/components    Shared parts, including the woven cloth
  src/effects       Interactive artwork
  src/fonts         The fonts that can be chosen in the CMS
  src/lib           API client, settings, theme and types
  public/images     Supplied artwork, and the versions made from it
  scripts           build-images.mjs, which makes those versions
supabase/
  migrations        Tables, constraints and access rules
  schema.sql        The migrations in one file, made by npm run db:schema
  config.jsonc      Settings for the Supabase CLI
e2e/                Browser tests
.github/workflows/  Tests every push to main, then asks Render to deploy
docs/               The documents below
```

## Documents

- [Technical documentation](docs/TECHNICAL.md): how it is built, security, and known limits
- [CMS guide](docs/CMS-GUIDE.md): for the people who run the site
- [Deployment guide](docs/DEPLOYMENT.md): putting it online, and updating
- [Five-minute demonstration](docs/DEMO.md): a script that shows a live change to content and to the look of the site
- [Third-party assets and tools](docs/ASSETS.md): fonts, libraries, images, services and AI tools
- [API reference](docs/API.md)
