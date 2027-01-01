// Supabase Edge Function "push" — delivers one notification row to every
// device its recipient has registered: browsers through Web Push, and the
// Weavo mobile app (Flutter WebView, art.weavo.app) through FCM HTTP v1.
//
// Deploy:  supabase functions deploy push --no-verify-jwt
// Secrets: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:...
//          supabase secrets set FCM_SERVICE_ACCOUNT='<the whole service-account JSON>'
//          (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform)
//
// Either half can be missing: without the VAPID keys the browsers are
// skipped, without FCM_SERVICE_ACCOUNT the app is skipped, and the other
// half still goes out. Nothing here throws because a secret is unset.
//
// Called by the AFTER INSERT trigger on public.notifications
// (supabase/supabase_push.sql) through pg_net, with body {"id": <bigint>}.
//
// --no-verify-jwt is deliberate, see the header of supabase_push.sql:
// claim_push() stamps pushed_at in the same statement it reads the row, so
// this endpoint is idempotent and can only ever deliver a notification to
// the recipient already written on it. There is nothing for an unauthorised
// caller to gain, and it keeps the database from having to hold a token.
//
// This file is inside supabase/, which functions/supabase/[[path]].js serves
// as 404 — it is never reachable on weavo.art (CLAUDE.md §3).

import webpush from "npm:web-push@3.6.7";

const SITE_URL = Deno.env.get("SITE_URL") ?? "https://weavo.art";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@weavo.art";
const FCM_SERVICE_ACCOUNT = Deno.env.get("FCM_SERVICE_ACCOUNT") ?? "";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

// Same four types as the triggers in supabase_notifications.sql. Text is
// per device, from the language that device was registered in — there is no
// per-account language setting to read. Browsers and the app share this
// table so the wording is identical on both.
//
// TITLE IS A LABEL, NOT A SENTENCE. iOS gives the title one line and cuts
// it; every type used to begin with the same "{name}님이 회원님의…" and was
// truncated before the words that said what had actually happened, so a like
// and a comment were indistinguishable on the lock screen (2026-09-12). The
// label goes first, where nothing can cut it off, then the artwork's name —
// "which of my pieces is this about?" is the next thing the recipient wants
// to know, and the body is already spending its room on who said what.
// Nothing is appended when the artwork has no title or has been deleted.
type NotifText = {
  title: (artwork: string) => string;
  body: (actor: string, preview: string) => string;
};
const withArtwork = (label: string) => (artwork: string) => (artwork ? `${label} · ${artwork}` : label);
const TEXT: Record<string, Record<string, NotifText>> = {
  ko: {
    submission_like: {
      title: withArtwork("좋아요"),
      body: (a) => `${a}님이 내 작품을 좋아합니다`,
    },
    // "이름: 댓글 내용" — the shape every messaging app uses, and it puts the
    // words the recipient actually wants to read as early as possible.
    submission_comment: {
      title: withArtwork("새 댓글"),
      body: (a, p) => (p ? `${a}: ${p}` : `${a}님이 내 작품에 댓글을 남겼습니다`),
    },
    submission_reply: {
      title: withArtwork("새 답글"),
      body: (a, p) => (p ? `${a}: ${p}` : `${a}님이 내 댓글에 답글을 남겼습니다`),
    },
    follow: {
      title: () => "새 팔로워",
      body: (a) => `${a}님이 회원님을 팔로우하기 시작했습니다`,
    },
    // preview is the recipient's NEW rank, written by finish_game. A medal
    // here is a standing, so losing one is normal — the wording says what
    // changed rather than treating it as a loss.
    medal_changed: {
      title: withArtwork("메달 변동"),
      body: (a, p) => (p ? `${a}님이 기록을 경신했습니다 — 이제 ${p}위` : `${a}님이 내 기록을 넘어섰습니다`),
    },
    // Someone finished colouring the recipient's artwork (save_pixel_progress).
    pixel_complete: {
      title: withArtwork("색칠 완성"),
      body: (a) => `${a}님이 내 작품을 숫자 색칠로 완성했습니다`,
    },
    // Someone left a flower in front of the recipient's artwork in the
    // exhibition hall (hall_place_flower).
    flower: {
      title: withArtwork("꽃"),
      body: (a) => `${a}님이 회원님의 작품 앞에 꽃을 놓았어요`,
    },
    // Someone put something into the present box of the recipient's own room
    // in the hall (hall_gift). preview is the item's key: not for reading. A
    // photo out of somebody's album is 'atelier:photo' (photo_give).
    present: {
      title: () => "선물",
      body: (a, p) => p === "atelier:photo" ? `${a}님이 아뜰리에에 사진을 두고 갔어요` : `${a}님이 전시장에서 선물을 보냈어요`,
    },
    // Someone who came to see the recipient's atelier has left a letter there:
    // come and see mine (atelier_letter_leave).
    atelier_letter: {
      title: () => "초대장",
      body: (a) => `${a}님이 내 아뜰리에에 초대장을 두고 갔어요`,
    },
    // To the admins: a member has come into the hall (hall_visit). preview is
    // the member's user id: not for reading.
    hall_visit: {
      title: () => "전시장 방문",
      body: (a) => `${a}님이 전시장에 왔어요`,
    },
    // To the admins as well: a member has uploaded an artwork, or made one
    // public (announce_new_artwork).
    new_artwork: {
      title: withArtwork("새 작품"),
      body: (a) => `${a}님이 새 작품을 올렸어요`,
    },
    // And: somebody has finished signing up (announce_new_member). preview is
    // 'artist' or 'member'.
    new_member: {
      title: () => "새 회원",
      body: (a, p) => (p === "artist" ? `${a}님이 작가로 가입했어요` : `${a}님이 새로 가입했어요`),
    },
    // To every member: the blot that eats colours has come to the village, or to
    // the garden (monster_look). preview is 'village:when it is over' or
    // 'garden:when it is over', see lifeOf and inGarden. The same
    // words in the bell: notifMonster… (js/i18n/{ko,en}.js).
    monster: {
      title: () => "먹보\u00a0얼룩",
      body: (_a, p) => `${inGarden(p) ? "우리의 정원" : "아뜰리에 마을"}에 나타났어요. 지금 오면 함께 물총으로 물리칠 수 있어요!`,
    },
    // The day's first flower for a drawing of the recipient's (drawing_flower).
    // The ones after it are counted in the bell only, so no number here.
    drawing_flower: {
      title: () => "그림에 꽃",
      body: () => "누군가 내 그림에 꽃을 놓았어요",
    },
    // To admins: a drawing has been reported for the first time (drawing_report).
    drawing_report: {
      title: () => "그림 신고",
      body: () => "회원이 그린 그림이 신고되었어요. 확인해 주세요",
    },
  },
  en: {
    submission_like: {
      title: withArtwork("Like"),
      body: (a) => `${a} liked your artwork`,
    },
    submission_comment: {
      title: withArtwork("New comment"),
      body: (a, p) => (p ? `${a}: ${p}` : `${a} commented on your artwork`),
    },
    submission_reply: {
      title: withArtwork("New reply"),
      body: (a, p) => (p ? `${a}: ${p}` : `${a} replied to your comment`),
    },
    follow: {
      title: () => "New follower",
      body: (a) => `${a} started following you`,
    },
    medal_changed: {
      title: withArtwork("Medal change"),
      body: (a, p) => (p ? `${a} beat your time — you are now #${p}` : `${a} beat your time`),
    },
    pixel_complete: {
      title: withArtwork("Colored"),
      body: (a) => `${a} finished coloring your artwork`,
    },
    flower: {
      title: withArtwork("Flower"),
      body: (a) => `${a} left a flower in front of your artwork`,
    },
    present: {
      title: () => "Present",
      body: (a, p) => p === "atelier:photo" ? `${a} left a photo in your atelier` : `${a} sent you a present in the exhibition hall`,
    },
    atelier_letter: {
      title: () => "Invitation",
      body: (a) => `${a} left you an invitation in your atelier`,
    },
    hall_visit: {
      title: () => "Hall visit",
      body: (a) => `${a} is in the exhibition hall`,
    },
    new_artwork: {
      title: withArtwork("New artwork"),
      body: (a) => `${a} uploaded a new artwork`,
    },
    new_member: {
      title: () => "New member",
      body: (a, p) => (p === "artist" ? `${a} joined Weavo as an artist` : `${a} joined Weavo`),
    },
    monster: {
      title: () => "The Greedy Blot",
      body: (_a, p) => `It has come to ${inGarden(p) ? "our garden" : "the atelier village"}. Come now and help drive it off with your squirter!`,
    },
    drawing_flower: {
      title: () => "Flower for a drawing",
      body: () => "Somebody left a flower for a drawing of yours",
    },
    drawing_report: {
      title: () => "Drawing reported",
      body: () => "A member\u2019s drawing has been reported. Please have a look",
    },
  },
};
const ANON = { ko: "누군가", en: "Someone" };

// The blot: 'garden:…' (updates/0147), not 'village:…'.
function inGarden(preview: string) {
  return /^(garden|0):/.test(preview);
}

// Cheers for an artist (art_cheer): people have taken the colours of their
// pictures into the garden, or finished games made from them, so and so many
// times. Nobody is named, there is no actor. preview is '1c|12:50:0': how many
// pictures, c for colours, g games or b both, then the artwork, how often its
// colours were taken and how often it was played; of two or more also '|…' of the
// second one (art_cheer_tell). Which words it gets follows from the numbers, so
// one notification says the same on every device and in the bell
// (js/i18n/{ko,en}.js, notifCheer…: keep the two alike).
type Cheer = {
  label: string; quote: (t: string) => string; untitled: string;
  picture: (t: string) => string;   // in Korean what follows depends on the last letter of a title
  one: ((t: string, n: number) => string)[];
  game: ((t: string, p: string, n: number) => string)[];
  mix: ((t: string, p: string, n: number, m: number) => string)[];
  both: (a: string, b: string) => string; more: (a: string, n: number) => string; all: (n: number) => string;
  many: Record<string, ((names: string) => string)[]>;
  titleMore: (a: string, n: number) => string; titleAll: (n: number) => string;
};
const CHEER: Record<string, Cheer> = {
  ko: {
    label: "응원", quote: (t) => `〈${t}〉`, untitled: "작가님 그림", picture: (t) => `${t} 그림`,
    one: [
      (t, n) => `${t}의 색을 사람들이 ${n}번 담아 갔어요. 그 색이 정원의 꽃이 되고 있어요.`,
      (t, n) => `${t}의 색이 ${n}번이나 누군가의 물감이 되었어요. 정원이 그 색으로 물들고 있어요.`,
      (t, n) => `사람들이 ${t}의 색을 ${n}번 정원으로 가져갔어요. 그림을 나눠 주셔서 고마워요.`,
      (t, n) => `${t}의 색으로 정원에 꽃이 피고 있어요. 벌써 ${n}번째 발걸음이에요.`,
      (t, n) => `${t} 앞에 ${n}번이나 발걸음이 머물렀어요. 작가님의 그림을 응원합니다!`,
    ],
    game: [
      (_t, p, n) => `${p}으로 만든 게임을 사람들이 ${n}번 즐겼어요. 작가님의 그림이 누군가의 즐거운 시간이 되었어요.`,
      (_t, p, n) => `사람들이 ${p}으로 ${n}번이나 게임을 끝까지 했어요. 그만큼 오래 바라본 그림이에요.`,
      (t, _p, n) => `${t}의 색과 모양이 게임이 되어 ${n}번 즐거움을 주었어요. 작가님의 그림을 응원합니다!`,
    ],
    mix: [
      (_t, p, n, m) => `${p}이 사랑받고 있어요. 사람들이 색을 ${n}번 담아 갔고, 게임으로 ${m}번 즐겼어요.`,
      (t, _p, n, m) => `${t} 앞이 북적여요. 색을 ${n}번 담아 갔고 게임도 ${m}번 했어요. 작가님의 그림을 응원합니다!`,
      (t, _p, n, m) => `사람들이 ${t}의 색을 ${n}번 담아 가고 게임으로도 ${m}번 즐겼어요. 정원에도 게임에도 작가님의 그림이 있어요.`,
    ],
    both: (a, b) => `${a}, ${b} 두 작품`, more: (a, n) => `${a} 외 ${n}점`, all: (n) => `작가님의 작품 ${n}점`,
    many: {
      c: [
        (names) => `${names}이 많은 사랑을 받았어요. 작가님의 색이 정원 곳곳에서 꽃이 되고 있어요.`,
        (names) => `사람들이 ${names} 앞에 머물며 색을 담아 갔어요. 작가님의 그림을 응원합니다!`,
      ],
      g: [
        (names) => `${names}이 게임으로 많은 사랑을 받았어요. 작가님의 그림이 누군가의 즐거운 시간이 되었어요.`,
        (names) => `사람들이 ${names}으로 만든 게임을 즐겼어요. 작가님의 그림을 응원합니다!`,
      ],
      b: [
        (names) => `${names}이 많은 사랑을 받았어요. 정원의 꽃이 되고, 즐거운 게임도 되고 있어요.`,
        (names) => `사람들이 ${names}의 색을 담아 가고 게임으로도 즐겼어요. 작가님의 그림을 응원합니다!`,
      ],
    },
    titleMore: (a, n) => `${a} 외 ${n}점`, titleAll: (n) => `작품 ${n}점`,
  },
  en: {
    label: "Cheers", quote: (t) => `“${t}”`, untitled: "your artwork", picture: (t) => t,
    one: [
      (t, n) => `People have taken the colors of ${t} with them ${n} times. Those colors are turning into flowers in the garden.`,
      (t, n) => `The colors of ${t} have become somebody’s paint ${n} times. They are brightening up the garden.`,
      (t, n) => `People have carried the colors of ${t} into the garden ${n} times. Thank you for sharing your art.`,
      (t, n) => `Flowers are growing in the garden in the colors of ${t}. People have come for them ${n} times already.`,
      (t, n) => `People have stopped in front of ${t} ${n} times. We are cheering for your art!`,
    ],
    game: [
      (t, _p, n) => `People have enjoyed games made from ${t} ${n} times. Your art has been part of somebody’s happy moment.`,
      (t, _p, n) => `Games with ${t} have been played to the end ${n} times. That is a lot of time spent looking at your art.`,
      (t, _p, n) => `The colors and shapes of ${t} have turned into a game ${n} times. We are cheering for your art!`,
    ],
    mix: [
      (t, _p, n, m) => `People love ${t}. They have taken its colors ${n} times and enjoyed it in games ${m} times.`,
      (t, _p, n, m) => `It is busy around ${t}: its colors have been taken ${n} times, and it has been played in games ${m} times. We are cheering for your art!`,
      (t, _p, n, m) => `People have taken the colors of ${t} ${n} times and enjoyed games with it ${m} times. Your art is in the garden and in the games.`,
    ],
    both: (a, b) => `${a} and ${b}`, more: (a, n) => `${a} and ${n} more`, all: (n) => `${n} of your artworks`,
    many: {
      c: [
        (names) => `People have been loving ${names}. Your colors are turning into flowers all over the garden.`,
        (names) => `People keep coming to ${names} for the colors. We are cheering for your art!`,
      ],
      g: [
        (names) => `People have been loving games with ${names}. Your art has been part of somebody’s happy moment.`,
        (names) => `People have been enjoying games made from ${names}. We are cheering for your art!`,
      ],
      b: [
        (names) => `People have been loving ${names}, in the garden and in the games.`,
        (names) => `People have been taking the colors of ${names} and enjoying games with them. We are cheering for your art!`,
      ],
    },
    titleMore: (a, n) => `${a} and ${n} more`, titleAll: (n) => `${n} artworks`,
  },
};
function cheerOf(preview: string | null) {
  const m = /^(\d+)([cgb])\|(\d+):(\d+):(\d+)(?:\|(\d+):\d+:\d+)?$/.exec(preview || "");
  return m && { pictures: +m[1], kind: m[2], colors: +m[4], games: +m[5], second: m[6] || "" };
}
function cheerWords(claim: Claim, l: string) {
  const w = CHEER[l], c = cheerOf(claim.preview);
  const lead = (claim.artwork || "").trim(), other = (claim.second || "").trim();
  if (!c) return { title: withArtwork(w.label)(lead), body: "" };
  const turn = Math.max(0, Math.ceil(Math.max(c.colors, c.games) / 10) - 1), t = lead && w.quote(lead);
  if (c.pictures < 2) {
    const it = t || w.untitled, p = t ? w.picture(t) : w.untitled;
    return {
      title: withArtwork(w.label)(lead),
      body: c.kind === "g" ? w.game[turn % w.game.length](it, p, c.games)
        : c.kind === "b" ? w.mix[turn % w.mix.length](it, p, c.colors, c.games)
        : w.one[turn % w.one.length](it, c.colors),
    };
  }
  const names = !t ? w.all(c.pictures) : c.pictures === 2 && other ? w.both(t, w.quote(other)) : w.more(t, c.pictures - 1);
  return {
    title: withArtwork(w.label)(lead ? w.titleMore(lead, c.pictures - 1) : w.titleAll(c.pictures)),
    body: w.many[c.kind][turn % w.many[c.kind].length](names),
  };
}

type Claim = {
  id?: number;
  type: string;
  preview: string | null;
  actor: string | null;
  submission_id: number | null;
  artwork?: string | null;
  // Admin announcement only: the headline a person typed. Every other type
  // leaves this null and assembles its words from TEXT above.
  title?: string | null;
  // Cheers for two pictures only: the title of the second one (secondTitle).
  second?: string | null;
  unread?: number;
  subscriptions?: { endpoint: string; p256dh: string; auth: string; lang: string }[];
  tokens?: { token: string; platform: string | null; lang: string }[];
};

// One shape for both transports: a title, a body, and where tapping it goes.
function messageFor(claim: Claim, lang: string) {
  const l = lang === "en" ? "en" : "ko";
  // An announcement is the one notification whose words a person wrote, so
  // it skips the template table — and it is NOT translated per device the
  // way the others are: there is only the one text the admin typed, and
  // inventing a second language for it would be making words up.
  // Each announcement carries its own tag; two announcements are two
  // separate messages, unlike a second like on the same artwork.
  if (claim.type === "announcement") {
    return {
      title: claim.title || "Weavo",
      body: claim.preview || "",
      url: SITE_URL + "/" + l + "/",
      tag: "announcement:" + (claim.id ?? ""),
    };
  }
  const actor = claim.actor || ANON[l];
  const text = TEXT[l][claim.type];
  // preview is the artwork's title for a like, the first ~140 characters of
  // the comment for a comment or reply, and empty for a follow; artwork is
  // the piece it all happened on. Each TEXT entry words itself around both.
  const cheer = claim.type === "art_cheer" ? cheerWords(claim, l) : null;
  const title = cheer ? cheer.title : text ? text.title(claim.artwork || "") : "Weavo";
  const body = cheer ? cheer.body : text ? text.body(actor, claim.preview || "") : "";
  // A present is found in the hall, on the card that opens there; a visitor is
  // met there. So are letters of invitation, on a card of their own.
  // …and the blot: ?monster leads to where it is.
  // Drawings: the artist's own book of them, and the admins' list.
  const url = claim.type === "drawing_flower" ? `${SITE_URL}/${l}/hall?drawings`
    : claim.type === "drawing_report" ? `${SITE_URL}/${l}/admin#reports`
    : claim.type === "monster" ? `${SITE_URL}/${l}/hall?monster`
    : claim.type === "atelier_letter" ? `${SITE_URL}/${l}/hall?letters`
    : claim.type === "present" || claim.type === "hall_visit" ? `${SITE_URL}/${l}/hall` : claim.submission_id
    ? `${SITE_URL}/${l}/artworks/${claim.submission_id}`
    : (claim.actor ? `${SITE_URL}/${l}/artists/${encodeURIComponent(claim.actor)}` : `${SITE_URL}/${l}/`);
  // One notification per subject per type: a second like on the same
  // artwork replaces the first instead of stacking. (A follow, a present and a
  // letter are about no artwork: one for each person they come from. So is a visit,
  // by the person's id: two members may never replace one another.)
  // Two reported drawings are two messages.
  const about = claim.type === "hall_visit" ? claim.preview || claim.actor
    : claim.type === "drawing_report" ? claim.preview : claim.submission_id ?? claim.actor;
  const tag = `${claim.type}:${about ?? ""}`;
  return { title, body, url, tag };
}

// How long a push is still worth showing, in seconds. A day-old "someone liked
// your artwork" is; that the blot has come is worth nothing once it has gone
// again, and its preview says when that is, in seconds since 1970. 0: too late,
// send nothing.
const DAY = 60 * 60 * 24;
function lifeOf(claim: Claim) {
  if (claim.type !== "monster") return DAY;
  const until = Number(/^(?:\d+|garden):(\d+)$/.exec(claim.preview || "")?.[1] ?? 0);
  const left = Math.floor(until - Date.now() / 1000);
  return left < 20 ? 0 : Math.min(left, 60 * 60);
}

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// claim_push knows the title of the artwork a notification is about, not that of
// a second one. Without it the words are "… and 1 more".
async function secondTitle(claim: Claim) {
  const c = claim.type === "art_cheer" ? cheerOf(claim.preview) : null;
  if (!c || c.pictures !== 2 || !c.second) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/mosaic_submissions?id=eq.${c.second}&select=art_title`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return (await res.json())?.[0]?.art_title ?? null;
  } catch (e) {
    console.error("artwork title error:", e);
    return null;
  }
}

// ---------- FCM HTTP v1 ----------
// Access tokens are minted from the service account with a signed JWT rather
// than pulled in with google-auth-library: this is ~40 lines of Web Crypto
// against a dependency that would weigh on every cold start of a function
// whose whole job is one HTTP call.
type ServiceAccount = { client_email: string; private_key: string; project_id: string };
let serviceAccount: ServiceAccount | null = null;
if (FCM_SERVICE_ACCOUNT) {
  try {
    const parsed = JSON.parse(FCM_SERVICE_ACCOUNT);
    if (parsed?.client_email && parsed?.private_key && parsed?.project_id) serviceAccount = parsed;
    else console.error("FCM_SERVICE_ACCOUNT is missing client_email / private_key / project_id");
  } catch (e) {
    console.error("FCM_SERVICE_ACCOUNT is not valid JSON:", e);
  }
}

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function signingKey(pem: string) {
  // The JSON carries the PEM with literal \n, which JSON.parse has already
  // turned into real newlines; strip the armour and decode the DER.
  const der = Uint8Array.from(
    atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")),
    (c) => c.charCodeAt(0),
  );
  return crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}

// Kept for the life of the function instance — a token is good for an hour
// and minting one costs a round trip plus an RSA signature.
let accessToken: { value: string; expiresAt: number } | null = null;
async function fcmAccessToken(sa: ServiceAccount) {
  const now = Math.floor(Date.now() / 1000);
  if (accessToken && accessToken.expiresAt - 60 > now) return accessToken.value;

  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64url(new TextEncoder().encode(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })));
  const key = await signingKey(sa.private_key);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claims}`),
  );
  const assertion = `${header}.${claims}.${b64url(signature)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error(`token endpoint ${res.status}: ${await res.text()}`);
  const json = await res.json();
  accessToken = { value: json.access_token, expiresAt: now + (json.expires_in ?? 3600) };
  return accessToken.value;
}

// The app displays notification.title/body and reads data.url to open the
// page (internal hosts only, hence the https://weavo.art prefix).
//
// THE BADGE IS SENT TWICE, and both are needed:
//   • data.badge — read by the app's own code, so it only lands while the app
//     is running or its background handler is alive. On its own the icon
//     stayed blank whenever the app had been quit (2026-09-12).
//   • aps.badge / notification_count — the platform sets the icon badge from
//     these without waking any app code, which is the only thing that works
//     when the app is fully closed.
// Sent even when unread is 0: that is how iOS is told to CLEAR the badge.
//
// Values under "data" must be strings; aps.badge and notification_count must
// be numbers. The Android channel and icon are the app's own defaults — not
// set here.
//
// `life`, in seconds, is for the blot only (lifeOf): a phone that is off or
// without a network till then is not told any more, and one that sleeps is woken.
//
// `replaces` is for a visit to the hall and the blot only: the same key again takes the
// place of the last one on the phone instead of lying under it (the app reads
// neither field; APNs takes at most 64 bytes, which "hall_visit:" and a user id
// are well within).
async function sendFcm(token: string, msg: ReturnType<typeof messageFor>, unread: number, sa: ServiceAccount, replaces: string | null = null, life: number | null = null) {
  const bearer = await fcmAccessToken(sa);
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearer}` },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: msg.title, body: msg.body },
        data: { url: msg.url, badge: String(unread) },
        apns: {
          ...((replaces || life) && {
            headers: {
              ...(replaces && { "apns-collapse-id": replaces }),
              ...(life && { "apns-expiration": String(Math.floor(Date.now() / 1000) + life) }),
            },
          }),
          payload: { aps: { badge: unread } },
        },
        android: { ...(life && { ttl: `${life}s`, priority: "HIGH" }), notification: { notification_count: unread, ...(replaces && { tag: replaces }) } },
      },
    }),
  });
  if (res.ok) return { ok: true, gone: false };
  const text = await res.text();
  // Only UNREGISTERED / 404 means the install is gone (uninstalled, or the
  // token rotated) — stop retrying that one forever. INVALID_ARGUMENT is
  // deliberately NOT treated that way: it also covers a malformed message,
  // and one mistake in the body above would otherwise delete every token in
  // the table on the first send.
  const gone = res.status === 404 || text.includes("UNREGISTERED");
  return { ok: false, gone, detail: `${res.status} ${text}` };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  let id: number | null = null;
  try { id = Number((await req.json())?.id); } catch { id = null; }
  if (!Number.isFinite(id)) return new Response("bad request", { status: 400 });

  // Claims the row: a repeat call for the same id returns null and sends
  // nothing, which is what makes this endpoint safe to leave open.
  let claim: Claim | null;
  try { claim = await rpc("claim_push", { p_id: id }); }
  catch (e) { console.error("claim_push error:", e); return new Response("claim failed", { status: 500 }); }
  if (!claim) return new Response(JSON.stringify({ sent: 0, reason: "nothing-to-send" }), { status: 200 });

  const life = lifeOf(claim);
  if (!life) return new Response(JSON.stringify({ sent: 0, reason: "too-late" }), { status: 200 });

  claim.second = await secondTitle(claim);
  const unread = Number(claim.unread ?? 0);
  let webSent = 0, appSent = 0, dropped = 0;

  // ---------- browsers ----------
  if (VAPID_PUBLIC && VAPID_PRIVATE) {
    for (const sub of claim.subscriptions ?? []) {
      const msg = messageFor(claim, sub.lang);
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(msg),
          { TTL: life, ...(claim.type === "monster" && { urgency: "high" as const }) },
        );
        webSent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          try { await rpc("drop_push_subscription", { p_endpoint: sub.endpoint }); dropped++; }
          catch (dropErr) { console.error("drop_push_subscription error:", dropErr); }
        } else {
          console.error(`push send failed (${status ?? "no status"}):`, e);
        }
      }
    }
  } else if ((claim.subscriptions ?? []).length) {
    console.error("VAPID keys are not set — browser subscriptions skipped");
  }

  // ---------- the app ----------
  if (serviceAccount) {
    for (const t of claim.tokens ?? []) {
      try {
        const msg = messageFor(claim, t.lang);
        const res = await sendFcm(t.token, msg, unread, serviceAccount,
          claim.type === "monster" || (claim.type === "hall_visit" && claim.preview) ? msg.tag : null, claim.type === "monster" ? life : null);
        if (res.ok) { appSent++; continue; }
        if (res.gone) {
          try { await rpc("drop_push_token", { p_token: t.token }); dropped++; }
          catch (dropErr) { console.error("drop_push_token error:", dropErr); }
        } else {
          console.error("fcm send failed:", res.detail);
        }
      } catch (e) {
        // A failure to mint a token would fail every send in this loop the
        // same way; log it and move on rather than losing the web half.
        console.error("fcm send error:", e);
      }
    }
  } else if ((claim.tokens ?? []).length) {
    console.error("FCM_SERVICE_ACCOUNT is not set — app tokens skipped");
  }

  return new Response(JSON.stringify({ webSent, appSent, dropped }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
