/**
 * Public-domain paintings by Ukrainian artists from Wikimedia Commons
 * → static/artworks/*.webp + static/artworks/manifest.json (used by the painting picker).
 *
 *   npm run artworks               # sync the collection (offline when everything is downloaded)
 *   npm run artworks -- --refresh  # also re-pick the discovered landscapes / still lifes
 *
 * How the collection is built:
 *   1. COLLECTION — hand-picked files, always included. Already downloaded files are reused,
 *      so a repeated run makes no network requests at all.
 *   2. Works found by an earlier run stay in the manifest (the selection is frozen).
 *   3. Only if there are fewer than TARGET works, Commons is searched for landscapes and
 *      still lifes by the DISCOVER artists (one per artist in turn). Every new pick is printed:
 *      copy the ones you like into COLLECTION, unwanted ones into EXCLUDED.
 * Every file is checked for a public-domain license in its Commons metadata.
 *
 * Images are downloaded once and encoded locally with sharp: the painting at IMAGE_WIDTH
 * and the picker thumbnail at THUMB_WIDTH, both WebP. Files from older runs (other format
 * or size) are re-encoded from what is on disk — no network needed.
 * Images that are no longer used are deleted. Needs Node 18.17+.
 */
import { createHash } from "node:crypto";
import { access, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Hand-picked works (exact Commons file titles; `title` / `period` override Commons metadata) */
const COLLECTION = [
  { file: "File:0858Ha. Kuindzhi A. Ukrainian Night.jpg", artist: "Arkhyp Kuindzhi" },
  { file: "File:0810Ha. Kuindzhi A. Forgotten Village.jpg", artist: "Arkhyp Kuindzhi" },
  { file: "File:0859Ha. Kuindzhi A. Twilight.jpg", artist: "Arkhyp Kuindzhi" },
  { file: "File:Serhii Vasylkivsky - Sunset over the Lake.jpg", artist: "Serhii Vasylkivsky" },
  { file: "File:Ivan Trush Venice.jpg", artist: "Ivan Trush" },
  { file: "File:Ivan Trush Sea Coast.jpg", artist: "Ivan Trush" },
  {
    file: "File:Mykola Murashko - Ukrainian landscape 1896.jpg",
    artist: "Mykola Murashko",
    title: "Ukrainian Landscape",
  },
  // Found by discovery (landscapes / still lifes), then pinned
  {
    file: "File:Ivan Trush - Little pond.jpg",
    artist: "Ivan Trush",
    period: "", // Commons says 1950, but Trush died in 1941
  },
  { file: "File:Ivan P. Pokhitonov - Toiling in the field.jpg", artist: "Ivan Pokhytonov" },
  { file: "File:0807Ha. Kuindzhi A.Sea. Crimea.jpg", artist: "Arkhyp Kuindzhi", title: "Sea. Crimea" },
];

/** Never used, even if a search finds them */
const EXCLUDED = [
  "File:Портрети Лесі Українки (Іван Труш).jpg",
  "File:Олександр Мурашко. Похорон кошового. Oleksandr Murashko. Burial of a Kish Otaman.jpg",
  "File:Pymonenko U pohid 1902.jpg",
  "File:Pymonenko Jews carrying things bought at auction.jpg",
];

/** Size of the collection; discovery fills the gap */
const TARGET = 10;

/** Landscapes / still lifes only (matched against the title) */
const SUBJECT = new RegExp(
  [
    "landscape", "still life", "flower", "bouquet", "lake", "river", "pond", "sea", "coast",
    "steppe", "winter", "autumn", "spring", "summer", "evening", "night", "sunset", "sunrise",
    "forest", "wood", "garden", "field", "meadow", "cloud", "birch", "pine", "dnieper", "dnipro",
    "mallow", "sunflower", "village", "mill", "road", "valley", "mountain", "shore",
    "пейзаж", "натюрморт", "квіт", "букет", "озер", "річк", "ставок", "мор", "степ", "зим",
    "осін", "весн", "літ", "вечір", "ніч", "захід", "схід", "ліс", "сад", "пол", "хмар",
    "берез", "ялиц", "сосн", "дніпр", "мальв", "соняшн", "сел", "млин", "дорог", "гор",
  ].join("|"),
  "i"
);

/** Artists searched when the collection is short (all died before 1945) */
const DISCOVER = [
  { name: "Serhii Vasylkivsky", surname: "Vasylkivsk", search: "Vasylkivsky", match: /vasylkiv|vasilkov|васильків|васильков/i },
  { name: "Ivan Trush", surname: "Trush", search: "Ivan Trush", match: /trush|труш/i },
  { name: "Ivan Pokhytonov", surname: "Pokh", search: "Pokhitonov", match: /pokhyton|pokhiton|pokitonov|похитонов/i },
  { name: "Arkhyp Kuindzhi", surname: "Kuindzhi", search: "Kuindzhi", match: /kuind|kuinj|куїндж|куиндж/i },
  { name: "Serhii Svitoslavsky", surname: "Svitoslavsk", search: "Svitoslavsky", match: /svitoslav|svetoslav|світослав|светослав/i },
];

const API = "https://commons.wikimedia.org/w/api.php";
/** Wikimedia asks automated clients to identify themselves */
const HEADERS = { "User-Agent": "isometric-room-builder/1.0 (artwork fetch script; local dev tool)" };
/** Width requested from Commons (a standard thumbnail size, served from their cache) */
const DOWNLOAD_WIDTH = 1280;
/**
 * Encoded sizes. At the max camera zoom a painting covers ~720 CSS px on screen,
 * so 1024 stays sharp; the picker shows thumbnails at ~70 px (×2 for HiDPI).
 */
const IMAGE_WIDTH = 1024;
const THUMB_WIDTH = 200;
const IMAGE_QUALITY = 80;
const THUMB_QUALITY = 75;
const MIN_WIDTH = 1000;
const ASPECT = [1.15, 2.2];
/** Skip details, fragments, photos of frames/rooms, etc. */
const EXCLUDE_TITLE = /detail|fragment|crop|frame|museum|exhibition|stamp|postcard|photo|signature|reverse/i;

const refresh = process.argv.includes("--refresh");
/** ARTWORKS_PROJECT_ROOT lets the script run from another checkout (e.g. a CI tools folder) */
const projectRoot =
  process.env.ARTWORKS_PROJECT_ROOT ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const staticDir = path.join(projectRoot, "static");
const outDir = path.join(staticDir, "artworks");
const manifestPath = path.join(outDir, "manifest.json");

const stripHtml = (html = "") =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const meta = (info, key) => stripHtml(info.extmetadata?.[key]?.value ?? "");

/** Commons titles may use spaces or underscores interchangeably */
const normalizeTitle = (title) => title.replace(/_/g, " ").trim();
const excluded = new Set(EXCLUDED.map(normalizeTitle));

const YEAR = /\b(1[5-9]\d\d)\b/;

/**
 * Drop a leading "[First name] Surname [initials] -" (e.g. "Kuindzhi A.I.", "Serhii Vasylkivsky -",
 * "Pokhitonov"): the surname is recognized by the artist's match pattern, so spelling variants work.
 */
const stripArtist = (title, artistName) => {
  const artist = DISCOVER.find((a) => a.name === artistName);
  const [first] = (artistName ?? "").split(" ");
  const words = title.split(/\s+/);
  let i = 0;
  if (words[i] && first && words[i].toLowerCase() === first.toLowerCase()) i++;
  if (words[i] && artist?.match.test(words[i])) i++;
  else if (i === 0) return title; // no artist prefix
  while (words[i] && /^([A-ZА-ЯІЇЄ]\.)+$/.test(words[i])) i++; // initials
  if (words[i] && /^[-–—]$/.test(words[i])) i++;
  return words.slice(i).join(" ");
};

/**
 * Human title: ObjectName from Commons often carries Wikidata QuickStatements
 * (`label QS:Len,"…"`), otherwise fall back to a cleaned file name.
 */
const cleanTitle = (page, artistName) => {
  const raw = meta(page.imageinfo[0], "ObjectName");
  // Only English or Ukrainian titles are used; anything else falls back to the file name
  const label =
    raw.match(/label QS:Len,"([^"]+)"/)?.[1] ??
    raw.match(/label QS:Luk,"([^"]+)"/)?.[1] ??
    raw.match(/title QS:P1476,(?:en|uk):"([^"]+)"/)?.[1];
  const plain = raw.split(/\s(title|label) QS:/)[0];
  const languagePrefix = plain.match(/^([\p{L}]+):\s*/u);
  const allowedPrefix = /^(English|Ukrainian|Українська)$/i;
  const fromObjectName =
    plain && (!languagePrefix || allowedPrefix.test(languagePrefix[1]))
      ? plain.replace(/^(English|Ukrainian|Українська):\s*/i, "")
      : null;
  let title =
    label ??
    fromObjectName ??
    page.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, "");
  title = stripArtist(
    title.replace(/_/g, " ").replace(/^\d+[A-Za-z]*\.\s*/, ""), // catalogue prefix like "0858Ha."
    artistName
  )
    .replace(/[,.]?\s*\(?\b1[5-9]\d\d\)?\s*$/, "")
    .replace(/[.\s]+$/, "")
    .trim();
  return title || page.title;
};

/** Same painting scanned twice → same key */
const dedupeKey = (title) => title.toLowerCase().replace(YEAR, "").replace(/[^\p{L}]+/gu, "");

const isPublicDomain = (info) => {
  const license = meta(info, "License").toLowerCase();
  const short = meta(info, "LicenseShortName").toLowerCase();
  return license.startsWith("pd") || license === "cc0" || /public domain|cc0/.test(short);
};

const query = async (params) => {
  const url = `${API}?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params })}`;
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`Commons API HTTP ${response.status}`);
  return (await response.json()).query?.pages ?? [];
};

const IMAGEINFO = {
  prop: "imageinfo",
  iiprop: "url|size|mime|extmetadata",
  iiurlwidth: String(DOWNLOAD_WIDTH),
  iiextmetadatafilter: "License|LicenseShortName|LicenseUrl|Artist|ObjectName|DateTimeOriginal",
};

const searchFiles = (term) =>
  query({ generator: "search", gsrsearch: `${term} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "50", ...IMAGEINFO });

const fileInfo = (titles) => query({ titles: titles.join("|"), ...IMAGEINFO });

/** Candidate check; returns a reason string when rejected */
const rejectReason = (page, artist) => {
  const info = page.imageinfo?.[0];
  if (!info) return page.missing ? "file not found on Commons" : "no image info";
  if (excluded.has(normalizeTitle(page.title))) return "excluded";
  if (!/image\/(jpeg|png)/.test(info.mime)) return `mime ${info.mime}`;
  if (!isPublicDomain(info)) return `license: ${meta(info, "LicenseShortName") || "unknown"}`;
  if (artist && !artist.match.test(meta(info, "Artist"))) return "different artist";
  if (EXCLUDE_TITLE.test(page.title)) return "detail / photo";
  const aspect = info.width / info.height;
  if (aspect < ASPECT[0] || aspect > ASPECT[1]) return `aspect ${aspect.toFixed(2)}`;
  if (info.width < MIN_WIDTH && artist) return `too small (${info.width}px)`;
  return null;
};

/** ASCII slug + short hash (Cyrillic-only titles would otherwise collapse to "_") */
const idOf = (title) => {
  const slug = title
    .replace(/^File:/, "")
    .replace(/\.[a-z]+$/i, "")
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  const hash = createHash("sha1").update(normalizeTitle(title)).digest("hex").slice(0, 6);
  return slug ? `${slug}_${hash}` : `artwork_${hash}`;
};

const exists = (relative) =>
  access(path.join(staticDir, relative)).then(
    () => true,
    () => false
  );

const download = async (url) => {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return Buffer.from(await response.arrayBuffer());
};

const pathsFor = (id) => ({
  image: `artworks/${id}.webp`,
  thumb: `artworks/thumbs/${id}.webp`,
});

/**
 * Encode the painting + thumbnail from one source image. sharp applies EXIF rotation,
 * converts to sRGB using any embedded ICC profile and strips metadata.
 */
const encode = async (source, { image, thumb }) => {
  const resize = (width) =>
    sharp(source).rotate().resize({ width, withoutEnlargement: true, kernel: "lanczos3" });
  await resize(IMAGE_WIDTH)
    .webp({ quality: IMAGE_QUALITY, effort: 6 })
    .toFile(path.join(staticDir, image));
  await resize(THUMB_WIDTH)
    .webp({ quality: THUMB_QUALITY, effort: 6 })
    .toFile(path.join(staticDir, thumb));
};

/** Is the encoded file already in the current format and size? */
const isCurrent = async (item) => {
  if (!item.image.endsWith(".webp") || !item.thumb.endsWith(".webp")) return false;
  try {
    const [image, thumb] = await Promise.all([
      sharp(path.join(staticDir, item.image)).metadata(),
      sharp(path.join(staticDir, item.thumb)).metadata(),
    ]);
    // The download is at most DOWNLOAD_WIDTH wide, never upscaled
    const expected = Math.min(item.width, DOWNLOAD_WIDTH, IMAGE_WIDTH);
    return image.width === expected && thumb.width === Math.min(expected, THUMB_WIDTH);
  } catch {
    return false;
  }
};

/** Re-encode an item from an older run using the largest file on disk (no network) */
const upgrade = async (item) => {
  if (await isCurrent(item)) return item;
  const source = await readFile(path.join(staticDir, item.image));
  const paths = pathsFor(item.id);
  await encode(source, paths);
  return { ...item, ...paths };
};

const toArtwork = async (page, artistName) => {
  const info = page.imageinfo[0];
  const id = idOf(page.title);
  const paths = pathsFor(id);
  // thumburl is missing when the original is narrower than DOWNLOAD_WIDTH — use the original
  await encode(await download(info.thumburl ?? info.url), paths);
  const date = meta(info, "DateTimeOriginal");
  return {
    id,
    file: normalizeTitle(page.title),
    title: cleanTitle(page, artistName),
    artist: artistName ?? meta(info, "Artist"),
    period: date.match(YEAR)?.[1] ?? page.title.match(YEAR)?.[1] ?? "",
    width: info.width,
    height: info.height,
    ...paths,
    rights: meta(info, "LicenseUrl") || "https://creativecommons.org/publicdomain/mark/1.0/",
    url: info.descriptionurl,
  };
};

/** Commons file title of a manifest item (older manifests have no `file` field) */
const fileOf = (item) => {
  if (item.file) return normalizeTitle(item.file);
  const slug = item.url?.split("/wiki/")[1];
  return slug ? normalizeTitle(decodeURIComponent(slug)) : null;
};

const readManifest = async () => {
  try {
    return JSON.parse(await readFile(manifestPath, "utf8")).items ?? [];
  } catch {
    return [];
  }
};

const log = (artwork, note = "") =>
  console.log(`  ✓ ${artwork.artist} — ${artwork.title}${artwork.period ? `, ${artwork.period}` : ""}${note}`);

await mkdir(path.join(outDir, "thumbs"), { recursive: true });
const previous = await readManifest();
const cached = new Map();
for (const item of previous) {
  const file = fileOf(item);
  if (file && !excluded.has(file) && (await exists(item.image))) {
    try {
      cached.set(file, { ...(await upgrade(item)), file });
    } catch (error) {
      console.error(`  ! ${file}: cannot re-encode (${error instanceof Error ? error.message : error})`);
    }
  }
}

const items = [];
const seen = new Set();
const add = (artwork) => {
  items.push(artwork);
  seen.add(artwork.file);
  seen.add(`${artwork.artist}:${dedupeKey(artwork.title)}`);
};
const isSeen = (file, artist, title) => seen.has(file) || seen.has(`${artist}:${dedupeKey(title)}`);
let failed = 0;

// 1. Hand-picked collection: reuse downloads, fetch only what is missing
console.log("Collection");
const missing = [];
for (const entry of COLLECTION) {
  const file = normalizeTitle(entry.file);
  const hit = cached.get(file);
  if (hit) {
    const artwork = {
      ...hit,
      artist: entry.artist ?? hit.artist,
      title: entry.title ?? hit.title,
      period: entry.period ?? hit.period,
    };
    add(artwork);
    log(artwork, " (cached)");
  } else missing.push({ ...entry, file });
}
if (missing.length) {
  try {
    const pages = await fileInfo(missing.map((m) => m.file));
    for (const entry of missing) {
      const page = pages.find((p) => normalizeTitle(p.title) === entry.file);
      const reason = page ? rejectReason(page, null) : "file not found on Commons";
      if (reason) {
        failed++;
        console.error(`  ✗ ${entry.file}: ${reason}`);
        continue;
      }
      const downloaded = await toArtwork(page, entry.artist);
      const artwork = {
        ...downloaded,
        title: entry.title ?? downloaded.title,
        period: entry.period ?? downloaded.period,
      };
      add(artwork);
      log(artwork, " (downloaded)");
    }
  } catch (error) {
    failed++;
    console.error(`  ✗ ${error instanceof Error ? error.message : error}`);
  }
}

// 2. Works discovered by an earlier run stay (unless --refresh)
if (!refresh) {
  for (const [file, item] of cached) {
    if (items.length >= TARGET) break;
    if (isSeen(file, item.artist, item.title)) continue;
    add(item);
    log(item, " (kept from an earlier run)");
  }
}

// 3. Fill up with landscapes / still lifes, one artist at a time
if (items.length < TARGET) {
  console.log(`Searching Commons for ${TARGET - items.length} landscapes / still lifes`);
  const queues = [];
  for (const artist of DISCOVER) {
    try {
      const pages = (await searchFiles(artist.search))
        .filter((page) => !rejectReason(page, artist))
        .filter((page) => SUBJECT.test(`${page.title} ${cleanTitle(page, artist.name)}`))
        .sort((a, b) => b.imageinfo[0].width - a.imageinfo[0].width);
      queues.push({ artist, pages });
    } catch (error) {
      failed++;
      console.error(`  ✗ ${artist.name}: ${error instanceof Error ? error.message : error}`);
    }
  }
  let progress = true;
  while (items.length < TARGET && progress) {
    progress = false;
    for (const queue of queues) {
      if (items.length >= TARGET) break;
      while (queue.pages.length) {
        const page = queue.pages.shift();
        const file = normalizeTitle(page.title);
        if (isSeen(file, queue.artist.name, cleanTitle(page, queue.artist.name))) continue;
        const artwork = cached.get(file) ?? (await toArtwork(page, queue.artist.name));
        add(artwork);
        log(artwork, `  ← new: { file: "${file}", artist: "${queue.artist.name}" }`);
        progress = true;
        break;
      }
    }
  }
  if (items.length < TARGET) console.log(`  only ${items.length} works found`);
}

// Never shrink the collection because of a network / API error: keep everything as it was
if (failed && (items.length < cached.size || items.length === 0)) {
  console.error(
    `\n${failed} error(s) — manifest and images left unchanged (${cached.size} artworks). Try again later.`
  );
  process.exit(1);
}

// Remove images that are no longer used
const used = new Set(items.flatMap((a) => [a.image, a.thumb]).map((p) => path.basename(p)));
for (const dir of [outDir, path.join(outDir, "thumbs")]) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isFile() && /\.(jpe?g|png)$/i.test(entry.name) && !used.has(entry.name)) {
      await rm(path.join(dir, entry.name));
    }
  }
}

await writeFile(manifestPath, JSON.stringify({ source: "Wikimedia Commons", items }, null, 2) + "\n");
console.log(`\nmanifest: ${items.length} artworks → static/artworks/manifest.json`);
process.exitCode = failed ? 1 : 0;
