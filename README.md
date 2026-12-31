# Počasie z piatich modelov

Webová appka, ktorá ukazuje strednú hodnotu piatich meteorologických modelov (ECMWF, ICON, Météo-France, UK Met Office, GFS) a to, nakoľko sa zhodujú. Pridáva úradné výstrahy a mapu so štyrmi vrstvami: zrážky (radar a predpoveď), teplota, kvalita ovzdušia a vietor, na ďalší deň a na dni potom.

Dáta: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), výstrahy [MeteoAlarm](https://meteoalarm.org/) a [GeoSphere Austria](https://warnungen.zamg.at/) (CC BY 4.0), radar [RainViewer](https://www.rainviewer.com/), predpoveď na mape DMI (ďalší deň), ECMWF (ďalšie dni) a CAMS (ovzdušie) z otvorených súborov Open-Meteo, názov polohy [BigDataCloud](https://www.bigdatacloud.com/).

Poloha sa zdrojom posiela na tri desatinné miesta (asi 100 m), lebo v horách by zaokrúhlenie na kilometer mohlo znamenať inú nadmorskú výšku a teplotu. Miesta a nastavenia ostávajú len v telefóne.

## Vydanie novej verzie

1. V `app.js` zvýš `const VERSION` o 1 a pushni do `main`.
2. Po zverejnení over, že `app.js?check` na internete má nové číslo a súbory sú zhodné s projektom.

Appka verziu porovnáva sama a ponúkne lištu na aktualizáciu. Sama sa nikdy neobnoví.
