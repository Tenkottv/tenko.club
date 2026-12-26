# 3. Play short sounds on the desktop

I use one Web Audio context per page, created on interaction. I sampled a dry mechanical click and shaped the cues with pitch changes, timing and short tones. I keep the source effects in site/sounds as mono 24 kHz PCM16 WAV files with 44-byte headers. The build validates the format and embeds the samples. I decode each cue once on first use and stop the previous source to prevent overlapping bursts. I keep the mute preference in local storage under tenko.sound.

I considered separate audio requests, but those can delay the first click. A synthesiser alone was less convincing for mechanical sounds. I measured the cost with `gzip -cn dist/app.js | wc -c` after building main and the feature. The result grew from 8,119 to 57,151 bytes. I added no runtime dependencies or analytics.

The browser may restrict playback. If the audio device fails I disable the speaker and log sound_unavailable in the console. The catalogue remains usable. I check the real device state, cue duration and mute behaviour in a browser and simulate failures in the tests. I can revert the change through a pull request without a data migration.

I checked [Web Audio playback](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume) and [sample scheduling](https://developer.mozilla.org/en-US/docs/Web/API/AudioScheduledSourceNode/start).
