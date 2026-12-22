# Piyush Singh — Personal Portfolio (`∞`)

> **Engineering at the edge of space and time.**  
> Portfolio of **Piyush Singh**, 3rd-year ECE student & researcher at **IIITDM Kurnool**, built around a black hole that is ray-traced live in the browser.

---

## Design: "Accretion" v2

Simple and bold: a black ground, big near-white type, ice blue for the interface and the black hole's gold
for the few words that deserve heat.

| Token | Hex | Use |
| --- | --- | --- |
| `void` | `#030304` | page background (true black) |
| `bone` | `#F4F3EF` | text |
| `blue` / `blue-soft` | `#8FB3FF` / `#C9DAFE` | links, hovers, labels, focus, corner ticks |
| `gold` | `#E3B062` | emphasised words, project categories |
| `sand` / `dust` | `#A9ABB1` / `#6C707A` | secondary text, small labels |

- **Type:** Archivo (variable weight + width) for headings, set heavy and slightly expanded; the name on
  the home page uses its widest, heaviest cut (`.font-name`). Manrope for reading (`.font-verse` for poems
  and quotes), IBM Plex Mono for small technical labels.
- **Surfaces:** hairline-bordered plates with corner ticks; light film grain over everything.

## Background films

The films are the **original files from `stock_video/`, copied byte-for-byte** into `public/video/`: no
re-encoding, no cropping, no colour change. They are always shown whole (`object-fit: contain`), with no
veil or grain on top. Each has a full-resolution `.jpg` poster (its first frame) of the same name.

| Where | File |
| --- | --- |
| Home hero (name in the middle) | `black_hole4.mp4` |
| Home "silicon" section, Missions | `chip.mp4` |
| CANVAS Lab (research) | `canvas_lab.mp4` |
| Event Horizon (about) | `black_hole3.mp4` |
| Constellations (skills) | `space2.mp4` |
| Thought Nebula (articles) | `nebula.mp4` |
| Stardust (poems) | `nebula2.mp4` |
| Trajectory (timeline) | `space_travelling.mp4` |
| Time Capsule (memories) | `worm_hole.mp4` |
| Achievements (certificates) | `18450ea1cd.mp4` |
| Beyond Orbit | `asteriod.mp4` |
| Transmission (contact) | `space.mp4` |

- `src/components/home/HomeHero.tsx`: the first screen. `src/components/gfx/VideoSky.tsx`: the fixed film
  behind each sector page (mapping is the `video` field in `src/lib/navigation.ts`); it plays untouched
  behind the page title and only fades to black once you scroll into the text.
  `src/components/gfx/FilmBand.tsx`: a 16:9 film section that loads only when it nears the screen.
- Only the current page's film is downloaded. **"Gfx Live / Lite"** in the header switches to the posters;
  Lite is chosen automatically for reduced-motion, data-saver and very low-memory devices.
- The originals total about 290 MB (largest `nebula2.mp4`, 57 MB). GitHub allows files up to 100 MB, but
  warns above 50 MB.
- The earlier WebGL ray tracer (`src/lib/gl/*`) is kept in the repo but no longer mounted.

## Sectors

00 Origin (`/`) · 01 Event Horizon (`/about`) · 02 Constellations (`/skills`) · 03 Missions (`/projects`) ·
04 CANVAS Lab (`/research`) · 05 Thought Nebula (`/articles`) · 06 Stardust (`/poems`) · 07 Trajectory
(`/timeline`) · 08 Time Capsule (`/memories`) · 09 Achievements (`/certificates`) · 10 Beyond Orbit
(`/beyond-orbit`) · 11 Transmission (`/contact`). The **Index** button opens a full-screen star chart of all of them;
the home page also has an orbital navigator where clicking a body "falls in" to that sector.

Community features (Supabase auth, comments, ratings, "Join the Mission" proposals, `/admin`) are unchanged.

---

## 🚀 Local Setup

1. **Install dependencies**
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your keys:
   ```bash
   cp .env.example .env.local
   ```

3. **Set up Supabase (optional for local UI preview, required for auth/comments/ratings)**
   - Create a project at [supabase.com](https://supabase.com).
   - Open the **SQL Editor** and run `supabase/schema.sql`.
   - Replace `'piyush@example.com'` inside `public.is_admin()` with your admin email.
   - In **Authentication → Providers**, enable **Email** and **Google** (add your Site URL & Redirect URLs).

4. **Run the development server**
   ```bash
   npm run dev
   ```

---

## 📝 Adding Content Without Touching Code

All content lives in `/content` as Markdown/MDX files. Each folder includes a `_template.md` / `_template.mdx` file:

- `content/projects/` — Missions
- `content/articles/` — Thought Nebula posts (supports ` ```mermaid ` blocks)
- `content/poems/` — Stardust poems
- `content/memories/` — Time Capsule snapshots
- `content/certificates/` — Achievements
- `content/timeline/` — Trajectory milestones
- `content/research/` — CANVAS Lab (research) entries

Replace placeholder images in `public/images/` and your resume at `public/Piyush_Singh_Resume.pdf`.

---

## 🌐 Deploying to GitHub Pages

This project is configured for **Next.js Static Export** (`output: "export"` in `next.config.ts`) and ships with `.github/workflows/deploy.yml`.

1. Push this repository to GitHub on the `main` branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In **Settings → Secrets and variables → Actions**:
   - Add **Secrets**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_ADMIN_EMAIL`, `NEXT_PUBLIC_FORMSPREE_ENDPOINT`.
   - Add **Variables**: `NEXT_PUBLIC_SITE_URL` (e.g. `https://<username>.github.io/<repo>`) and `NEXT_PUBLIC_BASE_PATH` (set to `/<repo>` if not using a custom domain or root `username.github.io` repo).
4. Every push to `main` builds `./out` and deploys automatically.
