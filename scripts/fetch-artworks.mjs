/**
 * Downloads public-domain paintings by Ukrainian artists from Wikimedia Commons
 * into static/artworks/ and writes static/artworks/manifest.json for the painting picker.
 *
 *   npm run artworks
 *
 * For each artist the script searches Commons, keeps only files that
 *   - have a public-domain license in their Commons metadata (checked per file),
 *   - are attributed to that artist (Artist field matches the name pattern),
 *   - are landscape-format JPEG/PNG of a usable size,
 * and takes the largest ones. Every pick is printed — to lock in favourites, put their exact
 * File titles into PINNED. Files from a previous run that are no longer used are removed.
 * Needs Node 18+ (global fetch).
 */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Exact Commons file titles that are always included (e.g. "File:Some painting.jpg") */
const PINNED = [];

/** Artists (all died before 1945 — their works are in the public domain) */
const ARTISTS = [
  { name: "Arkhyp Kuindzhi", search: "Kuindzhi", match: /kuind|kuinj|куїндж|куиндж/i, count: 3 },
  { name: "Serhii Vasylkivsky", search: "Vasylkivsky", match: /vasylkiv|vasilkov|васильків|васильков/i, count: 2 },
  { name: "Mykola Pymonenko", search: "Pymonenko", match: /pymonenk|pimonenk|пимоненк/i, count: 2 },
  { name: "Ivan Trush", search: "Ivan Trush", match: /trush|труш/i, count: 2 },
  { name: "Oleksandr Murashko", search: "Murashko", match: /murashk|мурашк/i, count: 1 },
];

const API = "https://commons.wikimedia.org/w/api.php";
/** Wikimedia asks automated clients to identify themselves */
const HEADERS = { "User-Agent": "isometric-room-builder/1.0 (artwork fetch script; local dev tool)" };
/** Standard thumbnail widths (Commons serves these from cache) */
const IMAGE_WIDTH = 1280;
const THUMB_WIDTH = 250;
const MIN_WIDTH = 1000;
const ASPECT = [1.15, 2.2];
/** Skip details, fragments, photos of frames/rooms, etc. */
const EXCLUDE_TITLE = /detail|fragment|crop|frame|museum|exhibition|stamp|postcard|photo|signature|reverse/i;

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(projectRoot, "static", "artworks");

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
  iiurlwidth: String(IMAGE_WIDTH),
  iiextmetadatafilter: "License|LicenseShortName|LicenseUrl|Artist|ObjectName|DateTimeOriginal",
};

const searchFiles = (term) =>
  query({
    generator: "search",
    gsrsearch: `${term} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: "50",
    ...IMAGEINFO,
  });

const fileInfo = (titles) => query({ titles: titles.join("|"), ...IMAGEINFO });

/** Candidate check; returns a reason string when rejected */
const rejectReason = (page, artist) => {
  const info = page.imageinfo?.[0];
  if (!info) return "no image info";
  if (!/image\/(jpeg|png)/.test(info.mime)) return `mime ${info.mime}`;
  if (!isPublicDomain(info)) return `license: ${meta(info, "LicenseShortName") || "unknown"}`;
  if (artist && !artist.match.test(meta(info, "Artist"))) return "different artist";
  if (EXCLUDE_TITLE.test(page.title)) return "detail / photo";
  const aspect = info.width / info.height;
  if (aspect < ASPECT[0] || aspect > ASPECT[1]) return `aspect ${aspect.toFixed(2)}`;
  if (info.width < MIN_WIDTH) return `too small (${info.width}px)`;
  return null;
};

const thumbUrl = (info, width) =>
  info.thumburl?.replace(`/${info.thumbwidth}px-`, `/${width}px-`) ?? info.url;

const idOf = (title) =>
  title
    .replace(/^File:/, "")
    .replace(/\.[a-z]+$/i, "")
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 60);

const download = async (url, file) => {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
};

const toArtwork = async (page, artistName) => {
  const info = page.imageinfo[0];
  const id = idOf(page.title);
  const ext = info.mime === "image/png" ? "png" : "jpg";
  const image = `artworks/${id}.${ext}`;
  const thumb = `artworks/thumbs/${id}.${ext}`;
  await download(thumbUrl(info, IMAGE_WIDTH), path.join(projectRoot, "static", image));
  await download(thumbUrl(info, THUMB_WIDTH), path.join(projectRoot, "static", thumb));
  return {
    id,
    title: meta(info, "ObjectName") || page.title.replace(/^File:|\.[a-z]+$/gi, ""),
    artist: artistName ?? meta(info, "Artist"),
    period: meta(info, "DateTimeOriginal").slice(0, 40),
    width: info.width,
    height: info.height,
    image,
    thumb,
    rights: meta(info, "LicenseUrl") || "https://creativecommons.org/publicdomain/mark/1.0/",
    url: info.descriptionurl,
  };
};

await mkdir(path.join(outDir, "thumbs"), { recursive: true });
const items = [];
const seenTitles = new Set();
const seenNames = new Set();

const take = async (page, artistName) => {
  const name = meta(page.imageinfo[0], "ObjectName").toLowerCase();
  if (seenTitles.has(page.title) || (name && seenNames.has(name))) return false;
  const artwork = await toArtwork(page, artistName);
  seenTitles.add(page.title);
  if (name) seenNames.add(name);
  items.push(artwork);
  console.log(`  ✓ ${artwork.artist} — ${artwork.title} (${artwork.width}×${artwork.height})`);
  console.log(`    ${page.title}`);
  return true;
};

if (PINNED.length) {
  console.log("Pinned files");
  for (const page of await fileInfo(PINNED)) {
    const reason = rejectReason(page, null);
    if (reason) console.log(`  ✗ ${page.title}: ${reason}`);
    else await take(page, null);
  }
}

for (const artist of ARTISTS) {
  console.log(artist.name);
  try {
    const candidates = (await searchFiles(artist.search))
      .filter((page) => !rejectReason(page, artist))
      .sort((a, b) => b.imageinfo[0].width - a.imageinfo[0].width);
    let taken = 0;
    for (const page of candidates) {
      if (taken >= artist.count) break;
      if (await take(page, artist.name)) taken++;
    }
    if (!taken) console.log("  (no suitable public-domain files found)");
  } catch (error) {
    console.error(`  ✗ ${error instanceof Error ? error.message : error}`);
  }
}

// Remove images from previous runs that are no longer in the manifest
const used = new Set(items.flatMap((a) => [a.image, a.thumb]).map((p) => path.basename(p)));
for (const dir of [outDir, path.join(outDir, "thumbs")]) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isFile() && /\.(jpe?g|png)$/i.test(entry.name) && !used.has(entry.name)) {
      await rm(path.join(dir, entry.name));
    }
  }
}

const manifest = { source: "Wikimedia Commons", items };
await writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nmanifest: ${items.length} artworks → static/artworks/manifest.json`);
process.exitCode = items.length ? 0 : 1;
