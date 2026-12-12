# SmartGridTwin.com

`/studi/` is the engineering study catalog. It includes EV scheduling, an Arunika distribution connection, solar, wind, microhydro, two outage studies, and load sensitivity. `/workspace/` opens the Arunika project launcher and study catalog. `/metodologi/` documents the models, limits, and independent numerical reference. `/belajar/` links to the existing missions and guides.

Arunika projects are stored locally in the browser. Duplicate the template, save model revisions, and use the same revision for normal operation, a one-asset outage, or load sensitivity. Export a project JSON to reopen it as a copy, and export a run JSON or CSV to share results. Profile CSV uses `timestamp,load_id,p_kw,q_kvar`, with an explicit ISO 8601 offset and 96 quarter-hour intervals per load. When demand changes, start a new comparison basis. A design comparison requires equivalent profiles, horizon, and acceptance criteria.

In the project editor, open **Rencana uji dan review P2** to version acceptance criteria, screen all in-scope branches one at a time, and compare local voltage/current observations with simulation. Import a review JSON from the workspace launcher to inspect its captured results and provenance. Replaying a package makes a new run. Observation CSV uses `timestamp,asset_id,metric,value,unit`; timestamps must match the 15-minute grid. See the [methodology](https://smartgridtwin.com/metodologi/#review-arunika) and the [P2 acceptance checklist](ARUNIKA_P2_CHECKLIST.md).

SmartGridTwin.com hosts a 3D grid simulator at `/play/` and its illustrated guide at `/tutorial/`. The original EV and battery microgrid simulator is available at `/microgrid/`. Existing microgrid checkpoints are stored per browser origin and can be reopened at the new route.

`/solar-lab/` is a separate 24-hour residential off-grid mission with a fixed solar and battery system and direct TV load control. Its illustrated guide is at `/solar-lab/tutorial/`. See [the Solar Lab checklist](SOLAR_LAB_CHECKLIST.md) for scope and phased development.

`/wind-lab/` is a 24-hour coastal outpost mission with a vertical-axis wind turbine, a battery, and pump scheduling. Its illustrated guide is at `/wind-lab/tutorial/`. See [the Wind Lab checklist](WIND_LAB_CHECKLIST.md) for the mission calibration and acceptance criteria.

`/micro-hydro-lab/` is a 24-hour run-of-river mission. Operate a hydropower intake and balance village electricity demand with the river flow target. See [the Micro Hydro Lab checklist](MICRO_HYDRO_LAB_CHECKLIST.md) for the operating schedule and calibration.

## Build and deploy

Install dependencies with `npm ci`, then run `npm test` and `npm run build`. The build bundles the energy labs and the original microgrid simulator, which uses the pinned Common Engine, then packages the rest of the site as static files. Set `SMARTGRID_RELEASE_SHA` to the full commit hash for a release build.

Production deploys use the tested `dist` artifact for a `main` commit. Upload that artifact to the `smartgridtwin-com` Cloudflare Pages project. Check `/release.json` for the deployed commit and the Common Engine version bundled with the microgrid simulator.

## Local preview and tests

- Run `npm run qa` to serve the built site on loopback.
- Run `npm run test:analytics` after building to check the four homepage play links against a local copy of the site with a simulated Google tag.
- Run `npm run test:engineering` after building. By default it verifies `dist/` through browser request routing. Set `SMARTGRID_ENGINEERING_URL` to verify an HTTP preview or production site. Set `SMARTGRID_QA_EVIDENCE` to save responsive screenshots, CSV/JSON files, and the browser report.
- Run `npm run test:workspace` after building. It exercises the locked Arunika demand, old evidence migration, project editing, CSV import, saved studies, export/restore, and concurrent tab edits. It uses the same browser and evidence settings as `test:engineering`.
- Run `npm run test:review` after building to verify the review workflow, acceptance rules, N-1 case results, observation coverage, and archive opening in a clean profile. It uses the same browser and evidence settings as `test:engineering`. Set `SMARTGRID_P2_P1_FIXTURE` to a captured P1 project JSON to verify migration of production evidence.
- Run `node --test tests/simulation.test.mjs` to check the new grid simulation without installing dependencies.
- The microgrid build requires access to `@andiwijaya/common-engine@0.3.0` on GitHub Packages. Private CI uses a read-only package token.
- Run `npm run test:browser` to check the microgrid, with `SMARTGRID_QA_PLAYWRIGHT` pointing to an installed Playwright module if needed. `SMARTGRID_QA_URL` and `SMARTGRID_SMOKE_URL` select a preview or production origin. A named loopback QA session starts at `/microgrid/?qa-session=smartgrid-local`.

## Reproduce the OpenDSS reference

Install `OpenDSSDirect.py==0.9.4` in a Python virtual environment and run `python engineering/validation/generate-opendss.py`. The script reads the versioned input and writes `engineering/validation/opendss-reference.json`. Run `npm test` to compare the web solver with the reference and the hand-calculated two-bus case. The benchmark covers balanced steady-state scenarios. Field calibration status is documented in the public methodology.

## Structure

- `index.html` and `home.css` — simulator landing page
- `play/` — 3D grid simulator and microgrid source modules
- `engineering/` — study models, public page generation, evidence format, and OpenDSS reference
- `microgrid/` — original EV and battery simulator template
- `tutorial/` — illustrated simulator guide
- `article.html` and `styles.css` — field guide
- `CHECKLIST.md` — scope and verification status

## Arunika P2.1 / P3

### Arunika P3.1 / P4

Open `/workspace/usulan/` to edit combined projects. Fragments `#A` through `#F`, `#C-F1-15`, `#gabungan`, `#lab` and `#laporan` open synthetic examples. The local revision and result stores are separate from earlier P1–P3 stores. Saving or promoting creates a new revision. Export a JSON snapshot before moving devices, then open all parts together on the target device. A replay has a new run ID. A local declaration or planning result does not certify field readiness.

Follow [the P4 runbook](ARUNIKA_P4_GOAL.md), [test matrix](ARUNIKA_P4_CHECKLIST.md) and [acceptance criteria](ARUNIKA_P4_IMPLEMENTATION_PLAN.md). With Node 22.12+ and installed dependencies, set `SMARTGRID_RELEASE_SHA` to the full application commit. Run `npm test`, `npm run build` and `node tools/verify-arunika-p4.mjs manifest dist <sha>`. Keep the localhost server from `npm run qa` open during browser QA. In the test shell set `SMARTGRID_ENGINEERING_URL`, `SMARTGRID_QA_PLAYWRIGHT`, `SMARTGRID_QA_CHROMIUM`, `SMARTGRID_QA_EVIDENCE` and `SMARTGRID_P3_FIXTURE_DIR` (P3 planning/1 capacity-load.json, cancelled.json and C-F1.json). Use `npm run test:arunika-p4` for local tests or `npm run test:arunika-p4 -- --smoke` on the canonical origin. Suite and index validation use the directory layout and commands in the runbook.

The frozen reference data are in `engineering/validation/`. Run `python engineering/validation/regenerate-p4.py` with OpenDSSDirect.py 0.9.4 and DSS C-API 0.14.5 to verify all 14 additional balanced cases independently. The input contains only synthetic line parameters. The 10 peak cases compare branch loading to 0.0001 percentage points. The additional reverse-flow and three independent standby networks use the same loading tolerance and 0.06 A. A numeric tolerance in a test never changes the 100% design threshold.

### Historical studies

Use /workspace/ for local revisions and mandatory review. Open /workspace/perencanaan/ for the A/B/C example, restoration, time-series N-1 and discrete load, PV and EV studies. The example uses 96 quarter-hour intervals and independent standby supply to the critical group. Planning snapshots and immutable design copies stay on the current device. Export JSON to move them. Historical P2 projects require an explicit baseline. A missing or partial energy window has a null total.

Run `npm test`, `npm run build`, and `npm run qa`. In another shell set `SMARTGRID_ENGINEERING_URL` to the preview origin, e.g. http://127.0.0.1:4192. Run `npm run test:home` and `npm run test:arunika-p3` with the same Playwright and evidence settings as test:review. For migration coverage set `SMARTGRID_P2_FIXTURE` to a synthetic project/2 JSON and `SMARTGRID_REVIEW_FIXTURE` to its original review/1 JSON. Set `SMARTGRID_P2_P1_FIXTURE` to the archived P1 project for test:review. Use a separate evidence directory per suite. On the canonical production origin add `-- --smoke` to the two new browser commands. They use direct HTTP and clean browser profiles. See [runbook](ARUNIKA_P3_GOAL.md) and [checklist](ARUNIKA_P3_CHECKLIST.md).
