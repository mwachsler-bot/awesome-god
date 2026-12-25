(() => {
  const ARTIST = "McModeh";
  const ALBUM = "Awesome God";
  const COVER = "./media/awesome_god_cover.jpg";

  const tracks = [
    {
      title: "Awesome God",
      src: "./media/01_awesome_god.mp3",
      duration: 426.44898,
      durationLabel: "7:06",
    },
    {
      title: "Mizmor L'Todah",
      src: "./media/02_mizmor_ltodah.mp3",
      duration: 312.842449,
      durationLabel: "5:13",
    },
    {
      title: "Sabbath, Day of Rest",
      src: "./media/03_sabbath_day_of_rest.mp3",
      duration: 332.460408,
      durationLabel: "5:32",
    },
    {
      title: "Bedtime Prayer",
      src: "./media/04_bedtime_prayer.mp3",
      duration: 326.16,
      durationLabel: "5:26",
    },
    {
      title: "Generation of Dispersion",
      src: "./media/05_generation_of_dispersion.mp3",
      duration: 303.624,
      durationLabel: "5:03",
    },
    {
      title: "David and Goliath",
      src: "./media/06_david_and_goliath.mp3",
      duration: 346.56,
      durationLabel: "5:46",
    },
    {
      title: "Crossing the Sea",
      src: "./media/07_crossing_the_sea.mp3",
      duration: 342.96,
      durationLabel: "5:42",
    },
    {
      title: "Yehi Ratzon (יהי רצון)",
      src: "./media/08_yehi_ratzon.mp3",
      duration: 340.032,
      durationLabel: "5:40",
    },
  ];

  const audio = document.getElementById("audio");
  const playBtn = document.getElementById("play-btn");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const shuffleBtn = document.getElementById("shuffle-btn");
  const repeatBtn = document.getElementById("repeat-btn");
  const seek = document.getElementById("seek");
  const volume = document.getElementById("volume");
  const elapsedEl = document.getElementById("elapsed");
  const remainingEl = document.getElementById("remaining");
  const trackTitleEl = document.getElementById("track-title");
  const nowKickerEl = document.getElementById("now-kicker");
  const tracklistEl = document.getElementById("tracklist");
  const shareBtn = document.getElementById("share-btn");
  const shareLabel = document.getElementById("share-label");
  const toast = document.getElementById("toast");

  let currentIndex = 0;
  let shuffleOn = false;
  let repeatAll = false;
  let seeking = false;
  let order = tracks.map((_, index) => index);
  let orderPos = 0;
  let history = [];
  let toastTimer = 0;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function currentTrack() {
    return tracks[currentIndex];
  }

  function durationOf(track = currentTrack()) {
    const live = audio.duration;
    if (Number.isFinite(live) && live > 0 && currentTrack() === track) return live;
    return track.duration;
  }

  function shuffleArray(values) {
    const copy = values.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function rebuildOrder(keepCurrent) {
    const indices = tracks.map((_, index) => index);
    if (!shuffleOn) {
      order = indices;
      orderPos = keepCurrent ? currentIndex : 0;
      return;
    }
    const rest = indices.filter((index) => index !== currentIndex);
    order = [currentIndex, ...shuffleArray(rest)];
    orderPos = 0;
  }

  function setProgressFill(el, ratio) {
    const pct = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    el.style.setProperty("--progress", pct);
  }

  function updateSeekUi() {
    const duration = durationOf();
    const current = seeking ? Number(seek.value) / 1000 * duration : audio.currentTime || 0;
    const remaining = Math.max(duration - current, 0);
    elapsedEl.textContent = formatTime(current);
    remainingEl.textContent = `-${formatTime(remaining)}`;
    if (!seeking) {
      seek.value = duration ? String(Math.round((current / duration) * 1000)) : "0";
    }
    seek.setAttribute("aria-valuemax", String(Math.round(duration)));
    seek.setAttribute("aria-valuenow", String(Math.round(current)));
    seek.setAttribute("aria-valuetext", `${formatTime(current)} of ${formatTime(duration)}`);
    setProgressFill(seek, duration ? current / duration : 0);
  }

  function renderTracklist() {
    tracklistEl.innerHTML = "";
    tracks.forEach((track, index) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "track";
      button.dataset.index = String(index);
      button.innerHTML = `
        <span class="track-index">${index + 1}.</span>
        <span class="track-name">${track.title}</span>
        <span class="eq" aria-hidden="true"><span></span><span></span><span></span></span>
        <span class="track-duration">${track.durationLabel}</span>
      `;
      button.addEventListener("click", () => {
        playTrack(index, { autoplay: true, recordHistory: true });
      });
      item.appendChild(button);
      tracklistEl.appendChild(item);
    });
    syncTracklist();
  }

  function syncTracklist() {
    const playing = !audio.paused && !audio.ended;
    [...tracklistEl.querySelectorAll(".track")].forEach((button) => {
      const index = Number(button.dataset.index);
      const active = index === currentIndex;
      button.classList.toggle("is-active", active);
      button.classList.toggle("is-playing", active && playing);
      button.setAttribute("aria-current", active ? "true" : "false");
      const title = tracks[index].title;
      button.setAttribute(
        "aria-label",
        active && playing ? `${index + 1}. ${title}, playing` : `${index + 1}. ${title}`
      );
    });
  }

  function updatePlayUi() {
    const playing = !audio.paused && !audio.ended;
    playBtn.classList.toggle("is-playing", playing);
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    nowKickerEl.textContent = playing ? "Now playing" : audio.currentTime > 0 ? "Paused" : "Ready to play";
    trackTitleEl.textContent = currentTrack().title;
    syncTracklist();
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    }
  }

  function absoluteUrl(path) {
    return new URL(path, window.location.href).href;
  }

  function updateMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const track = currentTrack();
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: ARTIST,
      album: ALBUM,
      artwork: [
        { src: absoluteUrl(COVER), sizes: "1500x1500", type: "image/jpeg" },
        { src: absoluteUrl(COVER), sizes: "512x512", type: "image/jpeg" },
      ],
    });
    updatePositionState();
  }

  function updatePositionState() {
    if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setPositionState !== "function") {
      return;
    }
    const duration = durationOf();
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(audio.currentTime || 0, duration),
      });
    } catch {
      // Some browsers reject position updates before playback starts.
    }
  }

  function bindMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const handlers = {
      play: () => {
        playCurrent();
      },
      pause: () => {
        audio.pause();
      },
      previoustrack: () => {
        previousTrack();
      },
      nexttrack: () => {
        nextTrack({ autoplay: true });
      },
      seekto: (details) => {
        if (details.seekTime == null) return;
        audio.currentTime = details.seekTime;
        updateSeekUi();
        updatePositionState();
      },
      seekbackward: (details) => {
        const skip = details.seekOffset || 10;
        audio.currentTime = Math.max((audio.currentTime || 0) - skip, 0);
        updateSeekUi();
      },
      seekforward: (details) => {
        const skip = details.seekOffset || 10;
        audio.currentTime = Math.min((audio.currentTime || 0) + skip, durationOf());
        updateSeekUi();
      },
    };
    Object.entries(handlers).forEach(([action, handler]) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this browser.
      }
    });
  }

  async function playCurrent() {
    try {
      await audio.play();
    } catch {
      updatePlayUi();
    }
  }

  function loadTrack(index) {
    currentIndex = index;
    const track = currentTrack();
    audio.src = track.src;
    audio.load();
    trackTitleEl.textContent = track.title;
    remainingEl.textContent = track.durationLabel;
    elapsedEl.textContent = "0:00";
    seek.value = "0";
    setProgressFill(seek, 0);
    updateMediaSession();
    syncTracklist();
  }

  function playTrack(index, { autoplay = true, recordHistory = false } = {}) {
    if (recordHistory && index !== currentIndex) history.push(currentIndex);
    if (shuffleOn) {
      const found = order.indexOf(index);
      if (found === -1) rebuildOrder(true);
      orderPos = Math.max(order.indexOf(index), 0);
    } else {
      orderPos = index;
    }
    loadTrack(index);
    if (autoplay) playCurrent();
    else updatePlayUi();
  }

  function nextIndex() {
    if (shuffleOn) {
      if (orderPos < order.length - 1) return order[orderPos + 1];
      if (!repeatAll) return null;
      rebuildOrder(true);
      const upcoming = order.find((index) => index !== currentIndex);
      return upcoming ?? currentIndex;
    }
    if (currentIndex < tracks.length - 1) return currentIndex + 1;
    return repeatAll ? 0 : null;
  }

  function previousIndex() {
    if (shuffleOn) {
      if (history.length) return history.pop();
      if (orderPos > 0) return order[orderPos - 1];
      return repeatAll ? order[order.length - 1] : currentIndex;
    }
    if (currentIndex > 0) return currentIndex - 1;
    return repeatAll ? tracks.length - 1 : 0;
  }

  function nextTrack({ autoplay = true } = {}) {
    const index = nextIndex();
    if (index == null) {
      audio.pause();
      audio.currentTime = 0;
      updatePlayUi();
      updateSeekUi();
      return;
    }
    playTrack(index, { autoplay, recordHistory: true });
  }

  function previousTrack() {
    if ((audio.currentTime || 0) > 3) {
      audio.currentTime = 0;
      updateSeekUi();
      updatePositionState();
      return;
    }
    const index = previousIndex();
    playTrack(index, { autoplay: true, recordHistory: false });
  }

  function togglePlay() {
    if (audio.paused || audio.ended) playCurrent();
    else audio.pause();
  }

  function showToast(message) {
    toast.hidden = false;
    toast.textContent = message;
    shareLabel.textContent = message === "Link copied" ? "Link copied" : "Share";
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
      shareLabel.textContent = "Share";
    }, 1800);
  }

  async function shareAlbum() {
    const url = window.location.href;
    const payload = {
      title: "Awesome God — McModeh",
      text: "Listen to Awesome God by McModeh.",
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch (error) {
        if (error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied");
    } catch {
      const helper = document.createElement("textarea");
      helper.value = url;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.left = "-9999px";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
      showToast("Link copied");
    }
  }

  playBtn.addEventListener("click", togglePlay);
  prevBtn.addEventListener("click", previousTrack);
  nextBtn.addEventListener("click", () => nextTrack({ autoplay: true }));
  shuffleBtn.addEventListener("click", () => {
    shuffleOn = !shuffleOn;
    shuffleBtn.setAttribute("aria-pressed", String(shuffleOn));
    rebuildOrder(true);
  });
  repeatBtn.addEventListener("click", () => {
    repeatAll = !repeatAll;
    repeatBtn.setAttribute("aria-pressed", String(repeatAll));
  });
  shareBtn.addEventListener("click", shareAlbum);

  seek.addEventListener("pointerdown", () => {
    seeking = true;
  });
  seek.addEventListener("input", () => {
    seeking = true;
    updateSeekUi();
  });
  const finishSeek = () => {
    if (!seeking) return;
    const duration = durationOf();
    audio.currentTime = (Number(seek.value) / 1000) * duration;
    seeking = false;
    updateSeekUi();
    updatePositionState();
  };
  seek.addEventListener("change", finishSeek);
  seek.addEventListener("pointerup", finishSeek);

  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
    setProgressFill(volume, audio.volume);
  });

  audio.addEventListener("play", updatePlayUi);
  audio.addEventListener("pause", updatePlayUi);
  audio.addEventListener("loadedmetadata", () => {
    updateSeekUi();
    updatePositionState();
  });
  audio.addEventListener("timeupdate", () => {
    if (!seeking) updateSeekUi();
    updatePositionState();
  });
  audio.addEventListener("ended", () => {
    nextTrack({ autoplay: true });
  });
  audio.addEventListener("error", () => {
    nowKickerEl.textContent = "Unable to play this track";
    updatePlayUi();
  });

  document.addEventListener("keydown", (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
    if (event.code === "Space") {
      event.preventDefault();
      togglePlay();
    } else if (event.code === "ArrowRight") {
      audio.currentTime = Math.min((audio.currentTime || 0) + 5, durationOf());
    } else if (event.code === "ArrowLeft") {
      audio.currentTime = Math.max((audio.currentTime || 0) - 5, 0);
    }
  });

  renderTracklist();
  rebuildOrder(true);
  loadTrack(0);
  audio.volume = Number(volume.value);
  setProgressFill(volume, audio.volume);
  bindMediaSession();
  updatePlayUi();
  updateSeekUi();
})();
