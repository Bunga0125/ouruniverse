
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage,
  ref,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { firebaseConfig } from "./firebase-config.js";

// =====================================
// FIREBASE CONFIGURATION
// =====================================

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const storage = getStorage(firebaseApp);

const $ = (id) => document.getElementById(id);

const START_DATE = new Date("2025-04-12T00:00:00");

// =====================================
// CLOUDINARY CONFIGURATION
// =====================================

const CLOUDINARY_CLOUD_NAME = "pnvdeu4w";

const CLOUDINARY_UPLOAD_PRESET = "bunga_imam_upload";

const CLOUDINARY_MUSIC_UPLOAD_PRESET = "bunga_imam_music";

const CLOUDINARY_URL =
  `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;

const CLOUDINARY_MUSIC_URL =
  `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;

let currentUser = null;
let songs = [];
let songIndex = -1;

// =====================================
// ANNIVERSARY COUNTER
// =====================================

$("anniversaryDate").textContent =
  START_DATE.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

function updateCounter() {
  const total = Math.max(
    0,
    Math.floor((Date.now() - START_DATE.getTime()) / 1000)
  );

  $("days").textContent = Math.floor(total / 86400);

  $("hours").textContent = String(
    Math.floor((total % 86400) / 3600)
  ).padStart(2, "0");

  $("minutes").textContent = String(
    Math.floor((total % 3600) / 60)
  ).padStart(2, "0");

  $("seconds").textContent = String(total % 60).padStart(2, "0");
}

updateCounter();
setInterval(updateCounter, 1000);

// =====================================
// HELPER FUNCTIONS
// =====================================

function message(id, text) {
  $(id).textContent = text;
}

function dateLabel(value) {
  if (!value) return "—";

  const d = new Date(value);

  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });
}

function deleteButton(text, callback) {
  const b = document.createElement("button");

  b.className = "delete-button";
  b.textContent = text;

  b.addEventListener("click", callback);

  return b;
}

function emptyMessage(container, text) {
  const p = document.createElement("p");

  p.className = "empty";
  p.textContent = text;

  container.append(p);
}

// =====================================
// LOGIN
// =====================================

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  message("loginMessage", "Sedang masuk…");

  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    message("loginMessage", "");

  } catch (err) {
    console.error(err);

    message(
      "loginMessage",
      "Email atau password salah, atau akun belum dibuat."
    );
  }
});

$("logoutButton").addEventListener("click", () => {
  signOut(auth);
});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;

  $("loginScreen").classList.toggle("hidden", !!user);
  $("app").classList.toggle("hidden", !user);

  if (!user) {
    stopCurrentSong();
    return;
  }

  $("userEmail").textContent = user.email || "";

  try {
    await Promise.all([
      loadMemories(),
      loadProfiles(),
      loadFacts(),
      loadLetters(),
      loadTimeline(),
      loadSongs()
    ]);

  } catch (err) {
    console.error(err);

    alert(
      "Sebagian data gagal dimuat. Periksa koneksi dan Firebase Rules."
    );
  }
});

// =====================================
// CLOUDINARY UPLOAD
// FOTO DAN VIDEO KENANGAN
// =====================================

async function uploadToCloudinary(file) {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(CLOUDINARY_URL, {
    method: "POST",
    body: formData
  });

  const result = await response.json();

  if (!response.ok) {
    console.error("Cloudinary error:", result);

    throw new Error(
      result.error?.message || "Upload ke Cloudinary gagal."
    );
  }

  return result;
}

// =====================================
// MEMORY UPLOAD
// =====================================

$("memoryUpload").addEventListener("change", async (e) => {
  const files = Array.from(e.target.files || []);

  if (!files.length) return;

  const input = e.target;

  input.disabled = true;

  try {
    for (const file of files) {
      if (
        !file.type.startsWith("image/") &&
        !file.type.startsWith("video/")
      ) {
        continue;
      }

      try {
        const uploaded = await uploadToCloudinary(file);

        await addDoc(collection(db, "memories"), {
          name: file.name,

          type: file.type.startsWith("video/")
            ? "video"
            : "image",

          url: uploaded.secure_url,

          publicId: uploaded.public_id,

          resourceType: uploaded.resource_type,

          createdAt: serverTimestamp()
        });

      } catch (err) {
        console.error("Memory upload error:", err);

        alert(
          `Gagal mengunggah ${file.name}: ${err.message}`
        );

        break;
      }
    }

    await loadMemories();

  } finally {
    input.value = "";
    input.disabled = false;
  }
});

// =====================================
// LOAD MEMORY GALLERY
// =====================================

async function loadMemories() {
  const grid = $("memoryGallery");

  grid.replaceChildren();

  const snap = await getDocs(
    query(
      collection(db, "memories"),
      orderBy("createdAt", "desc")
    )
  );

  if (snap.empty) {
    emptyMessage(
      grid,
      "Your memories will live here. ♡"
    );

    return;
  }

  snap.forEach((entry) => {
    const data = entry.data();

    const card = document.createElement("article");
    card.className = "media-card";

    const media = document.createElement(
      data.type === "video" ? "video" : "img"
    );

    media.src = data.url;

    if (data.type === "video") {
      media.controls = true;
      media.preload = "metadata";
    } else {
      media.alt = data.name || "Our memory";
      media.loading = "lazy";
    }

    const name = document.createElement("p");

    name.textContent = data.name || "A little memory";

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const date = document.createElement("span");

    date.className = "tiny muted";

    date.textContent = data.createdAt?.toDate
      ? data.createdAt.toDate().toLocaleDateString("id-ID")
      : "";

    actions.append(
      date,
      deleteButton("Delete", async () => {
        if (
          !confirm("Hapus kenangan ini dari galeri kalian?")
        ) {
          return;
        }

        try {
          await deleteDoc(doc(db, "memories", entry.id));

          // File Cloudinary belum dihapus secara permanen.
          await loadMemories();

        } catch (err) {
          console.error(err);

          alert("Gagal menghapus kenangan.");
        }
      })
    );

    card.append(media, name, actions);

    grid.append(card);
  });
}

// =====================================
// PROFILE DETAILS
// =====================================

const profileFields = {
  me: [
    "myName",
    "myNickname",
    "myBirthday",
    "myFood",
    "myDrink",
    "myColor",
    "mySong",
    "myMovie",
    "myHobby",
    "myLikes",
    "myDislikes",
    "myDream",
    "myLoveLanguage"
  ],

  partner: [
    "partnerName",
    "partnerNickname",
    "partnerBirthday",
    "partnerFood",
    "partnerDrink",
    "partnerColor",
    "partnerSong",
    "partnerMovie",
    "partnerHobby",
    "partnerLikes",
    "partnerDislikes",
    "partnerDream",
    "partnerLoveLanguage"
  ]
};

const fieldLabels = [
  "Nama",
  "Nama panggilan",
  "Tanggal lahir",
  "Makanan favorit",
  "Minuman favorit",
  "Warna favorit",
  "Lagu favorit",
  "Film favorit",
  "Hobi",
  "Hal yang disukai",
  "Hal yang tidak disukai",
  "Impian / cita-cita",
  "Love language"
];

$("editProfilesButton").addEventListener("click", () => {
  $("profileEditor").classList.remove("hidden");

  $("profileEditor").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

$("cancelProfileEdit").addEventListener("click", () => {
  $("profileEditor").classList.add("hidden");
});

$("profileEditor").addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {};

  [
    ...profileFields.me,
    ...profileFields.partner
  ].forEach((id) => {
    data[id] = $(id).value.trim();
  });

  try {
    await setDoc(
      doc(db, "settings", "profiles"),
      data
    );

    message(
      "profileMessage",
      "Profil kalian berhasil disimpan. ♡"
    );

    await renderProfiles(data);

    $("profileEditor").classList.add("hidden");

  } catch (err) {
    console.error(err);

    message(
      "profileMessage",
      "Gagal menyimpan profil. Periksa Firebase Rules."
    );
  }
});

async function loadProfiles() {
  const snap = await getDoc(
    doc(db, "settings", "profiles")
  );

  const data = snap.exists()
    ? snap.data()
    : {};

  [
    ...profileFields.me,
    ...profileFields.partner
  ].forEach((id) => {
    $(id).value = data[id] || "";
  });

  await renderProfiles(data);
}

async function renderProfiles(data) {
  const display = $("profileDisplay");

  display.replaceChildren();

  const makeCard = (title, ids) => {
    const card = document.createElement("article");

    card.className = "profile-card";

    const h = document.createElement("h3");

    h.textContent = title;

    card.append(h);

    ids.forEach((id, i) => {
      const row = document.createElement("div");

      row.className = "profile-row";

      const label = document.createElement("strong");

      label.textContent = fieldLabels[i];

      const value = document.createElement("span");

      value.textContent = data[id] || "Belum diisi";

      row.append(label, value);

      card.append(row);
    });

    return card;
  };

  if (
    !Object.values(data).some(
      (v) => String(v || "").trim()
    )
  ) {
    emptyMessage(
      display,
      "Isi profil kalian untuk mulai menyimpan cerita kecil ini. ♡"
    );

    return;
  }

  display.append(
    makeCard("About me ♡", profileFields.me),
    makeCard(
      "About my favorite person ♡",
      profileFields.partner
    )
  );
}

// =====================================
// COUPLE FACTS
// =====================================

$("factForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    await addDoc(collection(db, "facts"), {
      question: $("factQuestion").value.trim(),
      answer: $("factAnswer").value.trim(),
      createdAt: serverTimestamp()
    });

    $("factForm").reset();

    message(
      "factMessage",
      "Fakta kecil berhasil ditambahkan. ♡"
    );

    await loadFacts();

  } catch (err) {
    console.error(err);

    message(
      "factMessage",
      "Gagal menyimpan fakta."
    );
  }
});

async function loadFacts() {
  const list = $("factList");

  list.replaceChildren();

  const snap = await getDocs(
    query(
      collection(db, "facts"),
      orderBy("createdAt", "desc")
    )
  );

  if (snap.empty) {
    emptyMessage(
      list,
      "Tambahkan fakta lucu tentang kalian. ♡"
    );

    return;
  }

  snap.forEach((entry) => {
    const d = entry.data();

    const card = document.createElement("article");

    card.className = "fact-card";

    const h = document.createElement("h3");
    h.textContent = d.question;

    const p = document.createElement("p");
    p.textContent = d.answer;

    card.append(
      h,
      p,
      deleteButton("Remove", async () => {
        if (confirm("Hapus fakta ini?")) {
          await deleteDoc(
            doc(db, "facts", entry.id)
          );

          await loadFacts();
        }
      })
    );

    list.append(card);
  });
}

// =====================================
// LOVE LETTERS
// =====================================

$("letterForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    await addDoc(collection(db, "letters"), {
      title: $("letterTitle").value.trim(),

      body: $("letterBody").value.trim(),

      author: currentUser.email || "Someone special",

      createdAt: serverTimestamp()
    });

    $("letterForm").reset();

    message(
      "letterMessage",
      "Surat kalian tersimpan. ♡"
    );

    await loadLetters();

  } catch (err) {
    console.error(err);

    message(
      "letterMessage",
      "Gagal menyimpan surat."
    );
  }
});

async function loadLetters() {
  const list = $("letterList");

  list.replaceChildren();

  const snap = await getDocs(
    query(
      collection(db, "letters"),
      orderBy("createdAt", "desc")
    )
  );

  if (snap.empty) {
    emptyMessage(
      list,
      "No letters yet. Write the first one. ♡"
    );

    return;
  }

  snap.forEach((entry) => {
    const d = entry.data();

    const card = document.createElement("article");

    card.className = "letter-card";

    const h = document.createElement("h3");
    h.textContent = d.title;

    const p = document.createElement("p");
    p.textContent = d.body;

    const meta = document.createElement("div");

    meta.className = "letter-meta";

    meta.textContent =
      `${d.author || "Us"} · ${
        d.createdAt?.toDate
          ? d.createdAt.toDate().toLocaleDateString("id-ID")
          : ""
      }`;

    card.append(
      h,
      p,
      meta,
      deleteButton("Delete letter", async () => {
        if (confirm("Hapus surat ini?")) {
          await deleteDoc(
            doc(db, "letters", entry.id)
          );

          await loadLetters();
        }
      })
    );

    list.append(card);
  });
}

// =====================================
// TIMELINE
// =====================================

$("timelineForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    await addDoc(collection(db, "timeline"), {
      title: $("eventTitle").value.trim(),

      date: $("eventDate").value,

      note: $("eventNote").value.trim(),

      createdAt: serverTimestamp()
    });

    $("timelineForm").reset();

    message(
      "timelineMessage",
      "Momen baru ditambahkan. ♡"
    );

    await loadTimeline();

  } catch (err) {
    console.error(err);

    message(
      "timelineMessage",
      "Gagal menyimpan momen."
    );
  }
});

async function loadTimeline() {
  const list = $("timelineList");

  list.replaceChildren();

  const snap = await getDocs(
    query(
      collection(db, "timeline"),
      orderBy("date", "asc")
    )
  );

  if (snap.empty) {
    emptyMessage(
      list,
      "Our story is waiting to be written. ♡"
    );

    return;
  }

  snap.forEach((entry) => {
    const d = entry.data();

    const item = document.createElement("article");

    item.className = "timeline-item";

    const time = document.createElement("time");

    time.textContent = dateLabel(d.date);

    const h = document.createElement("h3");

    h.textContent = d.title;

    const p = document.createElement("p");

    p.textContent = d.note || "";

    item.append(
      time,
      h,
      p,
      deleteButton("Remove", async () => {
        if (confirm("Hapus momen ini?")) {
          await deleteDoc(
            doc(db, "timeline", entry.id)
          );

          await loadTimeline();
        }
      })
    );

    list.append(item);
  });
}

// =====================================
// CLOUDINARY MUSIC UPLOAD
// =====================================

async function uploadMusicToCloudinary(file) {
  const allowedExtensions = [
    "mp3",
    "wav",
    "m4a",
    "aac",
    "ogg",
    "flac"
  ];

  const extension = file.name
    .split(".")
    .pop()
    .toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    throw new Error(
      "Format musik tidak didukung. Gunakan MP3, WAV, M4A, AAC, OGG, atau FLAC."
    );
  }

  const formData = new FormData();

  formData.append("file", file);

  formData.append(
    "upload_preset",
    CLOUDINARY_MUSIC_UPLOAD_PRESET
  );

  const response = await fetch(CLOUDINARY_MUSIC_URL, {
    method: "POST",
    body: formData
  });

  const result = await response.json();

  if (!response.ok) {
    console.error("Cloudinary music error:", result);

    throw new Error(
      result.error?.message || "Upload musik ke Cloudinary gagal."
    );
  }

  return result;
}

// =====================================
// MUSIC UPLOAD
// =====================================

$("musicUpload").addEventListener("change", async (e) => {
  const input = e.target;

  const files = Array.from(input.files || []);

  if (!files.length) return;

  input.disabled = true;

  let successCount = 0;

  try {
    for (const file of files) {
      try {
        const uploaded = await uploadMusicToCloudinary(file);

        await addDoc(collection(db, "songs"), {
          name: file.name.replace(/\.[^/.]+$/, ""),

          url: uploaded.secure_url,

          publicId: uploaded.public_id,

          resourceType: uploaded.resource_type,

          format: uploaded.format,

          createdAt: serverTimestamp()
        });

        successCount++;

      } catch (err) {
        console.error("Music upload error:", err);

        alert(
          `Gagal mengunggah ${file.name}: ${err.message}`
        );

        break;
      }
    }

    await loadSongs();

    if (successCount > 0) {
      alert(
        `${successCount} lagu berhasil ditambahkan ke playlist. ♡`
      );
    }

  } finally {
    input.value = "";
    input.disabled = false;
  }
});

// =====================================
// LOAD SONGS
// =====================================

async function loadSongs() {
  const snap = await getDocs(
    query(
      collection(db, "songs"),
      orderBy("createdAt", "asc")
    )
  );

  songs = snap.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));

  renderSongs();
}

function renderSongs() {
  const list = $("songList");

  list.replaceChildren();

  if (!songs.length) {
    emptyMessage(
      list,
      "Add a song that reminds you of each other. ♡"
    );

    return;
  }

  songs.forEach((song, index) => {
    const row = document.createElement("div");

    row.className = "song-row";

    const name = document.createElement("span");

    name.className = "song-name";

    name.textContent = song.name;

    const play = document.createElement("button");

    play.className = "delete-button";

    play.textContent = "Play";

    play.addEventListener("click", () => {
      playSong(index);
    });

    const remove = deleteButton("×", async () => {
      if (
        !confirm("Hapus lagu ini dari playlist bersama?")
      ) {
        return;
      }

      if (songIndex === index) {
        stopCurrentSong();
      }

      try {
        await deleteDoc(
          doc(db, "songs", song.id)
        );

        // Lagu lama yang masih menggunakan Firebase Storage.
        if (song.path) {
          await deleteObject(
            ref(storage, song.path)
          ).catch(console.warn);
        }

        // Lagu Cloudinary hanya dihapus dari Firestore.
        // Penghapusan file Cloudinary membutuhkan backend aman.

        await loadSongs();

      } catch (err) {
        console.error(err);

        alert("Gagal menghapus lagu.");
      }
    });

    row.append(name, play, remove);

    list.append(row);
  });
}

// =====================================
// MUSIC PLAYER
// =====================================

function stopCurrentSong() {
  const audio = $("audioPlayer");

  if (!audio) return;

  audio.pause();

  audio.removeAttribute("src");

  audio.load();

  songIndex = -1;

  $("songTitle").textContent = "Choose a song";

  $("songArtist").textContent = "Our little soundtrack";

  $("playSong").textContent = "▶";

  $("songProgress").value = 0;

  $("currentTime").textContent = "0:00";

  $("totalTime").textContent = "0:00";
}

async function playSong(index) {
  if (!songs[index]) return;

  songIndex = index;

  const audio = $("audioPlayer");

  audio.src = songs[index].url;

  $("songTitle").textContent = songs[index].name;

  $("songArtist").textContent = "A song for us ♡";

  try {
    await audio.play();

    $("playSong").textContent = "Ⅱ";

  } catch (err) {
    console.warn(err);

    $("playSong").textContent = "▶";

    alert("Musik tidak dapat diputar. Periksa URL atau format file.");
  }
}

$("playSong").addEventListener("click", async () => {
  const audio = $("audioPlayer");

  if (audio.paused) {
    if (songIndex < 0 && songs.length) {
      await playSong(0);

    } else {
      try {
        await audio.play();

      } catch (err) {
        console.warn(err);
      }
    }

  } else {
    audio.pause();
  }
});

$("nextSong").addEventListener("click", () => {
  if (songs.length) {
    playSong((songIndex + 1) % songs.length);
  }
});

$("prevSong").addEventListener("click", () => {
  if (songs.length) {
    playSong(
      (songIndex - 1 + songs.length) % songs.length
    );
  }
});

$("audioPlayer").addEventListener("ended", () => {
  if (songs.length) {
    playSong((songIndex + 1) % songs.length);
  }
});

$("audioPlayer").addEventListener("play", () => {
  $("playSong").textContent = "Ⅱ";
});

$("audioPlayer").addEventListener("pause", () => {
  $("playSong").textContent = "▶";
});

$("audioPlayer").addEventListener("timeupdate", () => {
  const a = $("audioPlayer");

  if (!a.duration) return;

  $("songProgress").value =
    a.currentTime / a.duration * 100;

  $("currentTime").textContent = clock(a.currentTime);

  $("totalTime").textContent = clock(a.duration);
});

$("songProgress").addEventListener("input", (e) => {
  const a = $("audioPlayer");

  if (a.duration) {
    a.currentTime =
      Number(e.target.value) / 100 * a.duration;
  }
});

function clock(seconds) {
  const s = Math.floor(seconds || 0);

  return `${Math.floor(s / 60)}:${String(
    s % 60
  ).padStart(2, "0")}`;
}
