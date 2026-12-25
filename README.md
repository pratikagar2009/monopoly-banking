# Banker's Table

A banking system for **any** physical Monopoly board. One person opens the **banker's table**
on a laptop; everyone else opens their **wallet** on a phone. The bank vault and every note that
moves between players live in Postgres and sync to every screen the moment they change.

**It is only a bank.** It holds the money, moves it, and remembers where it went. What a payment was
*for* is a free-text note ("rent on Mumbai"), which works on any board in any language.

- Money, starting cash and the GO payout are set **per table**, so one server banks for a classic
  board, a Here & Now board in millions and a Junior board in ones.
- Defaults live in one data file: [`backend/src/main/resources/money/standard.json`](backend/src/main/resources/money/standard.json)

```
monopoly-banking/
├── backend/     Java 21 · Spring Boot · Postgres · Flyway · STOMP websockets
├── frontend/    React 18 · TypeScript · Vite
├── scripts/     db.sh starts Postgres · abuse_check.py attacks a running server · smoke.sh tests the image
└── docker-compose.yml
```

---

## 1. What you need

| Tool | Version | Check |
|---|---|---|
| Java | 21 or newer | `java -version` |
| Node | 18 or newer | `node -v` |
| Postgres | 14 or newer | `psql --version` |

Maven is **not** required — `backend/mvnw` downloads it the first time you build.

### Getting Postgres (pick one)

**A. Docker Desktop** — open the app once (it installs the `docker` command the first time it
runs), leave it running, and `npm run db:up` brings Postgres up from `docker-compose.yml`.
Nothing else to install, and `npm run db:reset` gives you a clean database whenever you want one.

**B. Postgres.app** — if you'd rather not keep Docker running.
1. Download from <https://postgresapp.com>, drag it to Applications, open it, click **Initialize**.
2. That's it — `scripts/db.sh` finds its tools automatically.

**C. Homebrew**
```bash
brew install postgresql@16 && brew services start postgresql@16
```

---

## 2. Run it

```bash
npm install
```

```bash
npm run db:up
```

Creates the `monopoly_banking` database and the `monopoly` user (Docker or local, whichever you have).

```bash
npm run dev
```

That starts both halves together:

| | URL | |
|---|---|---|
| API | http://localhost:8080 | Spring Boot; Flyway builds the schema, the money file sets the defaults |
| App | http://localhost:5173 | Vite dev server, proxying `/api` and `/ws` to the API |

Open **http://localhost:5173**. There is no Google client ID configured yet, so use
**dev sign-in**: type a name and you're in.

### If a port is already taken

Another project may already hold 5432 or 8080. Nothing needs changing in the code — three
environment variables move this one out of the way:

```bash
DB_PORT=5433 SERVER_PORT=8081 DB_URL=jdbc:postgresql://localhost:5433/monopoly_banking VITE_API_TARGET=http://localhost:8081 npm run dev
```

Run `npm run db:up` with the same `DB_PORT` so the container and the API agree. `lsof -nP -iTCP:5432 -sTCP:LISTEN`
names whatever is holding a port.

### Play a full game on one machine

1. Sign in as *Ananya* → **Start a table** → you're the banker. The four-character room code is at the top.
2. Open a **private/incognito window** (or another browser) → sign in as *Rohit* → **Join a table** → type the code.
3. Repeat for as many players as you like.
4. On the banker's screen: every player has a column with their balance and three buttons —
   **GO** pays the GO amount, **Pay** sends them money from the bank, **Charge** takes money off them
   (with a note saying what for). Any ledger row can be undone.
5. On a player's screen: **Pay someone** → pick a player, scan their QR, or type their four-character pay code → amount → send.

Both screens update instantly; nothing needs refreshing.

### Play with real phones on your Wi-Fi

`npm run dev` prints a Network URL like `http://192.168.1.105:5173`. Everyone on the same
Wi-Fi opens that — only the web port needs to be reachable, since the browser talks to the API
and the websocket through the Vite proxy on that same port.

- **Live updates need the phone's origin trusted.** The websocket handshake is checked against
  `app.cors-origins`, whose default already covers `192.168.*.*`, `10.*.*.*` and `172.*.*.*`, so
  home and office Wi-Fi work as-is. On an unusual network, or to lock it down, set it yourself:
  `CORS_ORIGINS="http://localhost:5173,http://<your-ip>:5173" npm run dev`. If the header on a
  phone reads `○ offline` while the balances still load, this is why.
- **QR scanning needs `https` or `localhost`,** so over plain Wi-Fi phone cameras stay shut —
  players type the four-character pay code instead, shown right under the QR.
- If a phone can't load the page at all: check both devices are on the same network (not a
  guest SSID), and allow incoming connections for `node` if the macOS firewall is on.

---

## 3. Opening it in an editor

The repo is a monorepo: the Java service and the React app sit side by side. You can work on both
from one editor, or split them — the two halves only talk over HTTP.

### Cursor / VS Code

```bash
cursor .
```

Open the repo root and you have everything. Run the app from the built-in terminal
(`` Ctrl+` ``) with `npm run dev`, or start the halves in two terminals with `npm run dev:api`
and `npm run dev:web`.

Worth installing from the Extensions panel:

| Extension | For |
|---|---|
| **Extension Pack for Java** (Microsoft) | Java completion, go-to-definition, running `BankersTableApplication` |
| **ESLint** / **Prettier** | the TypeScript side |

The Java extension pack reads `backend/pom.xml` on its own — give it a minute on first open while
it resolves dependencies.

### IntelliJ IDEA

**File → Open →** select **`backend/pom.xml`** and choose **Open as Project**. IntelliJ imports the
Maven project with its own bundled Maven, so you don't need `mvn` installed.

1. **File → Project Structure → Project SDK** → pick your JDK 22 (`/Library/Java/JavaVirtualMachines/jdk-22.jdk`).
   The build targets language level 21, which that JDK compiles happily.
2. Wait for the Maven import to finish (progress bar, bottom right).
3. Open `src/main/java/com/bankerstable/BankersTableApplication.java` and click the green ▶ next to
   `main`. That is the whole backend.
4. Environment variables (`GOOGLE_CLIENT_ID`, `DB_URL`, …) go in **Run → Edit Configurations →
   Environment variables**. The defaults in `application.yml` already match `npm run db:up`, so you
   normally need none.

Start the database first (`npm run db:up`) and the frontend separately (`npm run dev:web`) — IntelliJ
only needs to own the Java half.

> **Community Edition:** CE has no Spring Boot tooling and no TypeScript/React support — those are
> Ultimate features. Running the app still works exactly as above (it's a plain `main` method), but
> keep the frontend in Cursor rather than fighting CE over `.tsx` files.

---

## 4. Switching on Google sign-in

1. <https://console.cloud.google.com/apis/credentials> → **Create credentials → OAuth client ID → Web application**.
2. Under *Authorised JavaScript origins* add `http://localhost:5173` (and your LAN URL if you use one).
3. Copy the client ID into **both** places:

```bash
echo "VITE_GOOGLE_CLIENT_ID=<your-client-id>" > frontend/.env
export GOOGLE_CLIENT_ID=<your-client-id>   # before npm run dev
```

The backend verifies the ID token's signature against Google's public keys, then issues its own
JWT for the session. Turn the local shortcut off in production with `DEV_LOGIN_ENABLED=false`.

---

## 5. Changing the money

Each table carries its own currency, copied onto the game row when it is created. The banker sets
it under **Money setup** when starting a table, and the three presets cover the boards most people
own:

| Preset | Starting cash | Bank float | Passing GO |
|---|---|---|---|
| Classic | 1,500 | 15,140 | 200 |
| Here & Now | 2,000,000 | 20,580,000 | 200,000 |
| Junior | 31 | 300 | 2 |

Everything is editable underneath, including the symbol — type `$`, `M` or anything else and every
amount on every screen uses it. With `₹`, amounts group in lakhs and crores (₹20,00,000), and a
board whose GO pays 20,000 or more gets its notes in thousands and lakhs. Quick-pay amounts follow the GO payout automatically, so a board
in millions gets sensible buttons without any configuration.

The server-wide defaults for a brand-new table come from one file:

```
backend/src/main/resources/money/standard.json
```

```jsonc
{
  "symbol": "₹",            // what every amount is prefixed with
  "startingCash": 1500,     // dealt to each player when they sit down
  "passGo": 200,
  "denominations": [ { "value": 500, "count": 16, "paper": "#B9BDB2", "ink": "#38443F", "short": "500" } ]
}
```

The bank's opening float is the sum of `value × count` across the notes, so the box always adds up
(the classic set is 15,140). To use a different one, copy the file and point the server at it:

```bash
MONEY_FILE=file:/absolute/path/to/my-money.json npm run dev
```

Changing this file never rewrites a table that is already being played — it only changes what the
next new table starts with.

---

## 6. How it looks, and who can use it

A quiet near-black interface in the style of [React Bits](https://reactbits.dev), where the rupee
notes are the only strong colour. Six of its components (`Aurora`, `ClickSpark`, `Counter`,
`GlareHover`, `ShinyText`, `SpotlightCard`) live unmodified in `frontend/src/reactbits/` with their
license: free to use inside an app, not to resell or repackage.

**The money.** Balances are shown as notes and coins, the way the e₹ (Digital Rupee) apps do it.
To pay, swipe notes up or tap them, or switch to the keypad. The server still stores one number per
player; the notes are a view of it, so nobody ever needs change.

The artwork (`frontend/src/components/BankNote.tsx`, `motifs.tsx`) follows the colours, monuments
and layout of current Indian notes. It is deliberately not a copy: no portrait, no state emblem, no
RBI name or signature, and "FOR PLAY ONLY" on every note. Reproducing real currency too closely is
an offence in India, so please keep it that way.

**Accessibility.** `python3 scripts/contrast.py` checks the palette against WCAG 2.1 AA.

- Swiping is optional: every note is a real button that works by tap or keyboard.
- Skip link, landmarks, one `h1` per screen, 3px focus ring.
- Dialogs trap Tab, close on Escape and return focus to whatever opened them.
- Balances and the latest ledger entry are announced through polite live regions.
- Money in and out always prints a sign, so colour never carries meaning alone.
- `prefers-reduced-motion` and Windows high-contrast mode are both respected.

---

## 7. How it works

**Money moves in one place.** `GameService` locks the game row and checks the person asking is
allowed; `Ledger` checks the payer can afford it, updates both balances and writes the row. It is all
one database transaction. Then the new state is pushed to `/topic/game/{code}` over STOMP, so every
device redraws together.

**The ledger is append-only.** Undo doesn't delete anything: it writes a reversing entry and marks
the original as reversed, so the history always explains the balances.

**Who can do what.** The banker can move any money, pay or charge anyone, pay out the Free Parking
pot, undo anything and end the game. A player can only send money from their own wallet; GO money is the banker's to hand out.

**Scripts are kept out.** Everything below is checked by `scripts/abuse_check.py`.

| What | At once | Then per minute |
|---|---|---|
| Payments and other changes | 30 | 60 |
| Reading | 120 | 240 |
| Signing in | 20 | 20 |
| Starting a table | 10 | 1 every 2 minutes |
| Room codes that don't exist | 10 | 10 |
| Opening a live connection | 60 | 120 |

- Over the limit is a `429` with `Retry-After`. Limits are per account once signed in, per address before.
- They are held in memory, so they reset on restart and are per server. That suits the single instance
  this deploys to; running several would need a shared store such as Redis.
- Behind a proxy, `CLIENT_IP_HEADER` names the header it *overwrites* with the caller's address
  (`CF-Connecting-IP` in production). `X-Forwarded-For` is not used for limits, because callers can fake it.
- Live updates need a sign-in and a seat at that table, and clients can listen but never send.
- Amounts, names and request sizes are capped, and server errors never reveal their details.

**Nothing dead-ends.** Every failure state — a table that won't open, a server that isn't
answering, an unknown URL, an unexpected crash — renders a page with a way out. Requests carry a
12-second deadline so a silent server surfaces as an error with a retry button rather than a
spinner that never stops.

### API

| Method | Path | |
|---|---|---|
| `GET` | `/api/money` | the money this server deals in: symbol, amounts, notes |
| `POST` | `/api/auth/google` · `/api/auth/dev` | sign in, returns a JWT |
| `POST` | `/api/games` · `/api/games/join` | start / join a table |
| `GET` | `/api/games/{code}` | full game state |
| `POST` | `/api/games/{code}/transfers` | move money (`from`/`to` = player id, pay code, `BANK`, or `FREE_PARKING`) |
| `POST` | `/api/games/{code}/free-parking/{id}` | pay the pot out to a player |
| `POST` | `/api/games/{code}/players/{id}/pass-go` · `/bankrupt` | table admin |
| `POST` | `/api/games/{code}/transactions/{id}/undo` · `/api/games/{code}/end` | banker only |

### Schema

`app_user` · `game` · `player` · `txn` — created by Flyway from
`backend/src/main/resources/db/migration`.

`V4__banking_schema.sql` is the whole schema. It replaced the migrations before it, so it only creates
what is missing: an existing database keeps all its data. Add new changes as `V5__…`, never by editing it.

---

## 8. Commands

```bash
npm run dev          # API + web together
npm run dev:api      # just the Java service
npm run dev:web      # just the React app
npm run build        # jar + production bundle
npm test             # the bank's rules and the rate limiter (no database needed)
npm run check:abuse  # attack the server on :8080 the way a script would (needs dev sign-in on)
npm run db:up        # start Postgres and create the database
npm run db:reset     # wipe it and rebuild from migrations
```

---

## 9. If something won't start

| Symptom | Fix |
|---|---|
| `docker: command not found` | Docker Desktop is installed but has never been opened — launch it once, it installs the CLI |
| `Bind for 0.0.0.0:5432 failed: port is already allocated` | Another project holds the port — see [If a port is already taken](#if-a-port-is-already-taken) |
| `Found more than one migration with version N` | A renamed migration is still in `backend/target` — `rm -rf backend/target/classes/db/migration` |
| `Validate failed: Migrations have failed validation` | An old database remembers a migration whose file is gone; `ignore-migration-patterns` in `application.yml` covers the known case, otherwise `npm run db:reset` |
| `Connection to localhost:5432 refused` | Postgres isn't running — `npm run db:up` |
| `password authentication failed` | `npm run db:reset`, or set `DB_USER`/`DB_PASSWORD` to match your server |
| `Port 8080 already in use` | `SERVER_PORT=8081 npm run dev:api` and set `VITE_API_TARGET=http://localhost:8081` |
| Web loads but every call fails | The API isn't up yet — first boot downloads Maven and dependencies |
| Google button missing | No `GOOGLE_CLIENT_ID` on the server; dev sign-in still works |
| Camera won't open for QR | Not `https`/`localhost` — type the four-character pay code instead |
| Balances stop updating live | Websocket dropped; the header shows `○ offline` and reconnects on its own — a refresh always re-reads the truth |

---

## 10. Deploy (Render + Neon, free)

The Docker image holds the API and the web app, served from one address. `render.yaml` describes the
service, and Render deploys `main` each time CI passes.

1. **Database.** On <https://neon.com> create a project with **Postgres 16** in **Singapore**. Open
   *Connect*, turn **connection pooling off**, and note the host, database, user and password.
2. **Google sign-in.** On <https://console.cloud.google.com/apis/credentials> create an OAuth client ID
   of type *Web application* and copy it. Local name-only sign-in is off in production, so this is the
   only way in.
3. **App.** On <https://dashboard.render.com> choose **New → Blueprint**, pick this repository and fill in:

   | Variable | Value |
   |---|---|
   | `DB_URL` | `jdbc:postgresql://<host>/<database>?sslmode=require` |
   | `DB_USER` | the Neon user |
   | `DB_PASSWORD` | the Neon password |
   | `GOOGLE_CLIENT_ID` | the client ID from step 2 |

   `JWT_SECRET` is generated for you.
4. **Connect the two.** Add the address Render gives you (`https://….onrender.com`, no trailing slash) to
   the client ID's *Authorised JavaScript origins*.

The free plan sleeps after 15 quiet minutes and takes about a minute to wake, so open the app shortly
before you play.

To check the production image on your own machine (needs Docker):

```bash
bash scripts/smoke.sh
```

---

Monopoly is a trademark of Hasbro. This is a personal, non-commercial banking companion for a
physical board, not a copy of the game.
