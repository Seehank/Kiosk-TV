# TV menu: nasadenie

Potrebné: PHP 7.4 alebo novšie, HTTPS. Databáza netreba. Funguje na subdoméne aj v priečinku (všetky cesty sú relatívne).

1. Priečinok `sprava-premenuj` premenuj na vlastný, ťažko uhádnuteľný názov. Bude to adresa správy, nikam ju nezverejňuj.
   Potom nahraj celý obsah priečinka `tv-menu` do koreňa novej subdomény (aj skryté súbory `.htaccess`).
2. Do `assets/img/` skopíruj 7 obrázkov podľa `assets/img/SEM-SKOPIRUJ.txt`.
3. Priečinky `data/` a `public/` musia byť zapisovateľné pre PHP.
4. Otvor `https://SUBDOMENA/<tvoj názov>/`. Potom si vo správcovi súborov otvor `data/setup-code.php`,
   opíš kód na stránku a zadaj mená a PIN-y hlavných účtov (jeden alebo dva).
5. V správe pridaj účty vedúcich, nastav im PIN a priraď prevádzky.
6. Skontroluj, že `https://SUBDOMENA/data/users.php` ukáže prázdnu stránku alebo zákaz.

## Adresy
- `/` výber obrazovky
- `/avion/fresh/`, `/avion/koliba-1/`, `/avion/koliba-2/` (rovnako `bory`, `eurovea`, `vivo`)
- správa: názov, ktorý si dal priečinku v kroku 1
- `/screens.json` zoznam pre inštalátor kiosku

## Pri neskoršej aktualizácii
Neprepisuj `data/` a `public/`, sú v nich účty, história a aktuálne menu.

## Ak sa zamknú účty
Vedúceho odomkne hlavný účet v správe, hlavný účet sa po dni odomkne sám.
Úplný reštart účtov: zmaž `data/users.php` a `data/sessions.php` a zopakuj krok 4.

Písmo Lato: licencia v `assets/fonts/LICENSE.txt` (SIL OFL).
