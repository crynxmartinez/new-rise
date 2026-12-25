import {
  festivalPage,
  festivalAt,
  enterFestival,
  claimPrize,
  prizeReady,
} from "./festival.js";
import { collectionPage, claimAlbum, recordAlbum } from "./collection.js";

// Connects festivals and the farm album to the quest window.
export function occasions(
  state,
  { button, open, refresh, say, commit, portrait },
) {
  const s = state.game;
  let announced;
  function finish(message, view) {
    commit();
    refresh();
    state.celebrate?.(message);
    open(view);
  }
  const commands = {
    enterFestival(i) {
      const error = enterFestival(s, Number(i));
      if (error) {
        say(error);
        open("festival");
      } else finish("Festival entry accepted", "festival");
    },
    claimPrize() {
      const prize = claimPrize(s);
      if (!prize) return open("festival");
      recordAlbum(s);
      finish("Festival prize · +" + prize + " gold", "festival");
    },
    claimAlbum(id) {
      const reward = claimAlbum(s, id);
      if (!reward) return open("collection");
      finish("Album page complete · +" + reward + " gold", "collection");
    },
  };
  return {
    page(view) {
      if (view === "festival") return festivalPage(s, button, portrait);
      if (view !== "collection") return null;
      if (recordAlbum(s)) commit();
      return collectionPage(s, button, portrait);
    },
    handle(cmd, i) {
      if (!Object.hasOwn(commands, cmd)) return false;
      commands[cmd](i);
      return true;
    },
    // Runs every few seconds. Speaks once per festival day, never over a menu.
    tick(now, busy) {
      if (recordAlbum(s)) s.valley.dirty = true;
      const event = festivalAt(s, now),
        key = event.cycle + event.phase;
      if (key === announced || busy) return;
      const first = announced === undefined;
      announced = key;
      if (prizeReady(s, now))
        return say(
          "Your " + event.name + " prize is ready · Tap the weather sign",
        );
      if (event.phase === "today" && s.valley.festival?.cycle !== event.cycle)
        return say(event.name + " is today · Tap the weather sign to enter");
      if (event.phase === "announced" && !first)
        say(event.name + " is in 2 days · Tap the weather sign to prepare");
    },
  };
}
