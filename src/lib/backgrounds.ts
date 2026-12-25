/*
  Background photos (spec section 8.1), listed in public/images/backgrounds/backgrounds.json
  by scripts/fetch-backgrounds.ts. One photo per day: the same all day (so it never changes
  during a study round), a different one the next day.
*/
import { useEffect, useState } from 'react'
import type { DateString } from './date.ts'

export type BackgroundPhoto = {
  /** File name in public/images/backgrounds/ */
  file: string
  title: string
  author: string
  /** The photo's page on Wikimedia Commons */
  sourceUrl: string
  license: string
  licenseUrl?: string
}

const folder = `${import.meta.env.BASE_URL}images/backgrounds/`
let loading: Promise<BackgroundPhoto[]> | undefined

/** The photo list (empty if it cannot be loaded: the app works without photos). */
export function loadBackgroundPhotos(): Promise<BackgroundPhoto[]> {
  loading ??= fetch(`${folder}backgrounds.json`)
    .then((response) => (response.ok ? (response.json() as Promise<BackgroundPhoto[]>) : []))
    .catch(() => [])
  return loading
}

export function photoUrl(photo: BackgroundPhoto): string {
  return `${folder}${photo.file}`
}

/** Today's photo: a different one each day, in turn. */
export function photoOfTheDay(photos: readonly BackgroundPhoto[], today: DateString): BackgroundPhoto | undefined {
  if (photos.length === 0) return undefined
  const dayNumber = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000)
  return photos[((dayNumber % photos.length) + photos.length) % photos.length]
}

/** The photo list, once loaded (empty until then). Nothing is fetched until `wanted`. */
export function useBackgroundPhotos(wanted = true): readonly BackgroundPhoto[] {
  const [photos, setPhotos] = useState<readonly BackgroundPhoto[]>([])
  useEffect(() => {
    if (!wanted) return
    let current = true
    void loadBackgroundPhotos().then((list) => current && setPhotos(list))
    return () => {
      current = false
    }
  }, [wanted])
  return photos
}
