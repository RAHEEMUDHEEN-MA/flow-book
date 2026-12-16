# Moving from static files to the server

Until this is done, pushes to `main` publish only the app's files, and it runs without sign-in or backup.

Run these on the server as root. Copy the files in this folder there first.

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
5. Point nginx at the server: in the Flow Book server block, replace the `root`, `index` and `location` lines with those in `nginx.conf`. Then `nginx -t && systemctl reload nginx`.
6. Check `https://<domain>/api/health` returns `{"ok":true}` and sign in.
7. Backups: `install -m 700 flow-book-backup /usr/local/sbin/`, configure `rclone` with a destination off this server, and add to root's crontab:
   ```
   40 2 * * * BACKUP_REMOTE=<remote:folder> /usr/local/sbin/flow-book-backup >> /var/log/flow-book-backup.log 2>&1
   ```
   Then restore one copy to a scratch file and check it opens.
8. When all of that works: in `.github/workflows/publish-server.yml` add `push: { branches: [main] }` under `on:`, and delete `deploy-vps.yml`.

## Restore

```bash
docker stop flow-book
gunzip -c /var/lib/flow-book/backups/flow-book-<date>.db.gz > /var/lib/flow-book/flow-book.db
rm -f /var/lib/flow-book/flow-book.db-wal /var/lib/flow-book/flow-book.db-shm
chown 1000:1000 /var/lib/flow-book/flow-book.db
docker start flow-book
```
