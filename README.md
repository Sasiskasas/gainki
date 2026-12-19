# Gainki

Gainki is a local-first strength training tracker built with React, TypeScript and Vite. Its dashboard pairs Mount Fuji and Japanese print illustrations with a weekly training calendar. Open **Start workout** to log the featured routine, or choose **Workout → Start empty workout** to build a session as you go.

## Getting started

Use Node.js 22.12+ or 24 and npm. No server account or API keys are needed.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To run the production build locally, use `npm run build` and `npm run preview`. For static hosting, serve the contents of `dist/` at the site root. Navigation uses hash routes.

## Your first workout

- Three editable routines are included. Change the exercises, set targets and weights under **More → Routines**. The starter weights are examples in kilograms. Adjust them for your training. For bodyweight movements, enter zero for added weight.
- Switch between **Overview** and **Focus** as you train. Both views use the same sets, notes, selection and rest timer. Tap the set number to edit any field, including hidden fields. **Finish workout** saves completed sets after confirmation.
- Use **Discover** to search 55 exercises, browse by equipment or rotate the 3D figure and select a muscle. Routine details and Progress also have muscle coverage views. The model illustrates training groups and simplifies the underlying anatomy.
- Open **Settings** to rename the sample profile and change the weekly goal. **Remove sample workouts** deletes only the 20 example sessions. While present, they appear in the dashboard, history and analytics. The logger distinguishes examples from your own previous performance and excludes samples from automatic previous-set values, progression tips and completion records.

## Personalization

Use the sliders near a component, or select any of the ten sections under **Settings**. Each section has Compact, Standard, Advanced and Custom presets. Changes are staged in a preview until you choose **Apply**. Editing a setting automatically makes the configuration Custom. The reset menu offers the previous base preset, app defaults and, where applicable, restored inheritance.

For each setting, the most specific applicable value wins. Gainki starts with app defaults, then applies global, exercise type, individual exercise, routine and current workout preferences. The **Apply to** selector shows relevant scopes. A reset arrow clears just that override. Hiding a field leaves recorded values intact. For navigation, select three to five destinations. Other pages stay in **More** and an active workout has a separate resume action.

Haptics and keeping the display awake depend on device capabilities and browser permissions. Screen wake lock needs a secure context. Timers use absolute deadlines so remaining time survives reloads. Background tabs can delay feedback until the browser resumes.

## Data and backups

Gainki saves your profile, routines, preferences, history and current workout to this browser's local storage under `gainki.v1`. There is no account sync. Different browser profiles, devices and site origins have separate data.

Use **Settings → Data and backups → Export backup** before clearing browser data or switching devices. Keep the JSON file private. **Restore backup** validates it and replaces the local data after confirmation. A backup can include an in-progress workout and its timer.

## Checks

```sh
npm test
npm run test:browser
npm run build
```

The browser suite uses Playwright Core and starts its own local Vite server. Set `CHROMIUM_PATH` to your browser executable if Chromium or Chrome is outside the standard Linux paths and a Playwright-managed browser isn't available.

## Code map

- `src/preferences.ts` defines presets and resolves sparse overrides. `src/Settings.tsx` contains the scoped editor, preview and backup controls.
- `src/App.tsx` coordinates navigation and persisted state. `src/data.ts` builds workouts and validates imports.
- `src/workoutModel.ts`, `src/Workout.tsx`, `src/ExerciseCard.tsx` and `src/WorkoutControls.tsx` handle logging, rest and completion.
- `src/Discover.tsx` loads on demand. The exercise catalog is shared with logging and routines. `src/AnatomyViewer.tsx` separately loads the Three.js geometry and on-demand canvas renderer only when a model is shown.
- `src/History.tsx` contains session history, charts, muscle coverage and records. Volume sums added weight times reps for completed sets. The Progress view counts primary muscles. Routine coverage also credits half a set to each secondary muscle.
