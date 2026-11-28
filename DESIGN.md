---
name: Green Current
description: Electricity forecasts and charger bookings for drivers in Great Britain.
colors:
  green: "#244b36"
  pine: "#153628"
  lime: "#d2ed93"
  focus: "#39704d"
  ink: "#182820"
  muted: "#52635a"
  line: "#d5ddd2"
  warm-paper: "#f5f6ef"
  panel-paper: "#fcfdf8"
  on-pine: "#f5f8eb"
  on-green: "#ffffff"
  selected-day: "#edf2e5"
  selected-date: "#eaf0e0"
  field-line: "#768b7c"
  occupied: "#7d4f27"
  error: "#8c311c"
  wind: "#39684f"
  nuclear: "#71915f"
  solar: "#d2a542"
  biomass: "#92af73"
  hydro: "#5f9892"
  gas: "#9a9388"
  imports: "#beb2a4"
  coal: "#605d52"
  other: "#d9d2c4"
typography:
  display:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 690
    lineHeight: 1.02
    letterSpacing: "-.035em"
  headline:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: "1.7rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-.035em"
  result-time:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: "2.45rem"
    fontWeight: 660
    lineHeight: 1.16
    letterSpacing: "-.04em"
  body:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: ".95rem"
    lineHeight: 1.45
  label:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: ".9rem"
    fontWeight: 650
rounded:
  bar: "3px"
  field: "7px"
  button: "8px"
  row: "9px"
  panel: "15px"
spacing:
  panel-inset: "1.65rem"
  forecast-gap: "1.35rem"
  booking-gap: "2rem"
  field-gap: ".85rem"
  control-height: "44px"
components:
  button-lime:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.pine}"
    rounded: "{rounded.button}"
    height: "{spacing.control-height}"
    width: "100%"
    padding: ".55rem .85rem"
  button-primary:
    backgroundColor: "{colors.green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.button}"
    height: "{spacing.control-height}"
    padding: ".55rem .85rem"
  button-secondary:
    backgroundColor: "{colors.panel-paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "{spacing.control-height}"
    padding: ".55rem .85rem"
  button-secondary-pine:
    backgroundColor: "transparent"
    textColor: "#f3f8ec"
    rounded: "{rounded.button}"
    height: "{spacing.control-height}"
    padding: ".55rem .85rem"
  field:
    backgroundColor: "{colors.panel-paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "{spacing.control-height}"
    width: "100%"
    padding: "0 .66rem"
  navigation:
    typography: "{typography.label}"
    textColor: "{colors.ink}"
  time-zone-label:
    textColor: "{colors.muted}"
    rounded: "{rounded.field}"
    padding: ".5rem .72rem"
  recommendation-panel:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.on-pine}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel-inset}"
  mix-day-selected:
    backgroundColor: "{colors.selected-day}"
    textColor: "{colors.ink}"
    rounded: "{rounded.row}"
    padding: ".76rem .7rem"
  calendar-day-selected:
    backgroundColor: "{colors.selected-date}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: ".5rem 0"
---

# Design System: Green Current

## Overview

**Creative North Star**

A readable forecast you can act on.

Green Current uses light paper surfaces for comparing generation and managing bookings. A dark pine panel gives the recommended time a distinct place in the forecast. The interface supports a quick decision with aligned readings, plain labels and explicit data coverage.

**Key Characteristics**

- Proportional generation bars with a labelled source breakdown.
- A lime forecast action and a green booking confirmation.
- A seven-day charger calendar with a written list of booked times.

## Colors

Green identifies the brand and the confirmed booking action. Pine anchors the recommendation. Lime marks its chosen duration, clean-energy share and action. Warm paper is the page background. Lighter panel paper and thin green-grey rules separate working areas, with pale green fills marking selected days.

Wind, nuclear, solar, biomass, hydro, gas, imports, coal and other each have a dedicated chart color. Use the same mapping in the bar and its breakdown. An amber-brown dot marks a date with bookings, and rust text marks an error on light surfaces. Both states have a written equivalent.

The dark theme uses a deep green canvas (`#101a15`) with lighter green panels (`#19271f`), light text (`#e6eee7`) and a brighter green focus stroke (`#a9cf97`). The recommendation retains its pine surface and lime action. Use the semantic variables in `src/styles.css` so all labels and controls follow the chosen theme.

## Typography

Use the bundled variable Instrument Sans face with a sans-serif fallback. The page heading uses close tracking and steps from 3.5rem to 2.65rem at the single-column breakpoint. Section headings share that tracking. Labels use sentence case. Use tabular figures for the recommended time and clean-energy and fuel percentages.

## Layout

Centre content within 1180px, with 2.5rem page gutters at full width. The forecast grid gives the mix panel 1.92 shares of the available column space for every share given to the recommendation. The full-width booking panel puts the calendar beside the form, with bookings below both.

At 950px and below, reduce gutters to 1.5rem and narrow the gap between panels. At 780px and below, switch both grids to one column with 1rem page gutters and move the calendar divider above it. At 680px, move section links below the brand and preferences. At 420px, compact the header and panels and use two columns for the fuel breakdown. Keep all six duration choices and all seven calendar dates visible in their rows.

## Elevation & Depth

Flat surfaces use background tone and one-pixel rules to show grouping. The recommendation uses the strongest surface contrast. Selected days and the calendar's booked-time area use quiet fills within the light panels.

## Shapes

Use 15px corners for main panels, 8px for action buttons and icon tiles, and 7px for fields and calendar dates. Forecast rows use 9px corners. The generation bars use 3px corners, and occupancy indicators use a small circle.

## Components

- **Actions.** Use lime for “Use this time”, green for “Confirm booking”, and outlined buttons for retry, cancellation and calendar paging. Buttons and booking fields have a 44px baseline height. Show a 2px focus outline with a 3px offset, green on paper and lime on pine. Button color and border transitions take 150ms and are disabled with reduced motion.
- **Forecast day row.** Keep the date, proportional bar, available and expected intervals, and clean share aligned. Give the selected row a tinted fill and describe the cleanest available day with the leaf icon and “Cleanest” label. Show the selected day's fuel names and percentages beneath the comparison.
- **Half-hour chart.** Use a 0–100% scale and mark missing intervals with dashes. A labelled native range control selects an interval and exposes its time and value as text. Display UTC offsets on clock-change days.
- **Recommendation.** Present the one- to six-hour choices as a labelled radio group. Put the local date, 24-hour interval and average clean share together above the forecast action. Add the end date when the window crosses midnight and show the offsets when they differ.
- **Booking form and calendar.** Keep visible labels above fields, pair date and start time, and display UK local time alongside the native controls. Show the charger’s rolling seven-day range with weekday and date labels. The selected day has a pressed state, and the detail area lists its booked intervals or explains that it has none.
- **Navigation and feedback.** Keep the brand, section links and preferences in the header. Put loading, empty and error text in the affected area so the user can connect the message with the forecast, calendar or booking action.

## Do's and Don'ts

- **Do** pair every generation bar with its interval count and expose the selected day's shares as text.
- **Do** show UK local dates and 24-hour times in application-formatted results.
- **Do** give selected, busy and error states a text label or accessible name alongside their color treatment.
