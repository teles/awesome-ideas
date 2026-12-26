import type { APIRoute } from 'astro';
import { montarFeed, xml } from '../lib/feed';
export const GET: APIRoute = ({ site }) => xml(montarFeed('en', site!), 'application/rss+xml');
