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
    fontSize: "3.2rem"
    fontWeight: 670
    lineHeight: 1.04
    letterSpacing: "-.035em"
  headline:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: "1.7rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-.035em"
  result-time:
    fontFamily: "Instrument Sans Variable, sans-serif"
    fontSize: "3.05rem"
    fontWeight: 660
    lineHeight: 1.12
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
  bar: "2px"
  field: "7px"
  button: "8px"
  calendar: "4px"
  panel: "12px"
spacing:
  panel-inset: "clamp(.875rem, 2vw, 1.5rem)"
  forecast-gap: "1.5rem"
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
    padding: ".2rem 0"
  recommendation-panel:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.on-pine}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel-inset}"
  mix-day-selected:
    backgroundColor: "{colors.selected-day}"
    textColor: "{colors.ink}"
    padding: ".6rem .7rem"
  calendar-day-selected:
    backgroundColor: "{colors.selected-date}"
    textColor: "{colors.ink}"
    rounded: "{rounded.calendar}"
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
- A seven-day charger calendar with a day timeline and exact booked times.

## Colors

Green identifies the brand and the confirmed booking action. Pine anchors the recommendation. Lime marks its chosen duration, clean-energy share and action. Warm paper is the page background. Lighter panel paper and thin green-grey rules separate working areas, with pale green fills marking selected days.

Wind, nuclear, solar, biomass, hydro, gas, imports, coal and other each have a dedicated chart color. Use the same mapping in the bar and its breakdown. An amber-brown dot marks a date with bookings, and rust text marks an error on light surfaces. Both states have a written equivalent.

The dark theme uses a deep green canvas (`#101a15`) with lighter green panels (`#19271f`), light text (`#e6eee7`) and a brighter green focus stroke (`#a9cf97`). The recommendation retains its pine surface and lime action. Use the semantic variables in `src/styles.css` so all labels and controls follow the chosen theme.

## Typography

Use the bundled variable Instrument Sans face with a sans-serif fallback. The page heading scales from 2rem on phones to 3.2rem on wider screens. Labels use sentence case. Use tabular figures for the recommended time and clean-energy and fuel percentages.

## Layout

Centre content within 1180px, with at least 2.5rem gutters at full width. Align the daily comparison and recommendation at the top. Place the selected day's chart and fuel breakdown together on the next row. Group the booking form, calendar and reservation list on one paper surface.

At 950px and below, reduce gutters to 1.5rem and narrow the gaps. At 780px, stack the comparison, recommended window and selected-day breakdown in that order. Use 1rem page gutters and put the calendar below the booking form. At 680px, move section links below the brand and preferences. At 420px, tighten the header and forecast table. Keep all six duration choices and all seven calendar dates visible in their rows.

## Elevation & Depth

Flat surfaces use background tone and one-pixel rules to show grouping. The recommendation uses the strongest surface contrast. Selected days and the calendar's booked-time area use quiet fills within the light panels.

## Shapes

Use 12px corners for the forecast, recommendation and booking panels, 8px for action buttons and 7px for fields. Calendar dates use 4px corners and generation bars use 2px corners. Forecast rows use straight rules, and the selected row has a tinted fill and a full outline.

## Components

- **Actions.** Use lime for “Use this time”, green for “Confirm booking”, and outlined buttons for retry, cancellation and calendar paging. Buttons and booking fields have a 44px baseline height. Show a 2px focus outline with a 3px offset, green on paper and lime on pine. Button color and border transitions take 150ms and are disabled with reduced motion.
- **Forecast day row.** Keep dates, proportional bars, coverage and clean share aligned to their column headings. Give the selected row a tinted fill and use the “Cleanest” label on the day with the highest available average.
- **Half-hour chart.** Use a 0–100% scale and mark missing intervals with dashes. A labelled native range control selects an interval and exposes its time and value as text. Display UTC offsets on clock-change days. Mark the portion of the recommended window that falls on the selected day and label it below the chart.
- **Recommendation.** Lead with the local date, 24-hour interval and average clean share. Place the one- to six-hour radio group below this result, followed by the action. Add the end date when the window crosses midnight and show the offsets when they differ.
- **Booking form and calendar.** Keep visible labels above fields and pair date and start time. Before confirmation, display the charger, the full interval in the browser's time zone and any conflict visible in the calendar. Show seven dates with weekday labels and give the date strip extra width on phones. The selected day has a pressed state. Show occupied blocks on a day timeline and place exact times in compact labels underneath. Put completed and cancelled bookings in an expandable history.
- **Navigation and feedback.** Keep the brand, section links and preferences in the header. Put loading, empty and error text in the affected area so the user can connect the message with the forecast, calendar or booking action.

## Do's and Don'ts

- **Do** pair every generation bar with its interval count and expose the selected day's shares as text.
- **Do** show 24-hour times in the browser's time zone. Label the forecast's grouping by UK date.
- **Do** give selected, busy and error states a text label or accessible name alongside their color treatment.
