# Kiosk TV (Merk)

Celý projekt pre TV menu reštaurácií. Od WordPressu je nezávislý a má dve časti:

1. **Menu systém** (`tv-menu/`), beží na `https://menu.bannet.sk/`: 12 TV obrazoviek, výber obrazovky a správa
   pre vedúcich. Obyčajné PHP, HTML a JavaScript, bez databázy.
2. **Kiosk** (`app/`, `tv/`): z televízora TCL s Android TV robí obrazovku s menu. Po zapnutí TV sa hneď otvorí appka
   **Merk Kiosk** na zvolenej obrazovke. Na TV ju nainštaluje inštalátor na Macu.

Vedúci v správe zverejní menu a TV si ho do pol minúty načíta sama. Adresa menu systému pre kiosk aj inštalátor je
v `base-url.txt`.

## Menu systém (`tv-menu/`)

| Adresa | Čo to je |
|---|---|
| `/` | výber prevádzky a obrazovky |
| `/avion/fresh/`, `/avion/koliba-1/`, `/avion/koliba-2/` | obrazovky, rovnako pre `bory`, `eurovea`, `vivo` |
| správa (názov priečinka si volí každý server) | úprava a zverejnenie menu, účty s PIN-om, história |
| `/screens.json` | zoznam obrazoviek, číta ho výber aj inštalátor |

Nasadenie krok po kroku je v [tv-menu/NAVOD.md](tv-menu/NAVOD.md). Treba vedieť:
- **7 obrázkov (3 pozadia a 4 logá) v repozitári nie je**, pridávajú sa zvlášť do `tv-menu/assets/img/`
  podľa [SEM-SKOPIRUJ.txt](tv-menu/assets/img/SEM-SKOPIRUJ.txt).
- Účty, PIN-y, prihlásenia a aktuálne menu sú len na serveri v `data/` a `public/`. Do gitu nepatria (stráži to `.gitignore`)
  a pri aktualizácii sa na serveri neprepisujú.

## Čo je v repozitári

| Priečinok / súbor | Čo to je |
|---|---|
| `tv-menu/` | Menu systém: obrazovky, výber, správa a API (`api.php`). Obsah sa nahráva do koreňa subdomény. |
| `base-url.txt` | Adresa menu systému pre kiosk a inštalátor. |
| `app/` | Android appka Merk Kiosk (Java, bez knižníc). Balík `sk.merk.kiosk`. |
| `tv/installer.py` | Inštalátor s oknom (v prehliadači): nájde TV na sieti, nainštaluje alebo vráti späť. |
| `Merk Kiosk Installer.app` / `.command` | Dvojklik spustí inštalátor (appku vytvorí `tools/make-installer-app.sh`). |
| `tv/provision.sh` | Inštalácia na jednu TV: `./provision.sh <IP>`. |
| `tv/undo.sh` | Vrátenie TV: `./undo.sh <IP> --apps --remove-app` (reklamy a telemetria ostanú vypnuté). |
| `tv/helper.sh` | Zapnutie / vypnutie pomocníka z počítača: `./helper.sh on|off <IP>`. |
| `tv/screen.sh` | Výber obrazovky z počítača: `./screen.sh <IP> <adresa stránky>`, bez adresy vypíše zvolenú. |
| `tv/debloat-list.txt` | Appky, ktoré sa na TV vypínajú (len vypnutie, nič sa nemaže). |
| `tv/tvbro-homepage.sh` | Nastaví v TV Bro domovskú stránku na výber obrazovky (klikaním podľa názvov, adresa cez schránku kiosku). |
| `release.sh` | Zostaví novú verziu, pripraví `dist/update.json` + APK a vydá ich na GitHube (TV si ich odtiaľ stiahnu). |
| `tools/cdp.mjs` | Ladenie: vypíše požiadavky a konzolu WebView (cez Chrome DevTools). |

## Ako appka funguje

- **Domovská obrazovka:** appka je HOME aktivita. TCL po zapnutí aj tak otvorí Google domov, preto
  appka obsahuje „pomocníka“ (`HomeWatch`, služba Prístupnosti), ktorý si všimne Google domov a vráti
  kiosk dopredu. Obsah obrazovky nečíta.
- **Výber obrazovky:** úvodná stránka menu systému. Prvá obrazovka otvorená z nej
  sa zapamätá. **3× Späť** = návrat na výber. **5× Späť** = vypne pomocníka (do ďalšieho otvorenia kiosku).
- **Obnovovanie:** o zmeny menu sa stará samotná stránka (malý dotaz raz za 30 s). Appka sa na nič nepýta, len raz za deň
  načíta stránku nanovo. Pri chybe servera skúša čoraz redšie, až raz za 5 min. Viac ako 20 načítaní za 30 s = 1 min pauza.
- **Adresa systému** je na jedinom mieste, `base-url.txt`. Zoznam prevádzok a obrazoviek je `<adresa>/screens.json`.
  Obrazovka uložená na starej adrese sa zahodí a kiosk ukáže výber.
- **Rozloženie 1920:** appka vykreslí stránku v šírke 1920 CSS px a zmenší ju na obrazovku, takže funguje
  pri hustote 213 aj 106.
- **Aktualizácie:** každých 6 h (prvá 1 až 3 min po štarte) appka prečíta `update.json` z najnovšieho
  vydania na GitHube (`github.com/Seehank/Kiosk-TV/releases/latest/download/update.json`); ak je tam vyšší
  `versionCode`, stiahne APK, overí SHA-256 a nainštaluje (Android sa opýta „Inštalovať?“). Po aktualizácii
  si appka pomocníka zapne sama (povolenie `WRITE_SECURE_SETTINGS`, udeľuje ho `provision.sh`).
- **Schránka pre inštalátor:** `adb shell am broadcast -n sk.merk.kiosk/.Clip --es text '<text>'` vloží text
  do schránky TV (povel smie poslať len ADB z počítača). Inštalátor tak vkladá adresu do TV Bro jedným Paste.
- **Výber obrazovky z počítača (od 1.17):** `adb shell am broadcast -f 32 -n sk.merk.kiosk/.Screen --es url '<adresa>'`
  uloží obrazovku a hneď ju ukáže. Povel smie poslať len ADB a prijme len obrazovky na adrese z `base-url.txt`.
- Každá požiadavka appky má User-Agent `MerkKiosk/<verzia>` a zapisuje sa do logu (`adb logcat | grep MerkKiosk`).

## Zostavenie a vydanie

Potrebné nástroje sú lokálne v `.toolchain/` (JDK 21, Android SDK, Gradle), nie v gite.
Podpisový kľúč je v `keystore/` a **nie je v gite**: bez neho sa nová verzia na TV nenainštaluje ako
aktualizácia. Zálohuj ho mimo počítača.

```bash
./release.sh 1.17      # zvýši versionCode, zostaví, pripraví dist/update.json + APK a vydá ich na GitHube
```

## Inštalácia na TV

Na TV raz ovládačom: Nastavenia → Zariadenie → Informácie → 7× *Zostava*, potom Pre vývojárov →
*Ladenie USB* zapnúť. Pri prvom pripojení na TV potvrdiť „Povoliť ladenie USB?“ (Vždy povoliť).
Potom dvojklik na `Merk Kiosk Installer.app` (alebo `.command`), pri TV vybrať prevádzku a obrazovku a dať *Nainštalovať*.
Na TV potom netreba nič klikať. Ak ostane „vybrať až na TV“, kiosk sa po štarte opýta. Na TV s kioskom 1.17+ sa dá
obrazovka zmeniť aj neskôr tlačidlom *Zmeniť obrazovku*. Zoznam obrazoviek je jeden dotaz na `screens.json`, najviac raz za 5 min.

Čo inštalácia urobí (`tv/provision.sh`), všetko vratné cez *Vrátiť späť*:
1. stiahne najnovšiu verziu kiosku z GitHubu (overí SHA-256); ak je v `dist/` na tomto Macu novšia, použije tú,
2. skontroluje model (UnionTV, Android 9),
3. nainštaluje kiosk a TV Bro, v TV Bro nastaví domovskú stránku menu systému (~1 min),
4. vypne appky z `debloat-list.txt`,
5. hustota obrazovky 106 (šírka ~1920 px ako na ostatných TV), bez šetriča, bez automatického vypínania,
6. kiosk ako domovská obrazovka, povolenie pre pomocníka, zapne pomocníka, vypne Google domov, reštartuje TV.

ADB: inštalátor si pri štarte stiahne najnovšie oficiálne ADB od Googlu (`tools/get-adb.sh`, platform-tools do `tools/platform-tools`, stiahne ho len keď chýba, `--update` hľadá novšie) a používa ho. Záložne ide cez čisto pythonový klient `tools/tvadb.py` (prevzatý z projektu couch-tv, MIT licencia, `tools/LICENSE-couch-tv`) vo vlastnom prostredí `.venv` (vytvorí sa samo).

Mac appka s ikonou: `./tools/make-installer-app.sh` vytvorí `Merk Kiosk Installer.app` (dvojklik). Inštalátor kontroluje model (UnionTV, Android 9), ukazuje verziu kiosku, pomocníka a stránku na obrazovke, a vedie históriu inštalácií v `tv/state/installs.csv`.

## Pravidlá

- WordPress sa nepoužíva. Nové vydanie `release.sh` odmietne, kým na adrese z `base-url.txt` nefunguje `screens.json`.
- Server chrániť: žiadne slučky, žiadne neštandardné požiadavky, pri chybe spomaliť.
- Všetko na TV je vratné (`undo.sh`).
