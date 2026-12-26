import { responder, type Env } from '../../api/index';

/** A Cloudflare entrega aqui tudo o que chega em /api. */
export const onRequest = ({ request, env }: { request: Request; env: Env }) => responder(request, env);
