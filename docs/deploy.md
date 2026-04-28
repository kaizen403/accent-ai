# deploy guide

how to get the accent-ai api running on a linux vps.

two paths: docker compose (recommended) or systemd with node directly.

---

## prerequisites

- linux vps (ubuntu 22.04+ assumed)
- domain pointed at vps ip (A record)
- ports 80 and 443 open
- an elevenlabs api key

---

## path a: docker compose

### 1. install docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# log out and back in
```

### 2. clone and configure

```bash
git clone <your-repo-url> /opt/accent-ai
cd /opt/accent-ai
cp infra/systemd/accent-ai.env.example .env
# edit .env — set ELEVENLABS_API_KEY
```

### 3. build and start

```bash
docker compose up -d --build
docker compose logs -f api   # watch logs
```

verify:

```bash
curl http://localhost:3001/api/health
# {"ok":true,"version":"0.0.1"}
```

### 4. set up caddy (https)

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install caddy
```

```bash
sudo cp infra/Caddyfile /etc/caddy/Caddyfile
# edit /etc/caddy/Caddyfile — replace api.example.com with your domain
sudo systemctl reload caddy
```

verify:

```bash
curl https://api.yourdomain.com/api/health
```

---

## path b: systemd (no docker)

### 1. install node 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
corepack enable && corepack prepare pnpm@10 --activate
```

### 2. clone and build

```bash
git clone <your-repo-url> /opt/accent-ai
cd /opt/accent-ai
pnpm install --frozen-lockfile
pnpm --filter @accent-ai/shared build
pnpm --filter @accent-ai/api build
```

### 3. create service user and env

```bash
sudo useradd -r -s /usr/sbin/nologin accent-ai
sudo mkdir -p /etc/accent-ai /var/lib/accent-ai
sudo cp infra/systemd/accent-ai.env.example /etc/accent-ai/api.env
sudo chmod 600 /etc/accent-ai/api.env
# edit /etc/accent-ai/api.env — set ELEVENLABS_API_KEY
```

### 4. install and start service

```bash
sudo cp infra/systemd/accent-ai-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now accent-ai-api
sudo journalctl -u accent-ai-api -f   # watch logs
```

### 5. set up caddy

same as path a step 4.

---

## updating

### docker

```bash
cd /opt/accent-ai
git pull
docker compose up -d --build
```

### systemd

```bash
cd /opt/accent-ai
git pull
pnpm install --frozen-lockfile
pnpm --filter @accent-ai/shared build
pnpm --filter @accent-ai/api build
sudo systemctl restart accent-ai-api
```

---

## logs

```bash
# docker
docker compose logs -f api

# systemd
journalctl -u accent-ai-api -f
```

---

## rollback

keep the previous git commit hash. if something breaks:

```bash
git checkout <previous-hash>
# then rebuild (docker compose up -d --build, or pnpm build + systemctl restart)
```

---

## validation commands

```bash
# caddy config check
caddy validate --config /etc/caddy/Caddyfile

# systemd unit check
systemd-analyze verify /etc/systemd/system/accent-ai-api.service

# api health
curl -sf https://api.yourdomain.com/api/health
```
