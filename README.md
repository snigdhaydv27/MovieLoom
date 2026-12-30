# MovieLoom

Movie and TV discovery with TMDB search, history, and YouTube trailers.

## Local setup

Use Node.js 24 or newer. Run `npm ci` and `npm ci --prefix frontend`.
Copy `.env.example` to `.env` for a new installation. Provide your MongoDB URI,
TMDB read access token, and a private random JWT secret of at least 32 characters.
Run `npm run dev` and `npm run dev --prefix frontend` in separate terminals.
The Vite proxy targets port 5000. Leave VITE_API_URL unset when using this proxy.

## Verification and release

Run `npm test` and `npm run lint --prefix frontend`. Tests use simulated data stores,
TMDB responses and a simulated player. Run `npm run build` before `npm start`.
The server serves frontend/dist and requires HTTPS in production for session cookies.
Deploy the frontend and API together. The API now requires X-MovieLoom set to 1 on writes.
Search uses POST /api/v1/search/{movie,tv,person} with a JSON query field.
Use the returned eventId to delete an individual search history record.

For separate deployments, set FRONTEND_URL to the exact HTTPS web origin on the API
and VITE_API_URL to the HTTPS API origin when building the frontend. Cross-site cookies
may be blocked by browser privacy settings. Prefer a same-origin proxy.
Behind a proxy set TRUST_PROXY_HOPS only after verifying the number of trusted hops
and that the edge overwrites forwarded headers. Rate limits are per process.

Sessions expire after 15 days. Only the last ten issued sessions per account are retained.
Users must sign in again after the upgrade. Existing history records receive IDs on first
read. Successful searches retain the most recent 100 entries. Legacy untyped watch links
default to movies because they contain no media type.

## Backend structure

The movie and TV prefixes share a catalog router. Controllers handle HTTP responses.
Services implement authentication, history, and catalog access. Only tmdb.service.js
builds upstream URLs and attaches the API token.

Existing users retain embedded sessions and typed history. Legacy entries without an
event ID are upgraded on read with a conditional write. No bulk migration is required.

The matchmaking schemas in backend/models/matchmaking.js are intentionally dormant.
TasteProfile stores per-user defaults. RoomMember stores independent choices per room.
Room holds a host and a shortlist of TMDB movie IDs. Vote stores one current choice
per room, movie and user. Six-character codes and yes/no/skip voting are provisional.
Before enabling writes, initialize the models and their unique indexes. The future
room service must enforce membership, candidate eligibility and voting state.
MongoDB references alone do not enforce those relationships.
