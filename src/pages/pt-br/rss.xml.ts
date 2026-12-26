import type { APIRoute } from 'astro';
import { montarFeed, xml } from '../../lib/feed';
export const GET: APIRoute = ({ site }) => xml(montarFeed('pt', site!), 'application/rss+xml');
