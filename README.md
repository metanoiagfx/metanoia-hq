# METANOIA Headquarters

Afzonderlijke Cloudflare Worker met een Engelse interface. De openbare code bevat alleen een publiceerbare sleutel. Supabase controleert toegang via actieve leden en rechten per rij. De bestaande website heeft eigen beheerrechten. Nieuwe HQ-leden krijgen die niet automatisch. Verleen geen toegang aan extra leden voordat de afgesproken rollen zijn getest.

## Gebruik

Log in met het bestaande bevestigde beheerdersaccount. Herladen of het verlopen van de sessie meldt je af. Sla wijzigingen eerst op. Oude lokale taken worden niet automatisch overgenomen.

- Overview toont open aanvragen, deadlines, voorraadmeldingen en betaalde bedragen exclusief btw. De bedragen zijn gebaseerd op handmatig geregistreerde facturen en uitgaven.
- Website Control Center leest klantgegevens. Controleer het bedrag en de btw voordat je een offerte goedkeurt. Publish quote maakt het goedgekeurde totaal zichtbaar in de database voor het klantportaal. Gastaanvragen hebben geen portaal. Controleer acceptatie voordat je een project start.
- Creative reserveert één voorraadartikel per project. Beschikbaar is de geregistreerde hoeveelheid minus alle gekoppelde projecten, ook na levering. Verwijderen van een project geeft de reservering vrij. Registreer aanvullingen bij Stock.
- Clip studio knipt lokaal in realtime in compatibele browsers. Wissel tijdens export niet van scherm.
- Trend Radar leest bij openen recente bronvideo’s. Dit is geen automatische meting van viraliteit. Sla ideeën op en werk ze uit via Plan remix.
- OMO toont regels voor prioriteiten. Er wordt geen betaalde AI aangeroepen. Reviewuitnodigingen openen een concept in de mailapp.

## Controle

Gebruik Node 24 en voer `npm test` uit. Start `node tests/server.js` en voer in een tweede terminal `python tests/ui.py` uit met Playwright, Chromium en ffmpeg. CHROME kan een eigen browserpad aanwijzen. De UI-test gebruikt gesimuleerde API-antwoorden. tests/access.sql controleert rechten in een transactie die wordt teruggedraaid. schema.sql bevat de reeds toegepaste uitbreiding en is geen opstartscript.

Cloudflare Workers serveert de login. Supabase controleert of het bevestigde e-mailadres en de account-ID bij elkaar horen. Beide accounts delen één werkruimte. Alleen de bestaande websitebeheerder heeft websitetoegang. Gebruik Resend confirmation bij een onbevestigd adres en keer na bevestiging terug naar de HQ-link. shared-access.sql is al toegepast.

## Aanvraag tot levering

Een nieuwe aanvraag levert een conceptofferte op. Vul het bedrag exclusief btw, het tarief en de klantgerichte toelichting in. Kies Approved en publiceer de offerte. Voor een accountklant kun je de persoonlijke link kopiëren of een e-mailconcept openen. De klant logt in op de offertepagina en accepteert of wijst af. Gastoffertes deel je zelf. Registreer de reactie onder Update.

Bij acceptatie ontstaan één project en één conceptfactuur. Reserveer de benodigde eenheden bij het project. Na afronding staat in Commercial een reviewactie klaar. In Operations kies je de verpakking bij het aanmaken van een Shipment. Het bedrag telt als betaalde omzet zodra je de factuur als Paid registreert. Automatische verzending van klantberichten vraagt een afzonderlijk ingerichte maildienst.

De databaseproef in tests/order-workflow.sql draait met fictieve klanten in een transactie die alle proefgegevens en mailwachtrij-items terugdraait. tests/customer-ui.py test de Nederlandse offertepagina met gesimuleerde API-antwoorden.
