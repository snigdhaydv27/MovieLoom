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

The Vercel project uses frontend as its root. Keep the /api proxy before the
React Router fallback in frontend/vercel.json. On Render set FRONTEND_URL to
https://zeng-five.vercel.app so browser writes pass the origin check.
The production frontend uses relative API paths to keep cookies first-party.

For other separate deployments, set FRONTEND_URL to the exact HTTPS web origin on the API
and VITE_API_URL to the HTTPS API origin when building the frontend. Cross-site cookies
may be blocked by browser privacy settings. Prefer a same-origin proxy.
Behind a proxy set TRUST_PROXY_HOPS only after verifying the number of trusted hops
and that the edge overwrites forwarded headers. Rate limits are per process.

Sessions expire after 15 days. Only the last ten issued sessions per account are retained.
Users must sign in again after the upgrade. Existing history records receive IDs on first
read. Successful searches retain the most recent 100 entries. Legacy untyped watch links
default to movies because they contain no media type.

## Continuous integration

The GitHub Actions workflow in `.github/workflows/ci.yml` checks pull requests,
pushes to main and manual runs on Node.js 24 and 26. Each job restores the npm
download cache using both lockfiles, installs with npm ci, lints the frontend,
runs the regular and MongoDB suites, and builds the frontend. No deployment
credentials or TMDB token are required.

For integration tests, start a disposable MongoDB 8 instance bound to loopback.
For example, with a running Docker engine, use the following in PowerShell.

```powershell
docker run --rm -d --name movieloom-test -p 127.0.0.1:27018:27017 mongo:8.0
$env:TEST_MONGO_PORT = "27018"
npm run test:integration
docker stop movieloom-test
```

The integration suite connects only to 127.0.0.1 on the supplied port. It creates
a randomly named database and drops that database after the suite. It ignores
MONGO_URI. The ordinary `npm test` command requires no database.

## Catalog caching

Each server process shares concurrent TMDB requests for the same public category
or daily trending list. A successful nonempty list expires five minutes after it
loads. The two routers accept four categories each plus their own trending list,
so the current API has ten cache keys. Trending still selects a title on every
request. Failures and empty lists are retried on the next request.
Search text, user data, history, and protected title endpoints bypass this cache.
Responses retain Cache-Control no-store. Restarting the process clears the cache.

## Backend structure

The movie and TV prefixes share a catalog router. Controllers handle HTTP responses.
Services implement authentication, history, and catalog access. Only tmdb.service.js
builds upstream URLs and attaches the API token.

Existing users retain embedded sessions and typed history. Legacy entries without an
event ID are upgraded on read with a conditional write. No bulk migration is required.

## Taste profiles

Signed-in users can open /profile from the navigation menu. Favorite and excluded
genres are mutually exclusive. Preferred original languages and a maximum runtime
of 1 to 1440 minutes are optional. Clear all stages a reset until Save preferences
is pressed. Movie details show matches and conflicts when metadata is available.
The catalog order and search history are independent of these choices.

GET /api/v1/profile returns the current user's preferences, allowed options and
version. PUT /api/v1/profile replaces all four preference fields with the last
read version. A stale version returns HTTP 409. Reading an account without a
profile returns empty choices at version zero without writing a document.
The server initializes the unique TasteProfile user index before listening.

## Movie rooms

Sign in and open /rooms. Create a room and share its six-character code or copy
the invitation link. Anyone signed in with the code can join while the room is
open. A room includes the host and up to 11 guests. Recent rooms show the last
20 rooms you belong to. Keep the code private.

Everyone can search and nominate movies. Searches use the existing personal history.
The room displays your own preference notes locally. The host can remove nominations,
start voting with at least two participants and one title, or close the room.
Participants can signal readiness once there is a nomination. Editing the shortlist
clears readiness. Hosts can start early after a confirmation.
Starting locks new invitations and the shortlist of up to ten movies. Each participant
can replace their yes, no or skip vote per movie until closure. Only totals and
individual progress are shared. Small groups can still infer votes from live changes.

Leaving removes your votes. Disconnecting keeps them. The host can return to the
room after disconnecting. Closing is permanent, even if voting is incomplete.
All movies tied for the highest positive yes count win. Zero yes votes means no winner.

### Group recommendations

Use my profile copies your current saved preferences into this room. Opting out,
leaving, or closing the room removes the copy. Toggle off and on to apply edits.
Open rooms have no automatic expiration. Other members receive aggregate reasons,
which can reveal choices in small groups. Search history is never used for scoring.

Each participant starts at 50. A favorite genre adds 30, another genre subtracts
15. A preferred original language adds 20, another language subtracts 10.
Unset preferences and missing soft metadata contribute zero adjustment.
A Yes substitutes 100 for that person's entire assessment. Skip keeps their profile
assessment. A No, excluded genre or excessive runtime blocks a recommendation.
Missing metadata needed to verify a limit also withholds a recommendation.

An eligible film needs at least one Yes, genre match, preferred language or met
runtime limit. Its score is the rounded average of the group mean and the lowest
individual score. These points express fit, not a probability. For example, scores
of 100, 100 and 25 give 50 points, while three scores of 70 give 70 points.
Equal scores share the lead. Suggestions never exclude a title from manual voting
or change the yes-count result.

Find group picks samples the first popular and top-rated TMDB pages, excluding
shortlisted titles and adult listings. It scores genre and language first, then
checks full details for at most six candidates and returns up to three matches.
Only the requester sees this preview until they nominate a movie. Results are
limited to that sample. The room keeps working if discovery is unavailable.

### Operation

Serve one API process with unbuffered server-sent events on
GET /api/v1/rooms/:code/events. Allow long-lived connections and a read timeout
above the 20-second heartbeat. Events only request a refresh. The authenticated
snapshot endpoint returns the caller's own ballot and group totals. Clients poll
when streaming is unavailable. Presence and notifications are process-local.
Multiple API instances require shared presence and event distribution for immediate
updates. Browser clients without a stream appear offline.

The Room document embeds bounded membership, movie metadata and current ballots.
Optimistic concurrency keeps votes and closure atomic on standalone MongoDB.
The earlier standalone RoomMember and Vote schemas are reserved and do not receive
duplicate writes. Closed rooms remain available to members. No automatic expiry
or host transfer is implemented.

## Friends and group watchlists

Open **Dashboard → Friends & watchlists** at `/social`. Send a friend request by
exact username. Group owners can invite accepted friends, withdraw invitations
and remove members. An invitation grants no access until accepted. Removing a
friend does not revoke a separate group invitation or membership. Owners can
delete a group and its history, and other members can leave.

All members can search the movie catalog, add or remove films, plan a screening,
reschedule or cancel it and mark a film watched. Movie searches use the existing
personal search history. A scheduled time is stored in UTC and displayed locally.
Only an explicit **Mark watched** creates a shared viewing record. Members can
add the same title again later. Groups allow 20 members including pending invites,
50 queued movies, the latest 100 viewings and the latest 20 activity entries.
Joining grants access to existing group history.

The protected `/api/v1/social` routes use the existing session cookie and write
header. The social page loads notifications on entry, on tab return, on refresh
and after changes. There is no background polling, external notification service
or new environment variable. Private group data is separate from voting rooms.
Deploy the API and frontend together. The new collections and indexes initialize
on connection. Existing user and room documents need no migration.
