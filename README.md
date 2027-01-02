# Shameem Muhammed, portfolio

A personal portfolio: a one-page site with seven project case pages, awards, a visitor ticket that can be torn off and downloaded, a terminal that turns that ticket into a pixel drawing, a terminal build scoper, a four-step contact form, and a private admin page for visitor figures and leads.

Built with Next.js, React, TypeScript, Tailwind CSS, Postgres (Neon) and one Python function.

## Run it

You need Node.js 24 and Python 3.8 or newer.

```
npm install
npm run dev
```

The site is at http://localhost:3017. The command starts Next.js and the Python drawing server (port 5317) together. For a production run:

```
npm run build
npm start
```

With no environment variables set, visits and messages are kept in `.data/`, which is not committed.

## Environment variables

Set these on Vercel:

- `DATABASE_URL`: Neon connection string. Without it, visits are not counted on Vercel; locally, data stays in `.data/`.
- `ADMIN_SECRET`: password for `/admin`, at least 16 characters. Without it the page does not exist.
- `NEXT_PUBLIC_EMAILJS_SERVICE_ID`, `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`, `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY`: EmailJS values. They are public, and are read at build time.

Optional overrides:

- `VISITOR_SALT`: salt for hashing visitor addresses. When empty it is derived from `ADMIN_SECRET`, so on Vercel one of the two is needed for tickets and the contact form.
- `NEXT_PUBLIC_SITE_URL`: public address, used for canonical and share links.

Changes take effect on the next deploy.

## Messages

The terminal scoper and the four-step form save a copy through `POST /api/contact`, then send the email from the browser with EmailJS. Saved copies are listed on `/admin`.

The EmailJS template receives `from_name`, `from_email`, `project_type`, `scope_summary` and `message`. Set its recipient in EmailJS and use `{{from_email}}` as Reply To.

## Database

Apply `db/schema.sql` to the database before the first deploy. It is safe to run again.

## Checks

```
npm run typecheck
npm test
```

## Folders

- `app/`: pages and API routes
- `components/`: one folder for each section, plus `ui`, `brand` and `reactbits`
- `lib/`: project and award data, shared types; `lib/server/` is server only
- `api/pixel_art.py`: the drawing function
- `db/`: database schema
- `scripts/local.mjs`: runs the site and the drawing server together
- `tests/`: tests
- `public/`: images and the resume

## Credits

Some interface components come from [React Bits](https://github.com/DavidHDev/react-bits) by David Haz, used under the MIT License with the Commons Clause. The full text is in `components/reactbits/LICENSE.md`.
