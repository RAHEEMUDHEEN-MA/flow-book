# Moving from static files to the server

Until this is done, pushes to `main` publish only the app's files, and it runs without sign-in or backup.

Run these on the server as root. Copy the files in this folder there first.

0. Google client ID, in [Google Cloud Console](https://console.cloud.google.com/). Use a project that is not the old Firebase one, which is being shut down.
   - OAuth consent screen: user type **External**, then **Publish app**. Home page `https://flowbook.brugobyte.com`, privacy policy `https://flowbook.brugobyte.com/privacy.html`.
   - Credentials → Create credentials → OAuth client ID → **Web application**. Authorised JavaScript origins: `https://flowbook.brugobyte.com` and `http://localhost:5173`.
   - The client ID goes in two places: the GitHub variable (step 4) and `/etc/flow-book/env` (step 2). There is no secret to copy.

1. Check Docker is installed and port 8787 is free: `docker --version; ss -ltn | grep 8787`
2. Data folder and settings:
   ```bash
   install -d -o 1000 -g 1000 -m 700 /var/lib/flow-book
   install -d -m 700 /etc/flow-book
   echo "GOOGLE_CLIENT_ID=<your client id>" > /etc/flow-book/env
   chmod 600 /etc/flow-book/env
   ```
3. The deploy script, and the one command the deploy user may run as root:
   ```bash
   install -m 755 deploy-flow-book /usr/local/sbin/deploy-flow-book
   echo "flowbook-deploy ALL=(root) NOPASSWD: /usr/local/sbin/deploy-flow-book *" > /etc/sudoers.d/flow-book
   chmod 440 /etc/sudoers.d/flow-book
   visudo -c
   ```
4. In GitHub, add the repository **variable** `VITE_GOOGLE_CLIENT_ID` (it is not a secret). Run the workflow **Publish Flow Book server** from the Actions tab. The first run publishes the image; in the package's settings on GitHub make it public, then run it again.
5. Point nginx at the server. Keep a copy of the working file first:
   ```bash
   cp /etc/nginx/sites-available/flowbook.brugobyte.com /root/flowbook.nginx.static
   ```
   In that server block, replace the `root`, `index` and `location` lines with those in `nginx.conf`, then `nginx -t && systemctl reload nginx`. To go back to the static app (not the old one in `flowbook.nginx.bak`):
   ```bash
   cp /root/flowbook.nginx.static /etc/nginx/sites-available/flowbook.brugobyte.com && systemctl reload nginx
   ```
6. Check `https://<domain>/api/health` returns `{"ok":true}` and sign in.
7. Backups: `install -m 700 flow-book-backup /usr/local/sbin/`, configure `rclone` with a destination off this server, and add to root's crontab:
   ```
   40 2 * * * BACKUP_REMOTE=<remote:folder> /usr/local/sbin/flow-book-backup >> /var/log/flow-book-backup.log 2>&1
   ```
   For the destination, a Cloudflare R2 bucket of its own works well. Restore one copy to a scratch file and check it opens **before inviting anyone**: until then the backups are untested.
8. When all of that works: in `.github/workflows/publish-server.yml` add `push: { branches: [main] }` under `on:`, and delete `deploy-vps.yml`.

## Restore

```bash
docker stop flow-book
gunzip -c /var/lib/flow-book/backups/flow-book-<date>.db.gz > /var/lib/flow-book/flow-book.db
rm -f /var/lib/flow-book/flow-book.db-wal /var/lib/flow-book/flow-book.db-shm
chown 1000:1000 /var/lib/flow-book/flow-book.db
docker start flow-book
```
