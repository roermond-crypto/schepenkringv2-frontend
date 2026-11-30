import { resolve } from "node:path";

/** Backend checkout used by the local real-API harnesses (defaults to the sibling folder). */
export const backendDir = resolve(process.env.NAUTICSECURE_BACKEND_DIR ?? "../nauticsecure2-backend");

/** Laravel entry for the isolated runtime, relative to the backend or absolute. */
export const runtimeEntry = process.env.NAUTICSECURE_BACKEND_RUNTIME ?? "tests/Fixtures/cms-browser-runtime.php";
