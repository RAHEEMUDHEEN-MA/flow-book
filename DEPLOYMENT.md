# Deploying Flow Book

A push to `main` deploys to production. GitHub Actions (`.github/workflows/deploy-vps.yml`) installs, tests and builds, then copies `dist/` to the VPS with rsync. There is no approval step. It can also be run by hand from the Actions tab.

Day-to-day work happens on `dev` or a feature branch.

This publishes the app's files only, without sign-in or backup. To run the server, which adds them, follow [deploy/README.md](deploy/README.md).

## One-time setup

### 1. A deploy user and folder on the VPS

Use a user and SSH key that are only for Flow Book. `rsync --delete` removes anything in the target folder that is not in the build, so the folder must hold nothing else.

```bash
sudo adduser --disabled-password --gecos "" flowbook-deploy
sudo mkdir -p /var/www/flow-book-web
sudo chown flowbook-deploy:flowbook-deploy /var/www/flow-book-web
command -v rsync || sudo apt install rsync
```

On your own machine, make a key and add the public half to that user's `~/.ssh/authorized_keys`:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/flowbook_deploy -N "" -C flow-book-deploy
```

### 2. GitHub secrets

In this repository: Settings → Secrets and variables → Actions. Never put these values in a file here; the repository is public.

| Secret | Value |
|---|---|
| `VPS_HOST` | The server's address |
| `VPS_USER` | `flowbook-deploy` |
| `VPS_SSH_PRIVATE_KEY` | The whole contents of `~/.ssh/flowbook_deploy` |
| `VPS_SSH_KNOWN_HOSTS` | Output of `ssh-keyscan <server address>`, checked against the server's own key |

### 3. nginx

Add a server block for the app's domain. Don't change the other sites.

```nginx
server {
    listen 80;
    server_name <your-domain>;
    root /var/www/flow-book-web;
    index index.html;

    # Only the hashed files in /assets may be cached for long; sw.js and index.html must be rechecked.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}
```

Then `sudo nginx -t && sudo systemctl reload nginx`, and add HTTPS with `sudo certbot --nginx -d <your-domain>`. The app needs HTTPS to install and work offline.

### 4. Switch off the old auto-pull

If the earlier setup is running, it still serves the old app from the `production` branch. After the new site works:

```bash
systemctl list-timers flow-book-update.timer
sudo systemctl disable --now flow-book-update.timer
```

Point the domain at the new server block and remove the old one. The `production` branch is no longer used.

## Rolling back

Revert the commit on `main` and push; the workflow deploys the earlier version.
