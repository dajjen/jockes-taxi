# Deploy & drift – Jockes Taxi

Statisk sajt som deployas till **Oderland** via **GitHub Actions** (rsync över SSH).
Flödet: du pushar till `main` → tester körs → vid grönt läggs sajten upp automatiskt.

---

## Engångsuppsättning

### 1. Lägg upp koden på GitHub

```bash
# I projektmappen (/srv/www/jockes-taxi)
git init
git add .
git commit -m "Init: Jockes Taxi"
git branch -M main
git remote add origin git@github.com:DITT-KONTO/jockes-taxi.git
git push -u origin main
```

### 2. Skapa en SSH-nyckel för deploy

Skapa ett nyckelpar som *bara* används för deploy (lösenordslöst):

```bash
ssh-keygen -t ed25519 -C "github-deploy-jockestaxi" -f ~/.ssh/jockestaxi_deploy -N ""
```

Det ger två filer:
- `~/.ssh/jockestaxi_deploy` → **privat** nyckel (till GitHub-secret)
- `~/.ssh/jockestaxi_deploy.pub` → **publik** nyckel (till Oderland)

### 3. Lägg den publika nyckeln på Oderland

I Oderlands kundpanel / DirectAdmin:
1. Aktivera **SSH-åtkomst** för kontot om det inte redan är på (finns under kontoinställningar; hör med Oderlands support om det inte syns).
2. Lägg in innehållet i `jockestaxi_deploy.pub` under **SSH Keys** (DirectAdmin → *Advanced Features → SSH Keys → Add Key*).

Testa att nyckeln funkar från din dator:

```bash
ssh -i ~/.ssh/jockestaxi_deploy -p 22 DITT-ODERLAND-ANVANDARNAMN@ssh.jockestaxi.se
```

> Hostnamn och port hittar du i Oderlands panel. Ofta `ssh.<domän>` eller serverns
> hostnamn, port `22`.

### 4. Ta reda på sökvägen till webbroten

På Oderland/DirectAdmin ligger sajten oftast i:

```
domains/jockestaxi.se/public_html
```

(räknat från hemkatalogen). Logga in med SSH och kör `ls domains/jockestaxi.se/`
för att bekräfta att `public_html` finns.

### 5. Lägg in GitHub-secrets

I GitHub-repot: **Settings → Secrets and variables → Actions → New repository secret**.
Skapa dessa fem:

| Namn              | Värde (exempel)                          |
|-------------------|------------------------------------------|
| `SSH_PRIVATE_KEY` | Hela innehållet i `~/.ssh/jockestaxi_deploy` (inkl. BEGIN/END-raderna) |
| `SSH_HOST`        | `ssh.jockestaxi.se` (ditt SSH-hostnamn)  |
| `SSH_PORT`        | `22`                                     |
| `SSH_USER`        | ditt Oderland-användarnamn               |
| `REMOTE_PATH`     | `domains/jockestaxi.se/public_html`      |

### 6. Slå på gratis SSL (Let's Encrypt)

I DirectAdmin: **SSL Certificates** → välj *Let's Encrypt* för `jockestaxi.se`
och `www.jockestaxi.se`. `.htaccess` tvingar sedan HTTPS + www automatiskt.

> När HTTPS bekräftat fungerar kan du avkommentera HSTS-raden i `.htaccess`.

---

## Daglig användning

Ändra något, testa lokalt och pusha — resten sköts av GitHub Actions:

```bash
npm install        # första gången
npm test           # kör HTML-, SEO- och länktester lokalt

git add .
git commit -m "Uppdatera telefonnummer"
git push           # → tester + deploy körs automatiskt
```

Följ körningen under fliken **Actions** i GitHub-repot.

### Köra sajten lokalt med DDEV

Apache + PHP 8.2 i container, så att `.htaccess` (redirects, 404-sida, headers) och
recensionsformuläret fungerar lokalt:

```bash
ddev start         # → https://jockestaxi.ddev.site
ddev launch        # öppnar sajten i webbläsaren
ddev mailpit       # visar mejl som formuläret skickat (de lämnar aldrig datorn)
ddev stop
```

Formuläret svarar `tack=1` och mejlet fångas av Mailpit i stället för att skickas
på riktigt. Validering, honeypot och spärr går att testa fullt ut.

Obs: Oderland kör LiteSpeed, inte Apache. `.htaccess` tolkas nästan likadant, men
kontrollera alltid ändrade headers mot livesajten efter deploy (`curl -sI`).

Konfigurationen ligger i `.ddev/config.yaml`. `.ddev/` exkluderas vid deploy.

Den äldre Lando-miljön (`.lando.yml`, `lando start` → http://jockestaxi.lndo.site)
finns kvar och fungerar på samma sätt, men där skickas inga mejl alls.

---

## Tester

`npm test` kör fyra kontroller:

| Kommando          | Vad den kollar                                            |
|-------------------|-----------------------------------------------------------|
| `npm run test:html` | Att HTML:en (index + 404) är giltig (`html-validate`)   |
| `npm run test:seo`  | Titel, meta description, canonical, `lang`, Open Graph, JSON-LD, att alla `#`-ankare pekar rätt, samt recensionsformulärets fält och honungsfälla |
| `npm run test:php`  | Serverlogiken i `review-lib.php`: honeypot, validering, ogiltig e-post, korrekt mejl och skydd mot header-injektion |
| `npm run test:links`| Inga brutna länkar/resurser (`linkinator`)              |

Kräver `node` och `php` (båda finns förinstallerade på GitHub-runnern `ubuntu-latest`).
Externa länkar (Facebook) och den ännu ej live-satta domänen hoppas över
i `.linkinator.config.json` tills de är riktiga.

> OBS: `test:php` testar *logiken* (via `review-lib.php`), men själva mejlutskicket
> (`mail()`) fungerar bara på en riktig PHP-server. Gör ett skarpt test av formuläret
> efter deploy till Oderland.

---

## Recensionsformulär (e-post)

Formuläret i Omdömen-sektionen POSTar till `send-review.php`, som mailar recensionen
till **info@jockestaxi.se** via serverns PHP `mail()`.

Innan det fungerar i skarpt läge:

1. **Skapa e-postkontot** `info@jockestaxi.se` i cPanel (*Email Accounts*). Både mottagare
   (`$TO`) och avsändare (`$FROM`) använder den adressen, så det räcker med ett konto.
2. Besökarens egen e-post (om den anges) sätts som `Reply-To` — tryck bara "Svara" för att
   mejla tillbaka. `From` är alltid @jockestaxi.se för att klara SPF/DKIM och inte fastna i skräpposten.
3. Skydd mot spam finns inbyggt: en dold honungsfälla + skydd mot header-injektion.

Vill du ändra mottagar-/avsändaradress: byt `$TO` / `$FROM` överst i `send-review.php`.

---

## Kvar att fylla i innan lansering

Sök på `FYLL-I` i `index.html`:
e-post (kontaktlistan), Facebook-länk, riktig domän samt riktiga omdömen. Lägg även till
en `og-image.png` (1200×630) i projektroten för snygg delning på sociala medier.
Telefonnummer (0722108050) och Instagram är redan hanterade.
