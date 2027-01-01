# Running MagpieReply on the server

MagpieReply now runs on the OVH server (149.56.19.140) with Docker and Traefik, next to the other apps. The Hostinger VPS in the table below (45.90.109.7) is gone; the layout under `/docker` carried over, and the rest of this page still describes it.

| Server | Plan | Size | Where |
|---|---|---|---|
| `srv2139771.hstgr.cloud` (45.90.109.7) | KVM 2 | 2 vCPU, 8 GB, 100 GB disk | Phoenix, US |

Each piece is a Docker Compose project in `/docker/<name>/docker-compose.yml`.

| Project | Containers | Address | Memory limit |
|---|---|---|---|
| `magpiereply` | `web` (Rails), `worker` (Sidekiq), `redis` | `app.magpiereply.com` | 1.5 GB, 1.25 GB, 256 MB |
| `magpiereply` | `agent-api`, `agent-worker` (`agent/`) | `agent.magpiereply.com` | 256 MB each |
| `sb-magpiereply` | Self-hosted Supabase: Postgres 17 with pgvector, auth, REST, storage. The app, the agent and the gateway use its `db` container over the `sb-magpiereply` network | `db.magpiereply.com` | about 1.4 GB in all |
| `magpie-brain` | The Magpie AI brain (`brain/`): the Magpie engine on Claude, Voyage for search, Stripe over MCP in test mode | inside Docker only, `http://brain:8800` on `magpiereply_default` | 1 GB |
| `magpie-reader` | The reader (`brain/magpie_reader`): websites with Crawl4AI and files with Docling, for Magpie's knowledge. On its own `magpie-reader` network; only `agent-worker` joins it | inside Docker only, `http://reader:8810` | 2.5 GB |
| `magpie-gateway` | ContextForge MCP gateway, made but stopped (profile `trial`) | none yet | 1 GB |
| `traefik` | HTTPS and routing for every app (Let's Encrypt) | | |
| `autodeploy` | Pulls new images every 5 minutes and restarts what changed | | 64 MB |
| `magpie-backup` | Nightly database and attachments backups, off-site copy and monthly restore check (`docker/backup/`) | | 256 MB |
| `uptime` | Gatus, with alerts to ntfy | | 96 MB |

**Database and files.** Since November 8, 2026 the app (`postgres` login), the agent (`magpie_agent`) and the gateway (`magpie_gateway`) connect to `db:5432` in `sb-magpiereply`, so every query stays on the server. File attachments are on the `storage-data` volume (`ACTIVE_STORAGE_SERVICE=local`, mounted at `/app/storage` in `web` and `worker`). The old hosted Supabase project in Tokyo (`jxsddbtdpypwfcjogxym`) is no longer used and can be paused, then deleted after a week.

## How a change goes live

1. Push to `claude/brave-mayer-66phgz`.
2. `.github/workflows/build-images.yml` builds `ghcr.io/dev-perceptric/magpiereply`, `magpie-agent`, `magpie-brain` and `magpie-reader` and tags them `latest`.
3. Job `deploy` SSHes to the server and runs `docker/deploy.sh <commit>`: it pulls the images and restarts `web`, `worker`, `agent-api`, `agent-worker`, `brain` and `reader` (found by image, in whichever compose project started them). The newest copy of the script is inside the app image, so a change to it needs nothing done on the server. `autodeploy` also pulls the new images within 5 minutes; until the SSH settings below exist, the job relies on it.
4. `web` updates the database before it starts (`docker/entrypoints/rails.sh` runs `rails db:chatwoot_prepare`), and `worker` waits until that's done. If an update fails, `web` stops and tries again, so the site stays down and the deploy run turns red: read `docker compose logs web` to see why. The agent runs its own migrations on start of `agent-api` and `agent-worker`.
5. The job waits until `https://app.magpiereply.com/app/login` shows the commit (`GIT_SHA`), and fails the run if it doesn't within 8 minutes (15 without SSH). A red run means the push is not live.

SSH setup, once:

1. On your computer: `ssh-keygen -t ed25519 -N '' -C github-magpiereply-deploy -f magpiereply-deploy`.
2. On the server, as the deploy user (`ubuntu`, in the docker group): copy `docker/deploy.sh` to `~/magpiereply/deploy.sh` and `chmod 755` it, then add one line to `~/.ssh/authorized_keys` (the public key from step 1):
   `command="/home/ubuntu/magpiereply/deploy.sh",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 AAAA... github-magpiereply-deploy`
   Run `~/magpiereply/deploy.sh` once by hand and read what it restarts.
3. In GitHub (Settings, Secrets and variables, Actions): variables `DEPLOY_HOST=149.56.19.140`, `DEPLOY_USER=ubuntu`; secrets `DEPLOY_SSH_KEY` (the private key file) and `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 149.56.19.140`). Then delete the private key from your computer.

Gatus checks `https://app.magpiereply.com/api` (database and queue both `ok`) and `https://agent.magpiereply.com/health` every 2 minutes and sends an ntfy alert after 3 misses.

## Everyday commands

Run these on the server over SSH.

Logs:

```bash
cd /docker/magpiereply && docker compose logs -f --tail 200 web worker agent-worker
```

Rails console:

```bash
cd /docker/magpiereply && docker compose exec web bundle exec rails c
```

Connect a team to the agent (asks for an administrator API key from Profile settings → Access token):

```bash
cd /docker/magpiereply && docker compose exec agent-worker node dist/enable-team.js --account <id> --inboxes <id,id>
```

Database shell:

```bash
docker exec -it sb-magpiereply-db-1 psql -U postgres
```

## Secrets

Secrets live in `/docker/<project>/.env` on the server and never in this repo. The brain's `.env` holds `BRAIN_API_KEY` (made for it), `ANTHROPIC_API_KEY` (the key the other apps share), `VOYAGE_API_KEY`, `STRIPE_MODE` and, for Stripe through the gateway, `GATEWAY_URL` and `GATEWAY_TOKEN`. The app reads `DATABASE_URL`, `REDIS_URL`, `SECRET_KEY_BASE`, the `STORAGE_*` keys and `MAILER_SENDER_EMAIL`. The agent reads `AGENT_DATABASE_URL` and `AGENT_ENCRYPTION_KEY`, passed in as `DATABASE_URL` and `ENCRYPTION_KEY`. Keys for later phases (Anthropic, Voyage) go in `/docker/magpie-brain/.env`.

Two more brain settings choose the engine. `ENGINE` is `magpie` (the default) or `parlant`; any other value stops the brain at start. `PARLANT_TOOL_PORT` (default `8818`) is the port of the tool server Parlant runs inside the brain; it listens on `127.0.0.1` only, so it needs no published port. With `ENGINE=parlant` the brain needs about 2 GB of memory (this figure comes from the November 4.0.3 trial and is to be confirmed by the new trial; the Magpie engine fits in 512 MB) and writes its state to `$DATA_DIR/parlant`, so keep the brain's `/data` volume. Known risks while this runs: Parlant customer records are never deleted (they sit in memory, one per team and customer); `/data/parlant` (`embedding_cache.sqlite`, `indexing_cache.json`) grows with each publish; and a turn that fails before generation leaves its retriever task alive for up to 600 s. To go back, set `ENGINE=magpie` and restart. The decision is in `docs/decisions/0002-parlant-fork.md`.

## Turning on sign-in for AI apps

People can connect an AI app to `https://agent.magpiereply.com/mcp` by signing in, once these are set in the `magpiereply` project. Check that its compose file passes each one on to the right service, because a line in `.env` alone may not reach it. Without them, only team keys work. The reasons and known limits are in `docs/decisions/0003-mcp-sign-in.md`.

| Setting | Where | Value |
|---|---|---|
| `MCP_OAUTH` | `agent-api` | `on` or `off` (the default). `on` needs `INTERNAL_API_KEY`, and the service stops at start without it |
| `MAGPIE_MCP_URL` | `web`, `worker` | `https://agent.magpiereply.com/mcp`. Sign-in is off in the app while it's empty |
| `MCP_CLIENT_HOSTS` | `web`, `worker` | Hosts of the AI apps that may connect, separated by commas. `claude.ai` if you leave it out. Taking a host off the list stops its apps at their next call |

These have to match, or nobody can connect:

- **`MAGPIE_MCP_URL` is the agent's `PUBLIC_URL` plus `/mcp`, exactly.** A token is only good for that address. If the two differ, the consent page says the app can't connect. Changing it later makes everyone sign in again.
- **`FRONTEND_URL` on `web` is the bare https address, with no trailing slash** (`https://app.magpiereply.com`). It's published as the name of the sign-in server, and AI apps compare it letter by letter.
- **`APP_PUBLIC_URL` on `agent-api` is that same address,** because the agent sends AI apps there to sign in. Without it, the agent uses `APP_URL`.
- **`MAGPIE_AGENT_KEY` on `web` is the agent's `INTERNAL_API_KEY`,** as it is today. Rails answers only when it gets this key.

To do before you turn it on:

- [ ] **Fix the Rack::Attack counters in Redis.** They never expire, because the call that sets their end (`EXPIRE`) misses the `velma:` prefix and lands on another key. The problem is older than sign-in, but every connection adds a counter for each minute it's used, so Redis would fill up faster. It needs a code fix and a deploy. It's done when `TTL` on a new `velma:rack::attack:*` key is above 0 in `redis-cli`. Today it's -1, and keys made before the fix stay that way until they're deleted.
- [ ] **Read Doorkeeper's older security advisories.** Go through the ones on its GitHub page and check that none of them applies to how we use version 6.0.1.
- [ ] **Limit each connection in the agent too.** Rails stops a connection after 120 calls a minute, but the calls it refuses still count toward the 3,000 a minute that all the agent's calls share. One connected app sending thousands of calls could use that up, and then Magpie's drafts and replies would stop for every team. Limit each token in `agent/src/mcp/token-gate.ts`, and limit unknown tokens in total too, because one person can have many IPv6 addresses.
- [ ] **Decide on billing.** Accounts made while billing is off have no credit limit, only a default of $50 a month that their administrators can raise. One person can make 10 accounts a day, so it's safer to turn billing on first (`docs/billing.md`).

Turn it on, agent first. The other way round, the dashboard would show sign-in before the agent offers it.

1. Set `MCP_OAUTH=on` on `agent-api` and start it again. A plain `restart` keeps the old settings.

   ```bash
   cd /docker/magpiereply && docker compose up -d agent-api
   ```

2. Open `https://agent.magpiereply.com/.well-known/oauth-protected-resource/mcp`. `resource` should be the value you'll use for `MAGPIE_MCP_URL`, and `authorization_servers` should hold `FRONTEND_URL`.
3. Set `MAGPIE_MCP_URL` on `web` and `worker` and start them again:

   ```bash
   cd /docker/magpiereply && docker compose up -d web worker
   ```

4. Open `https://app.magpiereply.com/.well-known/oauth-authorization-server`. `issuer` should be the same address as in step 2.

Then try it for real, before the website text changes. A local check on January 1, 2027 fetched Claude Code's real client document from claude.ai, then signed in, used all the tools, refreshed the token and disconnected. A script stood in for the app, so the real claude.ai and Claude Code apps haven't been tried against the live server yet.

1. Connect once on claude.ai and once in Claude Code: `claude mcp add --transport http magpie https://agent.magpiereply.com/mcp`.
2. Check that the consent page names the right app, that `list_accounts` shows the accounts you manage, and that the connection still works after an hour, when the first token has run out.
3. On a test account, run `create_account`, `add_website`, `propose_changes` and `create_chat_widget`. Confirm that nothing went live, and that the website shows under AI Agent → Content with **Use for Magpie** off. Turn it on and check that Magpie answers from it.
4. Disconnect the app in your profile settings. Its next call should ask you to sign in.

If an app is refused, look at the host in its `client_id` and whether it sent `resource` before you change a setting. Those two are the likeliest reasons.

**Limits:** each connection gets 120 requests a minute, and a tool call uses up to two. All the agent's calls also come from one address, so together they share Rails' limit of 3,000 a minute per IP. If that gets tight, raise `RACK_ATTACK_LIMIT`, which raises it for every address. Putting the agent's IP in `RACK_ATTACK_ALLOWED_IPS` would also remove the limit of 120 per connection.

A stranger can't use up that shared limit with made-up tokens from one address, though about 100 addresses at once still could. After 30 failed ones in a minute from one address, the agent answers 429 to any token from there that it hasn't seen work, without asking Rails. It takes the address from the end of `X-Forwarded-For`, which is the part Traefik adds itself, so a sender can't fake it. That only works while Traefik sees visitors' real addresses and is the only way in, so don't publish the agent's port. If everyone shows up in Traefik's access log with the same address, such as Docker's own `172.…`, or a CDN goes in front, they all share one limit, and a flood would hold up everyone who's just signing in.

To turn it off, go the other way round: clear `MAGPIE_MCP_URL` on `web` and `worker`, then set `MCP_OAUTH=off` on `agent-api`, and run the matching command above after each. Keys keep working, and accounts and widgets already made stay.

It adds $0 a month at Beta and at Growth (`docs/magpiereply.md`, Running cost).

## Backups

The database and attachments live on this one server, so they need copies off it. The `magpie-backup` project (`docker/backup/backup.sh`) does this.

- **Nightly at 03:20 UTC:** a `pg_dump` of the whole `sb-magpiereply` database and a tar of the attachments volume, checked with SHA-256 sums. The newest 7 stay on the server, in the project's `backups` volume.
- **Off-site:** once `BACKUP_S3_*` is set, each night's copy goes to S3-compatible storage, encrypted with `BACKUP_PASSPHRASE` (rclone crypt), and copies older than 30 days are deleted there.
- **Restore check:** on the first start and on the 1st of each month, the newest dump is restored into a scratch database, and the check fails unless every app and agent table comes back with its accounts. First run, November 12, 2026: 1.3 MB, 126 tables back.
- **Alerts:** a failed backup or restore check sends an ntfy alert on the same topic as Gatus.
- **Before each upgrade:** a Hostinger snapshot from hPanel (VPS → Snapshots & Backups).

To set up off-site storage, make a bucket at Cloudflare R2 or Backblaze B2, plus a key that can read and write only that bucket. Then add these in hPanel → Docker Manager → `magpie-backup` → Environment and redeploy:

- `BACKUP_S3_ENDPOINT` (for example `https://<account>.r2.cloudflarestorage.com`)
- `BACKUP_S3_BUCKET`
- `BACKUP_S3_ACCESS_KEY`
- `BACKUP_S3_SECRET_KEY`

Copy `BACKUP_PASSPHRASE` from the same screen into a password manager. Without it, the off-site copies can't be opened if this server is lost.

To restore: `pg_restore -h db -U supabase_admin -d postgres --clean <dump>` from a container on the `sb-magpiereply` network, and untar `storage.tar.gz` into the `magpiereply_storage-data` volume. To change the backup script, edit `docker/backup/backup.sh`, run `sh docker/backup/compose.sh`, and paste the output as the project's compose file.

## When to give MagpieReply its own server

The shared server uses about 3.9 GB of its 8 GB. The phase 0 brain trial fits in what's left (512 MB for `magpie-brain`, 1 GB for `magpie-gateway`).

Move MagpieReply to its own **KVM 4** (4 vCPU, 16 GB) before phase 1, when Docling, Crawl4AI and FlashRank join the brain, or sooner if the shared server's memory stays above 75% for a day. The move:

1. Buy the KVM 4 with the same "Ubuntu 24.04 with Docker and Traefik" template, in Phoenix.
2. Copy `/docker/traefik`, `/docker/autodeploy` (listing only MagpieReply's projects), `/docker/magpiereply`, `/docker/sb-magpiereply`, `/docker/magpie-gateway`, `/docker/magpie-brain` and `/docker/magpie-reader`.
3. Stop `magpiereply` on the old server, dump and restore the database and storage volume, then start it on the new one.
4. Point `app`, `agent` and `db` for `magpiereply.com` at the new IP in DNS. Traefik gets new certificates on its own.
5. Remove MagpieReply's projects from the old server and from its `autodeploy` list.

At Growth (500 teams) it splits across two **KVM 8** servers (8 vCPU, 32 GB each): one for the app and database, one for the brain, gateway and search.

## Running cost

Hostinger prices are the renewal prices on a 2-year term, from Hostinger's own billing catalog (November 2026).

| Item | Beta (50 teams) | Growth (500 teams) |
|---|---|---|
| Server | ~$3 (a fifth of the shared $14.99 KVM 2) | $49.99 (KVM 8 for the app and database) |
| Postgres, Redis, file storage, Gatus | $0 (containers on the server) | $0 |
| Off-site backups: R2 or B2 keep the first 10 GB free; the database is about 1.3 MB today (check) | ~$0 | ~$1 |
| The app's own emails (Claritia, `docs/magpiereply.md`, Email) | ~$4 | ~$40 |
| Claude tokens | $0 | $0 |
| **Monthly total** | **~$7** | **~$91** |

The AI agent adds its own servers and tokens (see `docs/ai-agent-plan.md`).
