import { env } from 'cloudflare:workers';
import { workbookAPI } from '../../../server/workbook-api';
export const dynamic = 'force-dynamic';
export const GET=(request:Request)=>workbookAPI(request,env);
export const PUT=(request:Request)=>workbookAPI(request,env);
export const POST=(request:Request)=>workbookAPI(request,env);
export const HEAD=(request:Request)=>workbookAPI(request,env);
