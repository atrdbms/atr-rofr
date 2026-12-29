# RoFR Dashboard – Amrabad Tiger Reserve

Dashboard for Recognition of Forest Rights (Forest Rights Act, 2006) titles in Amrabad Tiger Reserve, Nagarkurnool District, Telangana.

**Live site:** https://atrdbms.github.io/atr-rofr/

## Pages
- **Dashboard** – key figures and charts (community, year, range, area class, section, mandal, age, habitations)
- **Map** – Google satellite / Esri imagery / street map with every title plotted from its coordinates; switchable layers for RoFR 2011, 2019 and 2023 claim boundaries (linked to sheet records), Compartment boundary (Reserve Forest) (simplified to ~6 m) and Beat boundary with beat names (same outlines as `assets/map/beats.js` in atr-dbms; update both together); compartment numbers from zoom 13; **Village survey numbers** (loaded from `forest-area-database/survey/` when switched on; made there); overlay of any other .kml file; live-location field mode (on a phone it shows the RoFR record of the claim you are standing in, or the nearest title with distance and direction, updating as you move); **Latitude / Longitude** boxes that move the map to a place and put a pin there (decimal degrees or degrees-minutes-seconds); historical imagery (Esri World Imagery Wayback back to 2014; Landsat scenes 1989–92 and 1973) with opacity slider; full-screen mode
- **Records** – beneficiary register, sortable, Download PDF (landscape A4) and CSV export of all sheet columns
- **Reports** – Download PDF (logos, active filters, key figures), summary tables (by Range, Year, Division, Section, Beat, Grampanchayat, Mandal, Habitation, Compartment, Community, Area class), Range × Community × Year table, data-quality checks, print

## Verification of claims
In a title's box on the map, and in the Verification column of the Records table, an officer can verify the claim: "Verified by" (the name registered in ATR-DBMS), and the points (a) to (h), each Yes or No. (a) and (b) Yes with (c) to (h) No gives "Verified and found in order (Claim is eligible)" in green; the same answers but (h) Yes give "Verified and found in order (Claim is eligible but encroachment)" in orange; any other answers give "Verified and claim is Not eligible" in red. Each entry is a new row in the tab `Verification` of the ROFR sheet, and the newest one counts. The register tab is never changed. Without internet the entry waits on the device and is sent the next time this page is open with internet. There is a Verification filter, a summary "By Verification", and the points are in the CSV export.

## Data
The Google Sheet `ROFR` (tab `ROFR`) is **Restricted**. The page reads it through `apps-script/Code.gs`, a Google Apps Script web app that runs in the sheet owner's account, after the user types the passcode. It reads again every 10 minutes while open.
The claim boundaries carry names and patta numbers, so they are kept in a private Drive file and come through the same script.
The passcode is the script property `PASSCODE` (Apps Script > Project Settings > Script properties). Never write it in this repository, which is public, and never put register rows or claim boundaries in the page.

## Without internet
- **ATR-DBMS app:** the page, boundaries, Sentinel-2 / Cartosat background and the last synced titles are kept by the app.
- **Ordinary browser:** `sw.js` keeps the page, boundaries and the Sentinel-2 map (about 12 MB) after one visit with internet. The titles and claim boundaries are kept encrypted in IndexedDB; the passcode opens them. The ATR-DBMS login still ends after 12 hours, and logging in again needs internet.
- When the passcode is changed, the saved titles are removed at the next visit with internet.
- Google, Esri and street map tiles are not saved by `sw.js` (their terms do not allow it).

## Files
- `sw.js` – offline copy for browsers; its tile list must match `assets/s2` in atr-dbms
- `index.html` – the complete, self-contained site (Leaflet 1.9.4, Chart.js 4.4.1, jsPDF 2.5.2 and jsPDF-AutoTable 3.8.4 inlined)
- `src/template.html` – readable source before logos, libraries and forest boundaries are inlined; make every change in both files
- `apps-script/Code.gs` – copy of the data service
