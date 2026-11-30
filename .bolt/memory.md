# Project memory

## Product intent & audience

- User wants a frontend built on top of their existing backend.
- Backend is a Spring Boot (Java) project.
- Core app purpose and target audience are still not defined.

## Brand personality & voice

- Not yet established; awaiting app description from user.

## Visual design & UX direction

- Framework: Vite + React (JSX).
- Styling: Tailwind CSS classes.
- Icons: `lucide-react`.
- Import project modules via `@/` path alias (maps to `src/`).
- Direction: production-quality, fully featured, non-cookie-cutter designs (per global instructions).

## Decisions, constraints & rationale

- Backend stack confirmed: Spring Boot.
- No UI theme or icon packages beyond `lucide-react` unless absolutely necessary or explicitly requested.
- To understand the API, user is sharing entity/model and controller classes first; DTOs and `application.properties`/`application.yml` are helpful extras; repositories/services only if behavior isn't clear from controllers.
- Will need to address API security (e.g. Spring Security + JWT vs open) and browser CORS before frontend can call endpoints.
- Approach: once app idea and controllers are shared, build screens in one pass.

## Open questions & assumptions

- What is the app about (store, task tracker, booking, blog, etc.)?
- What should users be able to do (create items, sign in, browse lists, comment, etc.)?
- How is the API secured (JWT, session, open)?
- Is CORS already configured for browser requests?
- Assumption: once the app idea and controllers are described, schema assumptions and frontend will be built together.