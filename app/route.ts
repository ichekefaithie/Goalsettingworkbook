import { workbookHTML } from './index-document';
export const dynamic = 'force-dynamic';
export async function GET() {
  return new Response(workbookHTML, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control':'no-store' } });
}
