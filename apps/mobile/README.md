# PlantDex Mobile

## Browser visual workbench

Run `npx expo start --web` to preview the PlantDex map HUD, hex states, selection panel, layout, and motion in a browser while editing `src/`. The `MapWorld.web.tsx` file is deliberately a visual companion only: it does **not** validate Mapbox, location, or native rendering. Use the iOS/Android Expo development build for that.

## Native loop

With a valid `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` in `.env`, run `npx expo run:ios` once to create/install the development build. Then use `npx expo start --dev-client`; saved TypeScript changes Fast Refresh in the simulator.
