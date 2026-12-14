// The localStorage keys that Settings > Reset progress clears: stars and best scores (whole-song stars, best accuracy and the
// per-hand, per-section and per-keyboard bests), lessons, games, exercises, the course, Practice results, minutes played, the
// streak, recently played songs and guided practice progress, weak bars, phrase choice and short sessions.
// Everything else stays: settings, guided practice preferences (lumi.guided.mode/hand/rate), favourites (lumi.fav.*), practice
// bookmarks (lumi.bookmarks.*, made by the player like favourites), Jam sessions and drafts (lumi.jam*), added songs.
export const PROGRESS_KEY = /^lumi\.(best|bestacc|bestctx|game|lesson|lessonwatched|lessonpractised|exercise|course|practice|days|streak|recent|guided\.(progress|weak|section|session))(\.|$)/

export const isProgressKey = (key) => typeof key === 'string' && PROGRESS_KEY.test(key)
