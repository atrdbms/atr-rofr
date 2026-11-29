# RoFR Dashboard – Amrabad Tiger Reserve

Dashboard for Recognition of Forest Rights (Forest Rights Act, 2006) titles in Amrabad Tiger Reserve, Nagarkurnool District, Telangana.

**Live site:** https://atrdbms.github.io/atr-rofr/

## Pages
- **Dashboard** – key figures and charts (community, year, range, area class, section, mandal, age, habitations)
- **Map** – Google satellite / Esri imagery / street map with every title plotted from its coordinates; switchable layers for RoFR 2011, 2019 and 2023 claim boundaries (linked to sheet records), Compartment boundary (Reserve Forest) (simplified to ~6 m); overlay of any other .kml file; live-location field mode (on a phone it shows the RoFR record of the claim you are standing in, or the nearest title with distance and direction, updating as you move); historical imagery (Esri World Imagery Wayback back to 2014; Landsat scenes 2004, 2001, 1989–92, 1973; NASA MODIS daily 250 m back to 2000) with opacity slider; full-screen mode
- **Records** – beneficiary register, sortable, Download PDF (landscape A4) and CSV export of all sheet columns
- **Reports** – Download PDF (logos, active filters, key figures), summary tables (by Range, Year, Division, Section, Beat, Grampanchayat, Mandal, Habitation, Compartment, Community, Area class), Range × Community × Year table, data-quality checks, print

## Data
The page reads the Google Sheet `ROFR` (tab `ROFR`) every time it opens and every 10 minutes while open.
The sheet must be shared as **Anyone with the link can view** for live sync to work.
If the sheet can't be reached, the page falls back to the snapshot embedded in `index.html` (28 Nov 2026).

## Files
- `index.html` – the complete, self-contained site (Leaflet 1.9.4, Chart.js 4.4.1, jsPDF 2.5.2 and jsPDF-AutoTable 3.8.4 inlined)
- `src/template.html` – readable source before logos, libraries and data snapshot are inlined
