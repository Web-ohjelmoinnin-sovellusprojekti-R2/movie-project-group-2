# Vaatimusmäärittely: Elokuvayhteisö  

 

**Versio:** 1.2   

**Päivämäärä:** 10.12.2026   

**Laatija:** Projektiryhmä   

**Tila:** Luonnos – vaatii asiakkaan katselmoinnin ja hyväksynnän   

 

> Tämä on elokuva-harrastajille suunnatun verkkopalvelun vaatimusmäärittely.  

 

--- 

 

## 1. Tausta ja tavoite 

 

Käyttäjillä ei ole nykyisin riittävästi aikaa kokoontua yhteen katsomaan elokuvia entiseen tapaan. Vaikka heillä on ryhmiä, joissa elokuvista keskustellaan, on hankala muistaa, mitä elokuvia kukin on suositellut. 

 

**Tavoite:** Luoda elokuva-harrastajille suunnattu verkkopalvelu, jossa elokuvien löytäminen, niistä keskustelu ja arvostelujen jakaminen ryhmissä on helppoa ja vaivatonta. Palvelun tarkoituksena ei ole suoratoistaa elokuvia, vaan toimia yhteisöllisenä alustana ja muistilistana. 

 

**Onnistumisen mittarit (sovittava asiakkaan kanssa):** 

* Käyttäjä pääsee selaamaan ja hakemaan elokuvia välittömästi ilman pakollista rekisteröitymistä/kirjautumista. 

* Käyttäjä voi perustaa ryhmän/ryhmiä, liittyä ryhmiin kutsua jäseniä ja hallinnoida ryhmän yhteistä toivelistaa ja keskustelua. 

* Palvelu toimii sujuvasti sekä työpöytä- että mobiiliselaimella. 

 

--- 

 

## 2. Käyttäjät ja roolit 

 

| Rooli | Tarve | Oikeudet | 
|---|---|---| 
| **Kirjautumaton vierailija** | Selailla ajankohtaisia elokuvia, lukea julkisia arvosteluja ja hakea teatteriesityksiä. | Selaus- ja hakuoikeudet; ei voi kirjoittaa arvosteluja eikä liittyä ryhmiin. | 
| **Kirjautunut käyttäjä** | Kirjoittaa arvosteluja, hallinnoida omia/yhteisiä toivelistoja, perustaa ryhmiä ja keskustella ryhmissä. | Vierailijan oikeuksien lisäksi arvostelujen luonti (julkinen/ryhmä), toivelistojen hallinta, ryhmien luonti ja niihin liittyminen. | 
| **Ryhmän ylläpitäjä (Admin)** | Hallinnoida ryhmän jäseniä, viestejä ja ryhmän yhteistä toivelistaa. | Käyttäjän oikeuksien lisäksi jäsenten poistaminen ryhmästä, viestien poistaminen sekä ryhmän yhteisen toivelistan muokkaus. | 

 

--- 

 

## 3. Käyttötilanne 

 

1. **Selaus ja haku:** Kirjautumaton käyttäjä saapuu sivustolle, näkee etusivulla ajankohtaiset elokuvat ja hakee tiettyä elokuvaa julkaisuvuoden tai näyttelijän perusteella. 

2. **Kirjautuminen ja arvostelu:** Käyttäjä kirjautuu sisään, antaa elokuvalle tähtiarvion (esim. 3.5/5) ja kirjoittaa sanallisen arvostelun. Hän päättää jättää arvostelun vain oman ryhmänsä näkyville. 

3. **Ryhmätoiminta ja keskustelu:** Käyttäjä avaa elokuvaruudun omassa ryhmässään ja lisää sen ryhmän toivelistalle. Ryhmän jäsenet keskustelevat elokuvan katsomisesta ryhmän chatissä. 

4. **Teatterinäytösten tarkistus:** Ryhmäläiset tarkistavat elokuvan sivulta, milloin elokuva pyörii elokuvateattereissa (esim. Finnkino). 

 

--- 

 

## 4. Toiminnalliset vaatimukset 

 

Jokaisella vaatimuksella on yksilöllinen tunniste. **Must** = ensimmäisen julkaisun (MVP) kannalta välttämätön, **Should** = tärkeä lisäominaisuus, **Could** = mahdollinen/tulevaisuuden idea. 

 

| ID | Vaatimus | Prioriteetti | 
|---|---|---| 
| **FR-01** | Käyttäjä voi selailla ja hakea elokuvia etusivulla ilman kirjautumista. | **Must** | 
| **FR-02** | Elokuvien tiedot (julisteet, perustiedot) haetaan ulkoisesta rajapinnasta (esim. TMDB). | **Must** | 
| **FR-03** | Elokuvia voi suodattaa julkaisuvuoden, näyttelijän tai muiden kriteerien mukaan. | **Must** |
| **FR-04** | Näyttelijän tiedot haetaan ulkoisesta rajapinnasta ja näytetään sivulla. | **Must** |
| **FR-05** | Käyttäjä voi rekisteröityä ja kirjautua palveluun. | **Must** | 
| **FR-06** | Kirjautunut käyttäjä voi antaa elokuvalle tähtiarvion (1–5 tähteä, puolikkaat tähdet sallittu) ja kirjoittaa arvostelun aikaleimalla. | **Must** | 
| **FR-07** | Käyttäjä voi valita, meneekö arvostelu julkiseksi vai pelkästään tiettyyn ryhmään. | **Must** | 
| **FR-08** | Käyttäjä voi luoda ryhmän (julkinen tai yksityinen) ja poistua ryhmästä. | **Must** | 
| **FR-09** | Ryhmän jäsenet voivat keskustella ryhmän sisäisessä chatissa (samaantapaan kuin Discord). | **Must** | 
| **FR-10** | Ryhmän ylläpitäjä voi poistaa käyttäjiä ja viestejä ryhmästä. Ryhmässä voi olla useita ylläpitäjiä. | **Must** | 
| **FR-11** | Käyttäjä voi luoda omia toivelistoja (watchlist) ja jakaa niitä muille. | **Must** | 
| **FR-12** | Ryhmäsivulla voidaan pitää yhteistä ryhmän toivelistaa, jota ryhmän ylläpitäjä voi hallinnoida. | **Should** | 
| **FR-13** | Palvelu näyttää elokuvien teatteriesitysajat (esim. Finnkino-integraatio). | **Should** | 
| **FR-14** | Käyttäjä voi muokata omaa profiiliaan (nimimerkki, sähköposti, salasana ja profiilikuva). | **Should** | 
| **FR-15** | AI-elokuva-avustaja: elokuvasuositukset tunnelman, kohtauksen kuvauksen tai käyttäjän aiemman arvosteluhistorian perusteella. | **Could** | 
| **FR-16** | Kaksivaiheinen tunnistautuminen (2FA) esimerkiksi sähköpostilla kirjautumisen yhteydessä. | **Could** | 

 

### 4.1 Tarkemmat hyväksymiskriteerit: FR-05 & FR-06 (Arvostelun jättäminen ja näkyvyys) 

 

* **Tilanne:** Kirjautunut käyttäjä avaa elokuvan tiedot. 

* **Kun:** Käyttäjä valitsee pistemäärän (esim. 4.5 tähteä), kirjoittaa arvostelun, valitsee näkyvyydeksi "Vain ryhmä X" ja painaa tallenna. 

* **Niin:** Arvostelu tallentuu aikaleiman kanssa. Arvostelu näkyy vain kyseisen ryhmän jäsenille, eikä se tule näkyviin julkisella sivulla kirjautumattomille käyttäjille. 

 

--- 

 

## 5. Ei-toiminnalliset vaatimukset 

 

| ID | Vaatimus | Todentaminen | 
|---|---|---| 
| **NFR-01** | **Mobiiliyhteensopivuus:** Käyttöliittymän tulee mukautua saumattomasti mobiililaitteiden näytöille (Responsive design). | Käyttöliittymätestaus eri näytönkoilla. | 
| **NFR-02** | **Kielituki:** Palvelun käyttöliittymä on lähtökohtaisesti suomeksi, ja arkkitehtuurin tulee tukea monikielisyyttä (englanti, ruotsi). | Lokalisointitestaus. | 
| **NFR-03** | **Ulkoasu:** Sivuston ulkoasun tulee olla siisti, selkeä ja asiallinen. | Asiakaskatselmus / UX-arviointi. | 
| **NFR-04** | **Tietoturva:** Salasanat tallennetaan turvallisesti tiivisteinä (hash),istunto suojataan HttpOnly JWT-evästeellä, syötteet validoidaan (Zod) ja pyyntömääriä rajoitetaan (rate limiting). Oikeudet tarkistetaan aina backendissä. | Koodikatselmus ja tietoturvatestaus. | 


--- 

 

 

## 6. Projektin rajaus 

 

**Ensimmäiseen julkaisuun (MVP) sisältyvät:** 

* Elokuvien selaus ja haku (TMDB-rajapinta). 

* Käyttäjärekisteröityminen ja kirjautuminen. Oman profiilin hallinta.

* Arvostelujen ja tähtiarvostelujen jättäminen (julkiset vs. ryhmäkohtaiset). 

* Ryhmien luonti, chatti ja ryhmän jäsenten hallinta. 

* Omat ja ryhmien toivelistat sekä katselulista (watchlist). 

* AI-elokuva-avustaja (suositukset tunnelman, kohtauksen kuvauksen tai oman arvosteluhistorian perusteella).

* Mobiiliystävällinen käyttöliittymä. 

* Kielituki (suomi ja englanti). 

 

**Rajauksen ulkopuolelle jätetään tässä vaiheessa:** 

* Elokuvien katselu. 

* Monimutkaiset maksutapahtumat tai teatterivaraukset. 

 

--- 

 

## 7. Toteutusjärjestys ja alustava viikkosuunnitelma 

 

| Viikko | Tavoite ja näytettävä tulos | 
|---|---| 
| **1** | Vaatimusmäärittely, tietokantakuvauksen viimeistely ja kehitysympäristön pystytys. | 
| **2** | Ulkoisen elokuvarajapinnan (TMDB) integraatio: elokuvien haku ja etusivun selaus toiminnassa. | 
| **3** | Käyttäjähallinta (rekisteröityminen, kirjautuminen) ja tietokannan perusrakenne. | 
| **4** | Arvostelut ja tähtiluokitukset: julkisten ja yksityisten arvostelujen tallennus ja näyttö. | 
| **5** | Ryhmätoiminnot: ryhmän luonti, jäsenyydet ja ryhmächat (viestintä). | 
| **6** | Toivelistat (Watchlists), elokuvateatteriaikataulujen integraatio ja mobiiliasettelun hiominen. | 
| **7** | Testaus, virheiden korjaus ja järjestelmän vakauttaminen. | 
| **8** | Dokumentaation viimeistely ja loppuesitys. | 

 

--- 

 

## 8. Definition of Done – milloin vaatimus on valmis? 

 

Vaatimus katsotaan valmiiksi vasta, kun seuraavat ehdot täyttyvät: 

- [ ] Toteutus vastaa hyväksyttyjä vaatimuksia ja hyväksymiskriteerejä. 

- [ ] Koodi on versiovalinnassa (GitHub), katselmoitu ja yhdistetty päähaaraan. 

- [ ] Automaattiset ja manuaaliset testit ovat menneet läpi. 

- [ ] Toiminnallisuus on testattu sekä työpöytä- että mobiiliselaimella. 

- [ ] Ominaisuus on julkaistu sovitussa testi-/tuotantoympäristössä. 

 

--- 

 

## 9. Hyväksyntä ja muutosten hallinta 

 

Tämä vaatimusmäärittely katselmoidaan yhdessä asiakkaan kanssa ennen toteutusvaiheen alkua. 

 
| Kenttä | Arvo | 
|---|---| 
| **Asiakkaan edustaja** | _________________________ | 
| **Hyväksytty versio** | _________________________ | 
| **Hyväksynnän päivämäärä** | _________________________ | 
| **Mahdolliset ehdot** | _________________________ | 

 

--- 

 

## 10. Versiohistoria 

 

| Versio | Päivämäärä | Muutos | 
|---|---|---| 
| **0.1** | 29.10.2026 | Ensimmäinen luonnos Word-muistiinpanojen pohjalta. | 
| **1.0** | 29.10.2026 | Vaatimusmäärittely muotoiltu standardiformaatin mukaisesti. |
| **1.1** | 13.11.2026 | Lisätty uusi ominaisuus vaatimusmäärittelyyn |
| **1.2** | 10.12.2026 | Lisätty AI-avustaja ja profiilin hallinta sekä päivitetty rajaus. |
 