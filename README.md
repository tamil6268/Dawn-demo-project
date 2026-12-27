# Firstlight

Traceability for small-batch propulsion hardware. One serial number joins the design, the build, the tests and the suppliers.

An independent portfolio project made for a business systems role. Not affiliated with Dawn Aerospace or NASA. All units, people, suppliers and results are invented.

## What you can do in it

1. **Build floor** (`/floor`): see which units are stopped, for how long, and what decision they wait on.
2. **Lot trace** (`/lots/NB-2291`): find every unit that contains a flagged part, including two in orbit. Hold the lot and it stops the floor units and drafts customer notices.
3. **Bench** (`/bench/0147`): sign build steps one at a time. Turn off the network and keep going; readings wait in IndexedDB and send themselves later.
4. **Problems** (`/problems`): an out-of-limit reading or a failed test stops the unit until an engineer decides.
5. **Data pack** (`/units/0147/pack`): the customer record, with whatever is missing named. Print it or download JSON.

6. **Ready to fly** (`/turnaround`): the time between a landing and the next flight. Sign checks by area (offline too), let an engineer close problems, plan part changes, then have an engineer and a flight lead sign the Go. Record the landing and the next turnaround starts.

The home page (`/`) is written for the leaders of Dawn Aerospace: sourced facts, three working ideas and a **simulated** sensor replay. Fill in `lib/me.ts` to add a section about yourself.

English is at `/`, te reo Māori at `/mi`. **The Māori text is a draft and needs a fluent speaker's review.**

The **Control room** adds a live Earth with simulated orbits, charts counted from the records, and a 3D unit whose parts link to their lots. Earth images: NASA Blue Marble and Black Marble.

The **Ready to fly** page replays the last flight on a 3D spaceplane over a real Landsat picture (NASA and USGS). The vehicle, track and readings are simulated.

## Run it

Needs Node 22.

```
npm install
npm run dev
```

With no `DATABASE_URL`, it uses an embedded Postgres (PGlite) in memory, and the sample data returns on every restart. Set `DATABASE_URL` to use a real Postgres. Tables and sample data are created on first start.

The full stack with Postgres, Prometheus, Loki and Grafana:

```
docker compose up --build
```

App on http://localhost:3000, Grafana on http://localhost:3001 (user `admin`, password `local-only` unless you set `GRAFANA_PASSWORD`).

## Deploy to Vercel

1. Import the GitHub repository in Vercel. No build settings need changing.
2. Add a Postgres database (Neon, from the Vercel Marketplace) and make sure `DATABASE_URL` is set. Use the pooled address.
3. Set `NEXT_PUBLIC_SITE_URL` to the final address, then redeploy.
4. To count visitors, open Analytics in the project and enable it, then redeploy. The counting script loads only on Vercel.

Do not skip step 2. Without a database, each Vercel server keeps its own memory, so a signature saved on one can be missing on the next.

## How it is put together

| Part | Choice | Why |
|---|---|---|
| Web | Next.js, React, TypeScript | Server-rendered pages, little JavaScript on the client |
| Data | PostgreSQL, plain SQL | The parts tree is a recursive query. One place per rule. |
| Offline | IndexedDB and a service worker | Each reading has an id made on the tablet, so sending it twice is harmless |
| AI | Read-only MCP server at `/api/mcp` | An assistant can look things up. A person signs. |
| Monitoring | `/api/metrics`, JSON logs | Prometheus, Grafana, Loki |
| Infrastructure | Docker Compose, Terraform, Ansible | The app runs on Vercel, monitoring on one small host |

Rules the server enforces, whatever the screen shows: steps go in order, the second signature needs a different person, only engineers close problems, and audit rows cannot be changed or deleted. For flights: no Go with an open check, an open problem or a part past its limit; the engineer and the flight lead are different people; a report of damage is always accepted and takes the Go back.

## Tests

```
npm test             # rules and database
npm run build
npm run e2e          # real Chrome: floor, record, offline, fly, flyoffline, phone, home
npm run lighthouse   # SITE=https://... checks a live site
```

## Known limits

- There is no sign-in. You pick who is signing. A real deployment would use the company identity provider.
- Anyone who can open the site can change or restore the sample data.
- Sensors are simulated in `lib/signals.ts`. Nothing is connected to a device, and the sample problem F-12 is seeded, not detected.
- Refuelling is on the plan but is not recorded or checked. One vehicle only. No photos of damage, because anyone could upload to a public demo.
- The sample flight's clock starts at the first change, so it does not look out of date. After that it runs in real time.
- This is not flight safety software.
- The login, profile and log out are a sample of the interface. They change what the header shows on this device and protect nothing. No password is asked for or stored.
- Report drafts are templates, not a language model. `lib/drafts.ts` is the place to add one.
- On Vercel, the write counters in `/api/metrics` count per server. The figures read from the database are exact.

## Photos

All from NASA: [South Island](https://images.nasa.gov/details/iss072e424419), [engine test](https://images.nasa.gov/details/09-27-2023-HF-12%20_062) (cropped), [orbital sunrise](https://images.nasa.gov/details/iss065e013242). NASA does not endorse this project.
