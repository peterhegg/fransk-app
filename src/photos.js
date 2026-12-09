// Self-hosted decorative photos (originally Unsplash, licence allows reuse).
// Files live in public/img/photos/<unsplash-id>.webp (700x440 WebP). They are
// not precached; src/sw.js caches them at runtime (cache-first).
export const photo = (id) => `${import.meta.env.BASE_URL}img/photos/${id}.webp`;
