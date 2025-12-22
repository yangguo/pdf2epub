# Repository Guidelines

## Project Structure & Module Organization
- `app/` holds the Next.js App Router UI and API routes. `app/api/convert/route.ts` is the conversion endpoint.
- `lib/` contains server-side helpers such as `pdf-processor.ts`, `ocr.ts`, and `epub-generator.ts`.
- Project docs live in `README.md`, `API.md`, and `DEPLOYMENT.md`.
- Runtime artifacts like `.next/` are build output and should not be edited.

## Build, Test, and Development Commands
- `npm run dev`: start the local dev server at `http://localhost:3000`.
- `npm run build`: create a production build.
- `npm start`: serve the production build.
- `npm run lint`: run Next.js ESLint checks.
- Node 20.9+ is recommended (canvas 3.x requires it).

## Coding Style & Naming Conventions
- TypeScript is preferred; use `.tsx` for React components and `.ts` for server utilities.
- Match existing style: 2-space indent, single quotes, no semicolons.
- File names use kebab-case (for example, `pdf-processor.ts`).

## Testing Guidelines
- No automated tests are configured yet.
- Before opening a PR, run `npm run lint` and manually convert a small PDF to verify `/api/convert`.
- If you add tests, document the runner and location (for example, `tests/` or `__tests__/`).

## Commit & Pull Request Guidelines
- Commits in history are short, imperative sentences (for example, "Fix build errors").
- PRs should include a clear description, linked issues if any, and screenshots for UI changes.
- Note the commands you ran and any manual verification steps.

## Configuration & Secrets
- Copy `.env.example` to `.env.local` and set OCR keys (`OCR_MODEL`, `OPENAI_*`, `DEEPSEEK_*`).
- Never commit secrets or local environment files.
