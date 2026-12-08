import { getCollection } from 'astro:content';

export const postDate = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

export async function getPosts() {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);

  return posts.sort((first, second) => second.data.date.localeCompare(first.data.date));
}
