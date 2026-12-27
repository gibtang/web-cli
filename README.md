# Web CLI

Turn a Python command-line script into a versioned, authenticated HTTP API. The dashboard runs on Cloudflare Workers; script execution uses Cloudflare Containers.
## Screenshots

The screenshots show the first-run owner setup page. The dashboard appears after the owner account is created.

### Desktop
![Web CLI owner setup on desktop](docs/images/owner-setup-desktop.png)

### Mobile
![Web CLI owner setup on mobile](docs/images/owner-setup-mobile.png)

## What it does

- Invite-only email/password accounts.
- One pasted Python script per API, with drafts, published versions, and rollback.
- A supported `argparse` subset is inspected and mapped to JSON request fields.
- Per-API Bearer tokens can be labeled, expired, and revoked.
- Per-API environment secrets are encrypted at rest.
- Run metadata is retained for 30 days; stdout and stderr are returned to the caller, not stored in run history.

## Dashboard workflow

1. The owner bootstraps the first account; the owner can invite other users.
2. Choose **New API**, enter a name, paste the Python source, and save the draft.
3. Publish a version. The dashboard shows the detected JSON fields and stable endpoint.
4. Create a Bearer token under **Access & secrets**. The value is shown once.
5. Call the endpoint with a JSON object whose keys are the detected `dest` names.

Example script:

```python
import argparse

p = argparse.ArgumentParser()
p.add_argument("--query", required=True)
p.add_argument("--limit", type=int, default=10)
p.add_argument("--verbose", action="store_true")
args = p.parse_args()

print(f"query={args.query} limit={args.limit} verbose={args.verbose}")
```

`--limit` becomes `limit`; `--verbose` becomes a JSON boolean. Hyphens in a long option become underscores, so `--output-dir` becomes `output_dir`.

```sh
curl -X POST 'https://YOUR_WORKER_URL/v1/apis/API_ID/run' \
  -H 'Authorization: Bearer YOUR_API_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"query":"weather","limit":5,"verbose":true}'
```

The response is JSON with `exit_code`, `stdout`, and `stderr`. A non-zero script exit is still an execution result; authentication, validation, and platform failures use HTTP error statuses.

## Supported Python CLI shape

The inspector accepts flag-only `argparse` declarations on a parser variable named `parser`, `arg_parser`, or `p`. Scalar types are `str`, `int`, and `float`; supported actions are `store`, `store_true`, `store_false`, and `append` (`append` takes a JSON array). Positional arguments, subcommands, `nargs`, `choices`, `metavar`, and advanced parser constructs are not supported. Source is limited to 1 MiB.

Scripts run with Python 3.13 in the fixed runner image. This project does not provide per-script dependency installation or file uploads. Execution has a 30-second deadline and a combined 256 KiB stdout/stderr limit.

## Environment secrets and networking

Add secrets in the API's **Access & secrets → Environment secrets** section. The script reads them with `os.environ["NAME"]`; do not put secret values in the source or request JSON. Only secret names are listed after saving.

Outbound networking is disabled by default. In this version, APIs with secrets also require unrestricted outbound networking and an explicit acknowledgement before runs are allowed. Enabling it lets scripts connect to arbitrary hosts; a script can exfiltrate its secrets, including by printing them to stdout or stderr. Treat published scripts as trusted code.

## Development

Requirements: Node.js, Docker, and a Cloudflare account with Workers Containers access.

```sh
npm ci
npm run typecheck
npm test
npx wrangler dev
```

For Cloudflare deployment, configure these Worker secrets first:

- `BOOTSTRAP_SECRET` — at least 32 characters; needed to create the first owner.
- `APP_ENCRYPTION_KEY` — at least 32 characters; keep it stable and backed up or stored secrets cannot be decrypted.
- `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` — restricted to SES sending for the verified sender identity.
- `AWS_REGION` — the region containing that SES identity.
- `MAIL_FROM` — a verified SES sender address.
- `APP_ORIGIN` — the deployed app origin used in invite and password-reset links.

Then deploy the Worker and runner image with:

```sh
npx wrangler deploy
```

Never commit `.dev.vars`, `.env` files, or production credentials. `wrangler deploy` requires Docker to be running and builds/uploads the Container image.

## License

MIT. See [LICENSE](LICENSE).
