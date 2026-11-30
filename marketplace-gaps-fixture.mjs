import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import {card, detail} from "./marketplace-gaps-data.mjs";

createServer((req,res) => {
  const {pathname} = new URL(req.url,"http://127.0.0.1");
  const send = data => res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({data}));
  if (pathname === "/ready") return send({});
  if (pathname === "/api/v1/bootstrap") return send({brand:{}});
  if (pathname === "/api/v1/public/listings") return send([card]);
  if (pathname === "/api/v1/public/listings/filters") return send({vessel_type:[],make:[],location:[],price:[]});
  if (pathname === "/api/v1/public/listings/" + detail.slug) return send(detail);
  if (pathname.startsWith("/api/v1/public/media/")) return res.writeHead(200,{"Content-Type":"image/webp"}).end(readFileSync(new URL("./public/images/sell-a-boat.webp",import.meta.url)));
  res.writeHead(404,{"Content-Type":"application/json"}).end(JSON.stringify({error:{code:"NOT_FOUND",message:"Not found"}}));
}).listen(4399,"127.0.0.1");
