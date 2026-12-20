/*
  Background photos (spec section 8.1): downloads the photos listed below from Wikimedia Commons,
  crops them to 1920 x 1080 WebP files (under 300 KB) in public/images/backgrounds/, and writes
  public/images/backgrounds/backgrounds.json with each photo's title, author, source and license
  for the Credits page. Author and license are read from each file's own Commons page.

    npm run fetch:backgrounds

  Requests are spaced out to be kind to the Commons servers. Only free licenses are accepted
  (public domain, CC0, CC BY, CC BY-SA): anything else stops the script.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'public/images/backgrounds')
const USER_AGENT = 'LanguageTrainer/0.1 (personal study app)'
const API = 'https://commons.wikimedia.org/w/api.php'
const WIDTH = 1920
const HEIGHT = 1080
const MAX_BYTES = 300 * 1024

/**
 * Commons file names and the title to show in the Credits. `author` overrides the credit read
 * from Commons when that names the artwork's maker instead of the photographer.
 */
const PHOTOS: { file: string; title: string; slug: string; author?: string }[] = [
  { file: 'Chateau Versailles Galerie des Glaces.jpg', title: 'The Hall of Mirrors, Versailles', slug: 'versailles-hall-of-mirrors' },
  { file: "Versailles view from the Parterre d'eau.jpg", title: "The Palace of Versailles from the Parterre d'eau", slug: 'versailles-parterre-d-eau' },
  { file: 'Versailles - vasque et façade.jpg', title: 'The Vase of Peace by Jean-Baptiste Tuby and the western façade, Versailles', slug: 'versailles-fountain-facade', author: 'Eusebius' },
  { file: 'Parc de Versailles, Bassin de Flore, Jean-Baptiste Tuby (1672-79) 07.jpg', title: 'The Flora Fountain by Jean-Baptiste Tuby, Versailles', slug: 'versailles-flora-fountain' },
  { file: 'Parc de Versailles, parterre de Latone, bassin de Latone 05.jpg', title: 'The Latona Fountain and the gardens, Versailles', slug: 'versailles-latona' },
  { file: 'Pont-Alexandre-III-et-Invalides.jpg', title: 'Pont Alexandre III and the Invalides, Paris', slug: 'paris-pont-alexandre-iii' },
  { file: 'Île de la Cité shortly before sunrise, West View 140320 1.jpg', title: 'Île de la Cité before sunrise, Paris', slug: 'paris-ile-de-la-cite' },
  { file: "Quai de l'Horloge, Paris, Île-de-France 140320.jpg", title: "The Conciergerie from the Quai de l'Horloge, Paris", slug: 'paris-conciergerie' },
  { file: 'Hôtel des Invalides, North View, Paris 7e 140402 1.jpg', title: 'Les Invalides, Paris', slug: 'paris-invalides' },
  { file: 'Palais Luxembourg Sunset Edit.JPG', title: 'The Luxembourg Palace at sunset, Paris', slug: 'paris-luxembourg-sunset' },
  { file: 'Galerie Colbert.jpg', title: 'Galerie Colbert, a covered passage, Paris', slug: 'paris-galerie-colbert' },
  { file: 'Salle de lecture Bibliotheque Sainte-Genevieve n03.jpg', title: 'The reading room of the Sainte-Geneviève library, Paris', slug: 'paris-sainte-genevieve' },
  { file: 'Paris 75005 Quai de Montebello Bouquinistes 20071014.jpg', title: 'Bouquinistes on the Quai de Montebello, Paris', slug: 'paris-bouquinistes' },
  { file: 'Grand bassin octogonal Jardin des Tuileries 003.jpg', title: 'The octagonal pond in the Tuileries Garden, Paris', slug: 'paris-tuileries' },
]

/** Free licenses only. */
const FREE_LICENSE = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -][0-9.]+)/i

export type BackgroundPhoto = {
  file: string
  title: string
  author: string
  sourceUrl: string
  license: string
  licenseUrl?: string
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Commons asks clients to slow down with 429: wait (as long as it says, or longer each time) and try again. */
async function fetchWithRetry(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
    if (response.ok) return response
    if (attempt >= 6 || (response.status !== 429 && response.status < 500)) {
      throw new Error(`${response.status} ${response.statusText} for ${url}`)
    }
    const retryAfter = Number(response.headers.get('retry-after'))
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 30_000 * attempt
    console.log(`  (Commons says slow down: waiting ${Math.round(wait / 1000)} s)`)
    await sleep(wait)
  }
}

/** Plain text from Commons' HTML metadata ("<a href=...>Name</a>" gives "Name"). */
const plain = (html: string | undefined) =>
  (html ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim()

/**
 * Who to credit. Photos of artworks list the sculptor or painter as "Artist", so the file's own
 * attribution line, or the photographer from "Credit", comes first when the file has one.
 */
function authorOf(metadata: Record<string, { value: string }>): string {
  const attribution = plain(metadata.Attribution?.value)
  if (attribution) return attribution
  const artist = plain(metadata.Artist?.value)
  const credit = plain(metadata.Credit?.value)
  const photographer = /photo(graph)?(er|ie)?\s*[:-]?\s*(by\s+)?([^.,;]+)/i.exec(credit)?.[4]
  return photographer?.trim() || artist || credit || 'Unknown author'
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const listFile = join(OUT_DIR, 'backgrounds.json')
  const done: BackgroundPhoto[] = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : []
  const photos: BackgroundPhoto[] = []
  const save = () => writeFileSync(listFile, `${JSON.stringify(photos, null, 2)}\n`)
  for (const photo of PHOTOS) {
    const previous = done.find((entry) => entry.file === `${photo.slug}.webp`)
    if (previous && existsSync(join(OUT_DIR, previous.file))) {
      photos.push({ ...previous, title: photo.title, ...(photo.author ? { author: photo.author } : {}) })
      continue
    }
    const query = new URLSearchParams({
      action: 'query', format: 'json', titles: `File:${photo.file}`, prop: 'imageinfo',
      iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist|Attribution|Credit|LicenseShortName|LicenseUrl',
    })
    const info = (await (await fetchWithRetry(`${API}?${query}`)).json()) as {
      query: { pages: Record<string, { imageinfo?: { url: string; descriptionurl: string; width: number; height: number; extmetadata: Record<string, { value: string }> }[] }> }
    }
    const image = Object.values(info.query.pages)[0]?.imageinfo?.[0]
    if (!image) throw new Error(`Not found on Commons: ${photo.file}`)
    const license = plain(image.extmetadata.LicenseShortName?.value)
    if (!FREE_LICENSE.test(license)) throw new Error(`${photo.file}: license "${license}" is not on the free list`)

    // A thumbnail big enough to cover 1920 x 1080 after cropping.
    const ratio = image.width / image.height
    const thumbWidth = Math.min(image.width, Math.max(WIDTH, Math.ceil(HEIGHT * ratio)))
    const thumbQuery = new URLSearchParams({ action: 'query', format: 'json', titles: `File:${photo.file}`, prop: 'imageinfo', iiprop: 'url', iiurlwidth: String(thumbWidth) })
    await sleep(1500)
    const thumbInfo = (await (await fetchWithRetry(`${API}?${thumbQuery}`)).json()) as {
      query: { pages: Record<string, { imageinfo?: { thumburl?: string }[] }> }
    }
    const thumbUrl = Object.values(thumbInfo.query.pages)[0]?.imageinfo?.[0]?.thumburl ?? image.url
    await sleep(1500)
    const original = Buffer.from(await (await fetchWithRetry(thumbUrl)).arrayBuffer())

    const file = `${photo.slug}.webp`
    // Lower the quality until it fits; then soften a little (it shows at about 10% opacity anyway).
    let output = Buffer.alloc(0)
    for (const [quality, blur] of [[60, 0], [50, 0], [40, 0], [50, 1], [40, 1.5], [30, 2]] as const) {
      const resized = sharp(original).resize(WIDTH, HEIGHT, { fit: 'cover' })
      output = await (blur ? resized.blur(blur) : resized).webp({ quality }).toBuffer()
      if (output.length <= MAX_BYTES) break
    }
    writeFileSync(join(OUT_DIR, file), output)

    photos.push({
      file,
      title: photo.title,
      author: photo.author ?? authorOf(image.extmetadata),
      sourceUrl: image.descriptionurl,
      license,
      ...(image.extmetadata.LicenseUrl?.value ? { licenseUrl: plain(image.extmetadata.LicenseUrl.value) } : {}),
    })
    save()
    console.log(`${file}: ${Math.round(output.length / 1024)} KB, ${license}, by ${photos.at(-1)!.author}`)
    await sleep(3000)
  }
  save()
  console.log(`Wrote ${photos.length} photos and backgrounds.json`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
