# 📚 Media Server Manager (Docker + Caddy)

This folder contains the core configuration for the home media server, providing access to Kavita, Audiobookshelf, Folio, Dockhand, and n8n via a Caddy reverse proxy over Tailscale.

## 🛠 Quick Commands

Open a terminal in this folder to run these:

**Start everything (from `docker-files/`):**

```bash
./start-all.sh
```

**Or manually:**

```bash
cd ../infrastructure && docker compose up -d
cd ../Folio-Library-Server && docker compose up -d
cd ../ai-smart-home && docker compose up -d
```

Stop Servers:     `docker compose down`

Check Status:     `docker compose ps`

View Live Logs:   `docker compose logs -f`

Update Apps:      `docker compose pull && docker compose up -d`



## 🌐 Access Points



Kavita: http://<tailscale-ip>:8050

Audiobookshelf: http://<tailscale-ip>:81

Folio PWA: http://<tailscale-ip>:3001

Dockhand: http://<tailscale-ip>:8080

n8n (Workflows): http://<tailscale-ip>:5679

Direct (Backup): localhost:5000 or localhost:13378



## 📂 Folder Structure & Volumes



The docker-compose.yml maps your library into the containers from `<media-root>`.

When adding libraries inside the apps, use these Internal Paths:

### Kavita Volumes:

`<media-root>` ➔ `/Books/ebooks`

`<media-root>` ➔ `/Books/graphicnovels`

`<media-root>` ➔ `/Books/comics`

`<media-root>` ➔ `/Books/manga`

Config stored in: `./kavita_data`

### Audiobookshelf Volumes:

`<media-root>` ➔ `/audiobooks`

`<media-root>` ➔ `/podcasts`

Config stored in: `./abs_config` and `./abs_metadata`



## ⚠️ Maintenance Reminders



* **Caddyfile Changes:** If you edit the Caddyfile, restart Caddy from the `infrastructure/` stack: `cd ../infrastructure && docker compose restart caddy`
* **Port Conflicts:** If you get a "Bind for 0.0.0.0:8050 failed" error, check for existing processes with `sudo ss -tlnp | grep 8050`.
* **Tailscale:** Ensure Tailscale is running on this host machine, or the 100.x.x.x IPs will not resolve from other devices.



