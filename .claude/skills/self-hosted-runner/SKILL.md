---
name: self-hosted-runner
description: Move a repository's GitHub Actions checks and deploys onto the company's own server (Docker / Dokploy self-hosted runner) so they cost nothing. Use when GitHub Actions minutes run out, checks are stuck "waiting for a runner", or the owner asks to run builds on the company server.
metadata:
  origin: Ascend (edtech-ascend/ascend-robots, PR #72 #77 #78)
---

# Run GitHub checks on our own server

The code stays on GitHub. Only the computer that runs the jobs moves to our server.

## 1. Make every workflow switchable
In every job of `.github/workflows/*.yml`:

```yaml
runs-on: ${{ vars.RUNNER || 'ubuntu-24.04' }}
```

The repository variable `RUNNER=self-hosted` moves all jobs to our server. Deleting the variable moves them back.

## 2. Make jobs work on a plain runner
- Add `actions/setup-node` (or the language's setup action) before anything that needs `npx`, `npm` or Python. A self-hosted runner has no tools until a job installs them.
- Do not use Docker `services:` in jobs. Start databases with a small script instead (for example `.github/scripts/test-postgres.sh`).
- Add `concurrency: { group: <workflow>-<PR number>, cancel-in-progress: true }` to preview jobs, because there is only one runner and jobs run one at a time.
- If preview channels pile up, delete old ones in the preview job (keep about 8).

## 3. The runner service
`runner/docker-compose.yml`:

```yaml
# Our own GitHub runner. Needs about 2 cores, 4 GB memory and 15 GB disk while a job runs.
services:
  runner:
    image: myoung34/github-runner:ubuntu-noble
    restart: unless-stopped
    environment:
      REPO_URL: https://github.com/<OWNER>/<REPO>
      RUNNER_SCOPE: repo
      RUNNER_NAME: <repo>-server
      LABELS: <repo>
      RUNNER_TOKEN: ${RUNNER_TOKEN}   # one-time code from GitHub, valid 1 hour
      DISABLE_AUTOMATIC_DEREGISTRATION: "true"   # stops the sign-out/restart loop
      RANDOM_RUNNER_SUFFIX: "false"
      RUNNER_WORKDIR: /tmp/runner/work
    volumes:
      - runner-sign-in:/runner
volumes:
  runner-sign-in:
```

Add `runner/README.md` with the owner's steps below.

## 4. The owner's steps (numbered, simple words, warn about the secret first)
1. GitHub → the repo → Settings → Actions → Runners → New self-hosted runner. Copy only the code after `--token` (do not send it in chat).
2. Server panel (Dokploy) → Create Service → Compose → name `<repo>-runner`, Git source this repo, compose path `./runner/docker-compose.yml`.
3. Environment tab: `RUNNER_TOKEN=<the code>` → Save.
4. Deploy.
5. Back in GitHub → Runners: the runner shows Idle (green).
6. Settings → Secrets and variables → Actions → Variables → New: `RUNNER` = `self-hosted`.
7. Re-run the waiting checks.

If the runner shows Offline after a restart: remove it in GitHub, get a new token, update `RUNNER_TOKEN`, Deploy again. Each repository needs its own runner, token and deploy key.
