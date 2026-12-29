# Počasie z piatich modelov

Webová appka, ktorá ukazuje strednú hodnotu piatich meteorologických modelov (ECMWF, ICON, Météo-France, UK Met Office, GFS) a to, nakoľko sa zhodujú. Výstrahy nemá, tie sú na SHMÚ.

Dáta: [Open-Meteo](https://open-meteo.com/), CC BY 4.0.

## Vydanie novej verzie

1. V `app.js` zvýš `const VERSION` o 1 a pushni do `main`.
2. Po zverejnení over, že `app.js?check` na internete má nové číslo a súbory sú zhodné s projektom.

Appka verziu porovnáva sama a ponúkne lištu na aktualizáciu. Sama sa nikdy neobnoví.
