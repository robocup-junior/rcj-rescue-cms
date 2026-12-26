# RoboCupJunior Rescue CMS

RoboCupJunior Rescue CMS helps organizers register teams, design field maps, schedule runs,
record scores and signatures, publish rankings, and review team documents. It grew out of the
[original Rescue Scoring System](https://github.com/TechnoX/rcj-rescue-scoring).

[Public demo](https://osaka.rcj.cloud/home) · [Setup](#usage) · [Screenshots](#screenshots) · [Competitions](#competitions)

## Supported rules

| Rules in this checkout | Leagues |
| --- | --- |
| `2026` | Rescue Line, Rescue Maze, Rescue Simulation (Erebus) |
| `2026E` | Rescue Line Entry, Rescue Maze Entry |

## Usage

### Docker Compose

From this checkout, review `process.env` and set `dUsername` and `dPassword` for the initial
administrator before starting. Keep deployment credentials out of Git.

```sh
docker compose -f docker-compose.yml up -d --build
```

Open [the local CMS](http://localhost:3000) and sign in with the administrator account you configured.
This runs the app with MongoDB and Redis. Compose sets the database and Redis connection settings.
MongoDB and Redis have named volumes. Set up persistent volumes for app files such as uploads and
edited mail templates before storing competition data. [Docker storage setup](./BUILD.md#docker-image)

After changing `process.env`, apply the new settings with
`docker compose -f docker-compose.yml up -d --force-recreate app`.

### Published Docker images

The release workflow builds images for `linux/amd64` and `linux/arm64`. Choose a published tag
for a prebuilt installation. [Docker Hub tags](https://hub.docker.com/r/ryorobo/rcj-cms/tags) ·
[Docker setup helper](https://github.com/robocup-junior/rcj-cms-docker-helper)

### Local development

Install Node.js 24, npm, Git, MongoDB, and Redis. Start MongoDB and Redis, and configure
`DB_CONNECT_STR`, `REDIS_HOST`, `REDIS_PORT`, and `WEB_HOSTPORT` in `process.env`. Then run the
following from the repository root.

```sh
npm ci --ignore-scripts
npm run bower:install
npm run build
npm start
```

Open `http://localhost:<WEB_HOSTPORT>`. Use `npm run dev` for automatic rebuilds and restarts
during development. [Build and deployment guide](./BUILD.md) · [Contributing guide](./CONTRIBUTING.md)

### Email

For SMTP delivery, set `MAIL_SMTP`, `MAIL_PORT`, and `MAIL_FROM` in `process.env`.
Set both `MAIL_USER` and `MAIL_PASS` if the server requires authentication. Use `MAIL_SENDER`
to customize the sender name.

For Docker development, `docker compose up --build` loads the development override and starts
Mailpit. Leave `MAIL_SMTP` unset to route messages to Mailpit and view them at
[localhost:8025](http://localhost:8025). For local development without Docker, run Mailpit locally
and use the following settings. [Mailpit documentation](https://mailpit.axllent.org/)

```dotenv
MAIL_SMTP=localhost
MAIL_PORT=1025
MAIL_FROM=cms@localhost
MAIL_WEB_UI=http://localhost:8025
```

## Screenshots

These screenshots show the English interface in v26.3.0 with sample competition data.

| Home | Sign-in |
| --- | --- |
| ![Home page with a sample competition](./docs/screenshots/home.png) | ![Sign-in page](./docs/screenshots/login.png) |

| Rescue Line run list | Rescue Line judging |
| --- | --- |
| ![Rescue Line schedule and run status](./docs/screenshots/line-runs.png) | ![Rescue Line course and judging controls](./docs/screenshots/line-judging.png) |

| Rescue Line victim rescue | Rescue Line signatures |
| --- | --- |
| ![Rescue Line victim and evacuation zone selection](./docs/screenshots/line-rescue.png) | ![Rescue Line run review and signature form](./docs/screenshots/line-signature.png) |

| Rescue Maze judging |
| --- |
| ![Rescue Maze course with color-ring cognitive targets on the walls](./docs/screenshots/maze-judging.png) |

| Rescue Maze cognitive target scoring |
| --- |
| ![Harmed cognitive target with two rescue kits recorded in the judging panel](./docs/screenshots/maze-cognitive-target.png) |

## Project history

- **v26.3.0 in this checkout** — Moved the server, browser code, and tests to TypeScript. The Docker build packages the compiled app and serves minified browser assets with content hashes. [TypeScript migration record](./TYPESCRIPT_MIGRATION.md)
- 2026-11 — Made judge timers survive page reloads, improved tablet layouts, and added Safari 12 compatibility coverage.
- 2026-10 — Redesigned judging screens, added a mail editor with per-recipient previews, and linked the standalone Erebus Editor 2026 from the CMS.
- 2026-02 — Prepared scoring rules and assets for the 2026 season, including the Entry leagues. [2026 season changes](https://github.com/robocup-junior/rcj-rescue-cms/commit/9afe809b6e4f7ddf768c14d3e2ac8963dd79dfc4)
- 2025-04-12 — Added support for the 2025 international, Rescue Line Entry, and Rescue Maze Entry rules.
- 2023-06-04 — Added support for the 2023 international rules.
- 2022-10-09 — Added support for the 2023 Rescue Maze Entry rules.
- 2022-09-17 — Added support for the 2023 Rescue Line Entry rules.
- 2021-10-02 — Added provisional support for the 2022 rules.
- 2021-03-07 — Added full support for the 2021 rules.
- 2020-11-28 — Integrated document submission and review and added team email.
- 2020-02-10 — Added support for the 2020 rules in version 20.
- 2019-07-17 — Added printable score sheets.
- 2019-03-19 — Added competition data backup and redesigned the home page.
- 2018-10-24 — Added support for the 2019 rules in version 19, which also supported the 2018 rules.

## Competitions

### 2026 rules

- [RoboCupJunior Japan Open 2026 Aichi](https://rcjjrescue.blogspot.com/2026/02/robocupjunior-japan-open-2026-aichi.html) (Entry leagues)
- [RoboCup 2026 Incheon](https://rescue.rcj.cloud/events/2026/RoboCup2026/results)
- [Aichi Institute of Technology Node Tournament 2026](https://www.ait.ac.jp/news/detail/0001118.php)
- [Tokai Block Tournament 2026](https://www.nagoyadenki.jp/news/detail/0000819.php)

### 2025 rules

- [RoboCupJunior Japan Open 2025 Nagoya](https://rcjjrescue.blogspot.com/2025/02/rcjj-japan-open-2025-rescue-details.html) (Entry leagues)
- [RoboCup 2025 Salvador](https://rescue.rcj.cloud/events/2025/RoboCup2025/)
- [RoboCup German Open 2026 Cologne](https://oldjunior.robocup.de/rescue/) (Rescue Line, Maze, and Simulation)
- [RoboCupJunior Japan Open 2026 Aichi](https://rcjjrescue.blogspot.com/2026/02/robocupjunior-japan-open-2026-aichi.html) (Rescue Line and Maze)

### 2024 rules

- RoboCup Junior Japan Open 2024 Nagoya
- RoboCup 2024 Eindhoven
- [RoboCupJunior Japan Open 2025 Nagoya](https://rcjjrescue.blogspot.com/2025/02/rcjj-japan-open-2025-rescue-details.html) (Rescue Line and Maze)

### 2023 rules

- RoboCup Junior 2023 Tokai
- RoboCup Junior 2023 Kansai
- RoboCup Junior 2023 Kanto
- RoboCup Junior 2023 Hiroshima
- RoboCup Junior Japan Open 2023 Nagoya
- Torneo Mexicano de Robótica 2023 (Mexican national competition)
- RoboCup 2023 Bordeaux, France

### 2022 rules

- RoboCup 2022 Bangkok, Thailand

### 2021 rules

- RoboCup Junior 2021 Tokai
- RoboCupJunior Japan 2021 Online
- RoboCup 2021 Worldwide

### 2019 rules

- RoboCup Junior 2019 Tokai
- RoboCup Junior 2019 Saitama
- RoboCup Junior 2019 Hiroshima
- RoboCup Junior 2019 Osaka-Central
- RoboCup Junior 2019 Kansai
- RoboCup Junior 2019 Kanto
- RoboCup Junior Japan Open 2019 Wakayama
- RoboCup 2019 Sydney, Australia
- RoboCup Junior 2020 Osaka-Central
- RoboCup Junior 2020 Kansai

### 2018 rules

- RoboCup 2018 Montreal, Canada
- Kansai Summer Open Competition 2018

### 2017 rules

- RoboCup 2017 Nagoya, Japan
- NEST Robocon 2017
- RoboCup Junior 2018 North-Saitama
- RoboCup Junior 2018 South-Saitama
- RoboCup Junior 2018 Chiba
- RoboCup Junior 2018 Hiroshima-node
- RoboCup Junior 2018 Osaka-Central
- RoboCup Junior 2018 Saitama
- RoboCup Junior 2018 Kanto
- RoboCup Junior 2018 Hiroshima
- RoboCup Junior 2018 Kansai
- RoboCup Junior Japan Open 2018 Wakayama

### 2016 rules

- Swedish national competitions
- RoboCup Junior 2017 Kanto
- RoboCup Junior Japan Open 2017 Gifu-Nakatsugawa

## Sound credits

- [MusMus](https://musmus.main.jp/)
- [Maou Damashii](https://maou.audio/)
