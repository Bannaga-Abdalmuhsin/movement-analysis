# Movement Performance, October–November 2026

The original historical dashboard is the default view and has its own original tabs and data. The new standalone performance view is accessible from the top-level Movement Performance tab, or via `?view=performance` on the existing site URL. Its filters do not affect the historical dashboard.

## Calculation and refresh

- Source: `Oct - Nov 2026 Movement POD(1).xlsx`, `KPI Sheet` (75 movements). Reporting month is the `Moved Date/Time` month; repeated COW IDs are distinct movements, not deduplicated assets.
- Actual duration is the cached `SLA` column (AB in revised workbook). The POD calculates it using the applicable reached, installation or alignment timestamp and the request timestamp. This is a reported-duration assessment, not a reconstructed BPM audit. 33 source rows lack a BPM request timestamp.
- Distance is normalized to km; radius bands are 0–200, >200–500, >500–1,000 and >1,000 km. All thresholds use a strict less-than comparison; exact target is a breach. Explicitly excluded records, contractual breaches marked Accepted in the final management comments column, and records without a valid SLA duration do not enter the compliance denominator. A timely Accepted movement remains met. No unplanned records were supplied.
- The final management comments column is used as an approval override only for breaches. The separate 75% allowance is not used. Dashboard, map, CSVs and PNGs show net breaches and hours after accepted exclusions; no monetary service-credit rate is supplied. The revised POD reconciles to 75 movements = 62 met + 13 accepted exclusions, with 100% compliance on assessed movements (October: 31 met, 8 excluded; November: 31 met, 5 excluded).
- The new data module contains aggregate movement counts and duration sums by month, relocation class, radius, origin region, destination region and vendor. No COW IDs, individual timestamps, site coordinates, site/location names or private comments are published by this addition.
- Geographic map: 13 administrative boundaries from Highcharts Map Collection (Natural Earth), grouped into the five POD operational regions; Northern Borders and Al Jawf are shown as North, with Tabuk in West. All geographic shading uses operational region volumes, not provincial measurements.

With a validated local workbook containing the same headers, regenerate the module using Python with `openpyxl`:

```sh
python scripts/build-movement-pod.py 'Oct - Nov 2026 Movement POD(1).xlsx' client/data/movementPerformance2026.ts
```

Validate the source workbook's current cached formulas before regenerating. The script intentionally selects moved dates in October and November 2026. The eight threshold values and scope can be revised in the script for an approved contract/period change. Run `pnpm test` and the existing GitHub Pages workflow after any change. Keep the raw workbook outside the public repository.
