// Hall.sound — the hall's background music with the sea very softly behind it,
// and the small sounds things make (2026-12-24). Needs hall-core.js.
//
// Hall.sound.create({ settings }) -> sound
//   sound.unlock()       call from a tap, click or key press: browsers allow no sound before one.
//                        Starts the music unless muted; safe to call again and again.
//   sound.muted          remembered in this browser; before a choice, the site option hallSoundDefault
//   sound.setMuted(on)
//   sound.play(name)     'step' 'absorb' 'flower' 'sit' 'eat' 'gift' 'greet' 'door' 'pop'
//                        Never throws and never waits; silent when muted or not unlocked.
//   sound.dispose()
// Volumes: site options hallMusicVolume and hallWaveVolume (0-100). The page
// going to the background pauses everything; coming back resumes it.
//
// THIS IS THE SKELETON'S STAND-IN: silent.
"use strict";
(function (H) {
  const KEY = 'weavo.hall.muted';
  H.sound = { create };

  function create({ settings }) {
    let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    return {
      muted: saved == null ? settings.hallSoundDefault === false : saved === '1',
      unlock() {}, play() {}, dispose() {},
      setMuted(on) { this.muted = !!on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* private mode */ } },
    };
  }
})(window.Hall);
